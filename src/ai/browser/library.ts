import { safeLocalStorage } from '../../lib/sessionMarker';
import { sha256OfBlob } from '../../lib/sha256';
import { AiError } from '../types';
import { type BrowserModel, downloadSize, fileUrl, modelSource } from './catalog';

/**
 * Downloads in-browser models into the browser's private file storage (OPFS,
 * through wllama's model manager), checks every file against its pinned
 * SHA-256, and removes them again. The store is passed in so tests can use a
 * fake one.
 */

export interface ModelStore {
  /** Store the compatible WebAssembly runtime before declaring the model usable offline. */
  prepareRuntime?(signal?: AbortSignal): Promise<void>;
  download(
    source: { url: string; mmprojUrl?: string },
    options: { onProgress: (loaded: number, total: number) => void; signal?: AbortSignal },
  ): Promise<void>;
  /** The saved file for a download address, or null. */
  open(url: string): Promise<Blob | null>;
  /** Forget every file of a model. */
  remove(source: { url: string; mmprojUrl?: string }): Promise<void>;
}

export type ModelState = 'missing' | 'partial' | 'ready';

export type DownloadStage = 'download' | 'check';

export interface DownloadProgress {
  stage: DownloadStage;
  /** 0 to 1. */
  fraction: number;
}

const VERIFIED_KEY = 'learn-ai-verified';

function verifiedIds(): Set<string> {
  try {
    const raw = safeLocalStorage()?.getItem(VERIFIED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveVerified(ids: Set<string>): void {
  try {
    safeLocalStorage()?.setItem(VERIFIED_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage full or blocked: the files are checked again next time.
  }
}

/** Whether every file of the model is saved, and whether it was checked. */
export async function modelState(model: BrowserModel, store: ModelStore): Promise<ModelState> {
  let found = 0;
  let hasData = false;
  for (const file of model.files) {
    const blob = await store.open(fileUrl(model, file));
    if (blob && blob.size > 0) hasData = true;
    if (blob && blob.size === file.size) {
      found += 1;
    }
  }
  if (!hasData) {
    return 'missing';
  }
  if (found !== model.files.length || !verifiedIds().has(model.id)) return 'partial';
  try {
    await store.prepareRuntime?.();
    return 'ready';
  } catch {
    return 'partial';
  }
}

/** Downloads (or resumes) a model, then checks each file's SHA-256. */
export async function downloadModel(
  model: BrowserModel,
  store: ModelStore,
  options: { onProgress?: (progress: DownloadProgress) => void; signal?: AbortSignal } = {},
): Promise<void> {
  const { onProgress, signal } = options;
  const verified = verifiedIds();
  verified.delete(model.id);
  saveVerified(verified);
  try {
    await store.prepareRuntime?.(signal);
    await store.download(modelSource(model), {
      onProgress: (loaded, total) => {
        onProgress?.({ stage: 'download', fraction: total > 0 ? loaded / total : 0 });
      },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw new AiError('aborted', 'Download stopped.');
    }
    throw new AiError(
      'unreachable',
      error instanceof Error ? error.message : 'The download did not finish.',
    );
  }
  const total = downloadSize(model);
  let checked = 0;
  for (const file of model.files) {
    const blob = await store.open(fileUrl(model, file));
    if (!blob || blob.size !== file.size) {
      throw new AiError('bad-response', `${file.path} is incomplete. Try the download again.`);
    }
    const start = checked;
    const hash = await sha256OfBlob(blob, (bytes) => {
      onProgress?.({ stage: 'check', fraction: (start + bytes) / total });
    });
    checked += file.size;
    if (hash !== file.sha256) {
      await store.remove(modelSource(model));
      throw new AiError(
        'bad-response',
        `${file.path} does not match the tested file, so it was deleted.`,
      );
    }
  }
  verified.add(model.id);
  saveVerified(verified);
}

// Exact historical cache keys only. Never fetch a retired model or remove a newer revision.
const retiredDownloads: Record<string, string[]> = {
  'qwen3-0.6b-q4km': [
    'https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf',
  ],
  'lfm3-1.7b-q4': [
    'https://huggingface.co/LiquidAI/LFM3-1.7B-GGUF/resolve/cd0c74c575b5c416f3011b5b4c298077f26ca8c2/LFM3-1.7B-QAD-Q4_0.gguf',
  ],
  'lfm3-omni-2b-q4': [
    'https://huggingface.co/LiquidAI/LFM3-Omni-2B-GGUF/resolve/d508b88f08a5b4286f2d2805a6a8d69a0ff44c72/LFM3-Omni-2B-Q4_0.gguf',
    'https://huggingface.co/LiquidAI/LFM3-Omni-2B-GGUF/resolve/d508b88f08a5b4286f2d2805a6a8d69a0ff44c72/mmproj-LFM3-Omni-2B-Q4_0.gguf',
  ],
};
export async function clearRetiredDownload(store: ModelStore): Promise<void> {
  for (const [id, urls] of Object.entries(retiredDownloads)) {
    for (const url of urls) {
      if (await store.open(url)) await store.remove({ url });
    }
    const ids = verifiedIds();
    if (ids.delete(id)) saveVerified(ids);
  }
}

export async function removeModel(model: BrowserModel, store: ModelStore): Promise<void> {
  await store.remove(modelSource(model));
  const verified = verifiedIds();
  verified.delete(model.id);
  saveVerified(verified);
}
