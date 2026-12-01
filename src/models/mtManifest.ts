import { parseEntry, type FileEntry } from './manifest';

/** A logical file, stored as one or more parts that are joined in order. */
export interface MtFile extends FileEntry {
  parts: FileEntry[];
}

/**
 * Describes the translation model and ONNX Runtime files under mt/.
 * Generated at build time by scripts/fetch-mt-model.mjs.
 */
export interface MtManifest {
  /** Chinese to English model id. */
  model: string;
  /** English to Chinese model id. */
  reverseModel: string;
  revision: string;
  ort: string;
  files: MtFile[];
}

const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/;
const VERSION = /^[0-9A-Za-z.+-]{1,64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Total size of the files belonging to one model. */
export function modelBytes(manifest: MtManifest, modelId: string): number {
  const prefix = `models/${modelId}/`;
  return manifest.files.reduce((n, file) => (file.path.startsWith(prefix) ? n + file.size : n), 0);
}

/** Validates untrusted JSON into an MtManifest, throwing on any problem. */
export function parseMtManifest(value: unknown): MtManifest {
  if (!isRecord(value)) {
    throw new Error('MT manifest: wrong shape');
  }
  const { model, reverseModel, revision, ort, files } = value;
  if (typeof model !== 'string' || !MODEL_ID.test(model) || model.includes('..')) {
    throw new Error('MT manifest: invalid model id');
  }
  if (
    typeof reverseModel !== 'string' ||
    !MODEL_ID.test(reverseModel) ||
    reverseModel.includes('..')
  ) {
    throw new Error('MT manifest: invalid reverse model id');
  }
  if (typeof revision !== 'string' || !VERSION.test(revision)) {
    throw new Error('MT manifest: invalid revision');
  }
  if (typeof ort !== 'string' || !VERSION.test(ort)) {
    throw new Error('MT manifest: invalid runtime version');
  }
  if (!Array.isArray(files) || files.length === 0 || files.length > 200) {
    throw new Error('MT manifest: files must be a non-empty list');
  }
  const parsed = files.map((file: unknown, i): MtFile => {
    const name = `files[${String(i)}]`;
    const entry = parseEntry(file, name);
    const parts = isRecord(file) ? file['parts'] : undefined;
    if (!Array.isArray(parts) || parts.length === 0 || parts.length > 1000) {
      throw new Error(`MT manifest: ${name}.parts must be a non-empty list`);
    }
    const parsedParts = parts.map((p, j) => parseEntry(p, `${name}.parts[${String(j)}]`));
    if (parsedParts.reduce((n, p) => n + p.size, 0) !== entry.size) {
      throw new Error(`MT manifest: ${name}.size does not match the sum of part sizes`);
    }
    return { ...entry, parts: parsedParts };
  });
  return { model, reverseModel, revision, ort, files: parsed };
}
