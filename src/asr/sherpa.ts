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
  minSilenceSec: number;
  maxSpeechSec: number;
}

/** PLAN.md section 5: cut after ~400 ms of silence, force a cut at ~12 s. */
export const DEFAULT_VAD_SETTINGS: VadSettings = { minSilenceSec: 0.4, maxSpeechSec: 12 };

export interface SherpaRuntime {
  vad: VadLike;
  recognizer: RecognizerLike;
  heapBytes: () => number;
}

interface EmscriptenModule {
  HEAPU8?: Uint8Array;
  FS_unlink?: (path: string) => void;
  [key: string]: unknown;
}

type Factory = (module: EmscriptenModule, nodeModule: object) => Record<string, unknown>;

/** Files inside the data package. They live in the in-memory filesystem until unlinked. */
const PACKAGED_FILES = ['/sense-voice.onnx', '/silero_vad.onnx', '/tokens.txt'];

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

/** Boots the WebAssembly runtime and creates the VAD and SenseVoice recognizer. */
export async function loadSherpa(
  sources: SherpaSources,
  settings: VadSettings = DEFAULT_VAD_SETTINGS,
): Promise<SherpaRuntime> {
  const module = await startRuntime(sources);
  const asr = evaluate(sources.asr, '{ OfflineRecognizer }')(module, {});
  const vadLib = evaluate(sources.vad, '{ createVad }')(module, {});

  const createVad = vadLib['createVad'] as (m: EmscriptenModule, config: object) => VadLike;
  const OfflineRecognizer = asr['OfflineRecognizer'] as new (
    config: object,
    m: EmscriptenModule,
  ) => RecognizerLike;

  const vad = createVad(module, {
    sileroVad: {
      model: './silero_vad.onnx',
      threshold: 0.5,
      minSilenceDuration: settings.minSilenceSec,
      minSpeechDuration: 0.25,
      maxSpeechDuration: settings.maxSpeechSec,
      windowSize: 512,
    },
    sampleRate: 16000,
    numThreads: 1,
    provider: 'cpu',
    debug: 0,
    bufferSizeInSeconds: 30,
  });
  const recognizer = new OfflineRecognizer(
    {
      modelConfig: {
        debug: 0,
        tokens: './tokens.txt',
        senseVoice: { model: './sense-voice.onnx', useInverseTextNormalization: 1 },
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

  return { vad, recognizer, heapBytes: () => module.HEAPU8?.length ?? 0 };
}
