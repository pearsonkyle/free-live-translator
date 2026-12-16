import type { BundledFile } from './manifest';
import { timeStretch } from './stretch';
import type { VitsConfig } from './voices';

/** Verified source text and binary of the sherpa-onnx text to speech build. */
export interface TtsSources {
  glue: string;
  api: string;
  wasm: ArrayBuffer;
}

export interface Speech {
  samples: Float32Array;
  sampleRate: number;
}

/** One loaded voice. */
export interface TtsVoice {
  readonly sampleRate: number;
  generate: (text: string, speed: number, sid?: number) => Speech;
  /** Size of the runtime's WebAssembly memory. */
  heapBytes: () => number;
  /** Releases the model; drop the object afterwards so its runtime is collected. */
  free: () => void;
}

interface EmscriptenModule {
  HEAPU8?: Uint8Array;
  FS_createPath?: (parent: string, path: string, canRead: boolean, canWrite: boolean) => string;
  FS_createDataFile?: (
    parent: string,
    name: string,
    data: Uint8Array,
    canRead: boolean,
    canWrite: boolean,
    canOwn: boolean,
  ) => void;
  FS_unlink?: (path: string) => void;
  [key: string]: unknown;
}

interface UpstreamTts {
  sampleRate: number;
  generate: (config: { text: string; sid: number; speed: number }) => Speech;
  free: () => void;
}

type CreateOfflineTts = (module: EmscriptenModule, config: object) => UpstreamTts;
type Factory = (module: EmscriptenModule, nodeModule: object) => Record<string, unknown>;

/**
 * Runs upstream sherpa-onnx script source with our Module object in scope.
 * Callers must only pass source verified against the manifest's SHA-256.
 */
function evaluate(source: string, exportsExpr: string): Factory {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- hash-verified same-origin vendor code
  return new Function('Module', 'module', `${source}\nreturn ${exportsExpr};`) as Factory;
}

function startRuntime(sources: TtsSources): Promise<EmscriptenModule> {
  return new Promise((resolve, reject) => {
    const module: EmscriptenModule = {
      wasmBinary: sources.wasm,
      locateFile: (path: string): string => path,
      print: (): void => undefined,
      printErr: (): void => undefined,
      setStatus: (): void => undefined,
      onAbort: (reason: unknown): void => {
        reject(new Error(`Speech output engine aborted: ${String(reason)}`));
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

/** Absolute path of a voice file in the runtime's file system. */
export function voicePath(id: string, path: string): string {
  return `/voices/${id}/${path}`;
}

/** The full sherpa-onnx config for a VITS voice; other model kinds stay empty. */
export function buildConfig(id: string, vits: VitsConfig): object {
  const at = (path: string | undefined): string => (path ? voicePath(id, path) : '');
  return {
    offlineTtsModelConfig: {
      offlineTtsVitsModelConfig: {
        model: at(vits.model),
        lexicon: at(vits.lexicon),
        tokens: at(vits.tokens),
        dataDir: at(vits.dataDir),
        noiseScale: 0.667,
        noiseScaleW: 0.8,
        lengthScale: 1.0,
      },
      numThreads: 1,
      debug: 0,
      provider: 'cpu',
    },
    ruleFsts: (vits.ruleFsts ?? '')
      .split(',')
      .filter((path) => path !== '')
      .map((path) => voicePath(id, path))
      .join(','),
    ruleFars: '',
    maxNumSentences: 1,
  };
}

// The bundled Cantonese lexicon leaves these traditional forms blank.
// Fill only empty rows, retaining any future upstream readings.
const missingReadings: Record<string, string> = {
  帶: 't a ː i ˧',
  張: 'ʦ œ ː ŋ ˥',
  見: 'k i ː n ˧',
  轉: 'ʦ y ː n ˧ ˥',
  過: 'k ʷ ɔ ː ˧',
  還: 'w a ː n ˨ ˩',
  錢: 'ʦ ʰ i ː n ˧ ˥',
  錯: 'ʦ ʰ ɔ ː ˧',
};
function cantoneseLexicon(bytes: Uint8Array) {
  const lexicon = new TextDecoder().decode(bytes);
  const fixed = lexicon.replace(/^([帶張見轉過還錢錯])[ \t]*$/gm, (row: string, char: string) =>
    missingReadings[char] ? char + ' ' + missingReadings[char] : row,
  );
  return new TextEncoder().encode(fixed);
}

function writeFiles(
  module: EmscriptenModule,
  id: string,
  files: BundledFile[],
  bundle: ArrayBuffer,
): void {
  const createPath = module.FS_createPath;
  const createFile = module.FS_createDataFile;
  if (!createPath || !createFile) {
    throw new Error('Speech output engine has no file system');
  }
  const bytes = new Uint8Array(bundle);
  let offset = 0;
  for (const file of files) {
    const full = voicePath(id, file.path);
    const slash = full.lastIndexOf('/');
    const dir = full.slice(0, slash);
    createPath('/', dir.slice(1), true, true);
    // A copy, so the file system does not keep the whole bundle alive.
    const data = bytes.slice(offset, offset + file.size);
    createFile(
      dir,
      full.slice(slash + 1),
      id === 'yue-xiaomai' && file.path === 'lexicon.txt' ? cantoneseLexicon(data) : data,
      true,
      false,
      true,
    );
    offset += file.size;
  }
}

/**
 * Boots a fresh WebAssembly runtime and loads one voice into it. Each voice
 * gets its own runtime: sherpa-onnx 1.12.20 starts espeak-ng once per
 * runtime, and a second voice in another language then fails to speak.
 */
export async function loadTtsVoice(
  sources: TtsSources,
  id: string,
  files: BundledFile[],
  bundle: ArrayBuffer,
  vits: VitsConfig,
): Promise<TtsVoice> {
  const module = await startRuntime(sources);
  const api = evaluate(sources.api, '{ createOfflineTts }')(module, {});
  const createOfflineTts = api['createOfflineTts'] as CreateOfflineTts;
  writeFiles(module, id, files, bundle);
  const tts = createOfflineTts(module, buildConfig(id, vits));
  if (!(tts.sampleRate > 0)) {
    throw new Error(`Voice ${id} could not be loaded`);
  }
  // The model is now in the WASM heap; drop the file copy. Small files
  // (espeak data, lexicon) stay, as they are read while speaking.
  try {
    module.FS_unlink?.(voicePath(id, vits.model));
  } catch {
    // Not fatal: only costs memory.
  }
  return {
    sampleRate: tts.sampleRate,
    // The voice speaks at its own pace; the clip is then stretched to the speed.
    generate: (text, speed, sid = 0) => {
      const speech = tts.generate({ text, sid: id === 'zh-cast' ? sid : 0, speed: 1 });
      if (id === 'zh-cast') {
        // Match perceived volume across speakers with bounded gain and peak headroom.
        let sum = 0,
          peak = 0;
        for (const sample of speech.samples) {
          sum += sample * sample;
          peak = Math.max(peak, Math.abs(sample));
        }
        if (peak > 0.003) {
          const gain = Math.min(2.5, 0.92 / peak, 0.055 / Math.sqrt(sum / speech.samples.length));
          for (let i = 0; i < speech.samples.length; i++)
            speech.samples[i] = (speech.samples[i] ?? 0) * gain;
        }
      }
      return {
        samples: timeStretch(speech.samples, speech.sampleRate, speed),
        sampleRate: speech.sampleRate,
      };
    },
    heapBytes: () => module.HEAPU8?.length ?? 0,
    free: () => {
      tts.free();
    },
  };
}
