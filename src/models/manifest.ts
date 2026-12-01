/** One downloadable file, relative to the manifest's directory. */
export interface FileEntry {
  path: string;
  size: number;
  sha256: string;
}

/**
 * Describes the sherpa-onnx WebAssembly runtime and its model package.
 * Generated at build time by scripts/fetch-models.mjs.
 */
export interface ModelManifest {
  version: string;
  files: { glue: FileEntry; asr: FileEntry; vad: FileEntry; wasm: FileEntry };
  /** Emscripten data package (SenseVoice + Silero VAD + tokens), split into parts. */
  data: { size: number; parts: FileEntry[] };
}

export const MANIFEST_NAME = 'manifest.json';

const SAFE_PATH = /^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseEntry(value: unknown, name: string): FileEntry {
  if (!isRecord(value)) {
    throw new Error(`Manifest: ${name} is not an object`);
  }
  const { path, size, sha256 } = value;
  if (typeof path !== 'string' || !SAFE_PATH.test(path) || path.includes('..')) {
    throw new Error(`Manifest: ${name} has an unsafe path`);
  }
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) {
    throw new Error(`Manifest: ${name} has an invalid size`);
  }
  if (typeof sha256 !== 'string' || !SHA256.test(sha256)) {
    throw new Error(`Manifest: ${name} has an invalid sha256`);
  }
  return { path, size, sha256 };
}

/** Validates untrusted JSON into a ModelManifest, throwing on any problem. */
export function parseManifest(value: unknown): ModelManifest {
  if (!isRecord(value) || !isRecord(value['files']) || !isRecord(value['data'])) {
    throw new Error('Manifest: wrong shape');
  }
  const { version, files, data } = value;
  if (typeof version !== 'string' || !/^[0-9A-Za-z.+-]{1,32}$/.test(version)) {
    throw new Error('Manifest: invalid version');
  }
  const parts = data['parts'];
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > 1000) {
    throw new Error('Manifest: data.parts must be a non-empty list');
  }
  const parsedParts = parts.map((p, i) => parseEntry(p, `data.parts[${String(i)}]`));
  const total = parsedParts.reduce((n, p) => n + p.size, 0);
  if (data['size'] !== total) {
    throw new Error('Manifest: data.size does not match the sum of part sizes');
  }
  return {
    version,
    files: {
      glue: parseEntry(files['glue'], 'files.glue'),
      asr: parseEntry(files['asr'], 'files.asr'),
      vad: parseEntry(files['vad'], 'files.vad'),
      wasm: parseEntry(files['wasm'], 'files.wasm'),
    },
    data: { size: total, parts: parsedParts },
  };
}
