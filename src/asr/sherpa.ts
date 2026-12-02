import type { RecognizerLike, VadLike } from './segmenter';

/** Verified source text and binaries of the sherpa-onnx WebAssembly build. */
export interface SherpaSources {
  glue: string;
  asr: string;
  vad: string;
  wasm: ArrayBuffer;
  /** Emscripten data package holding the models. */
  data: ArrayBuffer;
}

export interface VadSettings {
  /** Speech probability needed to count a frame as speech (0 to 1). */
  threshold: number;
  minSilenceSec: number;
  minSpeechSec: number;
  maxSpeechSec: number;
}

/**
 * Cut after ~400 ms of silence. Someone talking without pausing is cut at the
 * first weak point after MAX_SPEECH_SEC, so a translation still appears every
 * few seconds (PLAN.md section 5 started at ~12 s, which felt stalled).
 */
export const MAX_SPEECH_SEC = 5;

export const DEFAULT_VAD_SETTINGS: VadSettings = {
  threshold: 0.5,
  minSilenceSec: 0.4,
  minSpeechSec: 0.25,
  maxSpeechSec: MAX_SPEECH_SEC,
};

/**
 * For noisy rooms: only confident speech opens a segment and it must last
 * longer, which ignores clatter and distant chatter at the cost of sometimes
 * missing quiet or very short speech.
 */
export const NOISY_VAD_SETTINGS: VadSettings = {
  threshold: 0.7,
  minSilenceSec: 0.4,
  minSpeechSec: 0.4,
  maxSpeechSec: MAX_SPEECH_SEC,
};

export function vadSettingsFor(noisy: boolean): VadSettings {
  return noisy ? NOISY_VAD_SETTINGS : DEFAULT_VAD_SETTINGS;
}

export interface SherpaRuntime {
  vad: VadLike;
  /** Creates another VAD with different settings; the caller frees the old one. */
  createVad: (settings: VadSettings) => VadLike;
  recognizer: RecognizerLike;
  heapBytes: () => number;
}

interface EmscriptenModule {
  HEAPU8?: Uint8Array;
  FS_unlink?: (path: string) => void;
  [key: string]: unknown;
}

type Factory = (module: EmscriptenModule, nodeModule: object) => Record<string, unknown>;

/**
 * Large files inside the data package, removed from the in-memory filesystem
 * once loaded. The small VAD model stays so that a VAD can be re-created.
 */
const PACKAGED_FILES = ['/sense-voice.onnx', '/tokens.txt'];

/**
 * Runs upstream sherpa-onnx script source with our Module object in scope.
 * The upstream files are classic scripts that expect a global `Module`, which
 * does not exist in a module worker, so each is wrapped in a function.
 * Callers must only pass source verified against the manifest's SHA-256.
 */
function evaluate(source: string, exportsExpr: string): Factory {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- hash-verified same-origin vendor code
  return new Function('Module', 'module', `${source}\nreturn ${exportsExpr};`) as Factory;
}

function startRuntime(sources: SherpaSources): Promise<EmscriptenModule> {
  return new Promise((resolve, reject) => {
    let packageData: ArrayBuffer | null = sources.data;
    const module: EmscriptenModule = {
      wasmBinary: sources.wasm,
      // Hand Emscripten the package directly instead of letting it fetch one big file.
      getPreloadedPackage: (): ArrayBuffer | null => {
        const data = packageData;
        packageData = null;
        return data;
      },
      locateFile: (path: string): string => path,
      print: (): void => undefined,
      printErr: (): void => undefined,
      setStatus: (): void => undefined,
      onAbort: (reason: unknown): void => {
        reject(new Error(`Speech engine aborted: ${String(reason)}`));
      },
      onRuntimeInitialized: (): void => {
        resolve(module);
      },
    };
    try {
      evaluate(sources.glue, 'Module')(module, {});
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

export interface RecognizerSettings {
  /**
   * Tell SenseVoice the speech is Chinese instead of letting it guess. Its
   * guesses of English, Japanese or Korean on Chinese speech come with
   * nonsense text; fixed to Cantonese it was as accurate on Mandarin as
   * automatic detection (docs/asr-eval.md).
   */
  chineseOnly: boolean;
}

/** SenseVoice language code used when the language is fixed to Chinese. */
export const CHINESE_ONLY_LANGUAGE = 'yue';

/** Boots the WebAssembly runtime and creates the VAD and SenseVoice recognizer. */
export async function loadSherpa(
  sources: SherpaSources,
  settings: VadSettings = DEFAULT_VAD_SETTINGS,
  recognizerSettings: RecognizerSettings = { chineseOnly: false },
): Promise<SherpaRuntime> {
  const module = await startRuntime(sources);
  const asr = evaluate(sources.asr, '{ OfflineRecognizer }')(module, {});
  const vadLib = evaluate(sources.vad, '{ createVad }')(module, {});

  const createVad = vadLib['createVad'] as (m: EmscriptenModule, config: object) => VadLike;
  const OfflineRecognizer = asr['OfflineRecognizer'] as new (
    config: object,
    m: EmscriptenModule,
  ) => RecognizerLike;

  const makeVad = (vadSettings: VadSettings): VadLike =>
    createVad(module, {
      sileroVad: {
        model: './silero_vad.onnx',
        threshold: vadSettings.threshold,
        minSilenceDuration: vadSettings.minSilenceSec,
        minSpeechDuration: vadSettings.minSpeechSec,
        maxSpeechDuration: vadSettings.maxSpeechSec,
        windowSize: 512,
      },
      sampleRate: 16000,
      numThreads: 1,
      provider: 'cpu',
      debug: 0,
      bufferSizeInSeconds: 30,
    });
  const vad = makeVad(settings);
  const recognizer = new OfflineRecognizer(
    {
      modelConfig: {
        debug: 0,
        tokens: './tokens.txt',
        senseVoice: {
          model: './sense-voice.onnx',
          useInverseTextNormalization: 1,
          language: recognizerSettings.chineseOnly ? CHINESE_ONLY_LANGUAGE : '',
        },
      },
    },
    module,
  );

  // The models are now loaded into the WASM heap; drop the ~240 MB package
  // copy held by the in-memory filesystem so it can be garbage collected.
  for (const file of PACKAGED_FILES) {
    try {
      module.FS_unlink?.(file);
    } catch {
      // Not fatal: only costs memory.
    }
  }

  return { vad, createVad: makeVad, recognizer, heapBytes: () => module.HEAPU8?.length ?? 0 };
}
