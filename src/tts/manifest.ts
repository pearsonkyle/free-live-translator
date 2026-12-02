import { parseEntry, type FileEntry } from '../models/manifest';

export const TTS_MANIFEST_NAME = 'manifest.json';

/** One file inside a voice bundle; files sit back to back in listed order. */
export interface BundledFile {
  path: string;
  size: number;
}

export interface VoiceBundle {
  id: string;
  files: BundledFile[];
  /** The joined files, split into parts for resumable download. */
  bundle: { size: number; parts: FileEntry[] };
}

/**
 * Describes the text to speech runtime and voices under tts/.
 * Generated at build time by scripts/fetch-tts.mjs.
 */
export interface TtsManifest {
  version: string;
  runtime: { glue: FileEntry; api: FileEntry; wasm: FileEntry };
  voices: VoiceBundle[];
}

const VOICE_ID = /^[a-z]{2,3}-[a-z0-9]{1,32}$/;
/** A relative path inside the runtime's file system: no "..", no leading "/". */
const BUNDLED_PATH = /^(?:[A-Za-z0-9_!-][A-Za-z0-9._!-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseVoice(value: unknown, name: string): VoiceBundle {
  if (!isRecord(value) || !isRecord(value['bundle'])) {
    throw new Error(`TTS manifest: ${name} has the wrong shape`);
  }
  const { id, files } = value;
  const { size, parts } = value['bundle'];
  if (typeof id !== 'string' || !VOICE_ID.test(id)) {
    throw new Error(`TTS manifest: ${name} has an invalid id`);
  }
  if (!Array.isArray(files) || files.length === 0 || files.length > 500) {
    throw new Error(`TTS manifest: ${name}.files must be a non-empty list`);
  }
  const parsedFiles = files.map((file: unknown, i): BundledFile => {
    const fileName = `${name}.files[${String(i)}]`;
    if (!isRecord(file)) {
      throw new Error(`TTS manifest: ${fileName} is not an object`);
    }
    const { path, size: fileSize } = file;
    if (typeof path !== 'string' || !BUNDLED_PATH.test(path) || path.includes('..')) {
      throw new Error(`TTS manifest: ${fileName} has an unsafe path`);
    }
    if (typeof fileSize !== 'number' || !Number.isSafeInteger(fileSize) || fileSize < 0) {
      throw new Error(`TTS manifest: ${fileName} has an invalid size`);
    }
    return { path, size: fileSize };
  });
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > 100) {
    throw new Error(`TTS manifest: ${name}.bundle.parts must be a non-empty list`);
  }
  const parsedParts = parts.map((p, i) => parseEntry(p, `${name}.bundle.parts[${String(i)}]`));
  const total = parsedParts.reduce((n, p) => n + p.size, 0);
  if (size !== total || parsedFiles.reduce((n, f) => n + f.size, 0) !== total) {
    throw new Error(`TTS manifest: ${name} sizes do not add up`);
  }
  return { id, files: parsedFiles, bundle: { size: total, parts: parsedParts } };
}

/** Validates untrusted JSON into a TtsManifest, throwing on any problem. */
export function parseTtsManifest(value: unknown): TtsManifest {
  if (!isRecord(value) || !isRecord(value['runtime']) || !Array.isArray(value['voices'])) {
    throw new Error('TTS manifest: wrong shape');
  }
  const { version, runtime, voices } = value as {
    version: unknown;
    runtime: Record<string, unknown>;
    voices: unknown[];
  };
  if (typeof version !== 'string' || !/^[0-9A-Za-z.+-]{1,32}$/.test(version)) {
    throw new Error('TTS manifest: invalid version');
  }
  if (voices.length > 50) {
    throw new Error('TTS manifest: too many voices');
  }
  const parsedVoices = voices.map((v, i) => parseVoice(v, `voices[${String(i)}]`));
  if (new Set(parsedVoices.map((v) => v.id)).size !== parsedVoices.length) {
    throw new Error('TTS manifest: duplicate voice id');
  }
  return {
    version,
    runtime: {
      glue: parseEntry(runtime['glue'], 'runtime.glue'),
      api: parseEntry(runtime['api'], 'runtime.api'),
      wasm: parseEntry(runtime['wasm'], 'runtime.wasm'),
    },
    voices: parsedVoices,
  };
}

/** Download size of one voice, without the shared runtime. */
export function voiceDownloadBytes(manifest: TtsManifest, id: string): number {
  return manifest.voices.find((v) => v.id === id)?.bundle.size ?? 0;
}

export function runtimeBytes(manifest: TtsManifest): number {
  const { glue, api, wasm } = manifest.runtime;
  return glue.size + api.size + wasm.size;
}
