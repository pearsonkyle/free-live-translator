import type { FileEntry, ModelManifest } from './manifest';

/** The subset of the Cache API the downloader needs (injectable for tests). */
export interface CacheLike {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
}

export interface DownloadOptions {
  /** Directory URL the manifest paths are relative to; must end with "/". */
  baseUrl: string;
  /** Persistent store; null disables caching (e.g. private browsing). */
  cache: CacheLike | null;
  fetchFn?: (url: string, init?: { signal?: AbortSignal }) => Promise<Response>;
  /** Called with the number of bytes that just became available. */
  onProgress?: (deltaBytes: number) => void;
  /** How many parts to download at the same time (default 4). */
  concurrency?: number;
  /** Waits between retries (injectable for tests). */
  sleep?: (ms: number) => Promise<void>;
  /** Abort an attempt that receives no bytes for this long (default 30 s). */
  stallTimeoutMs?: number;
  /** Told when verified bytes could not be stored, e.g. the quota is full. */
  onCacheError?: (error: unknown) => void;
}

const DEFAULT_STALL_TIMEOUT_MS = 30_000;

/** Network downloads are tried this many times before giving up. */
export const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 500;

/** An HTTP status that will not get better by asking again (e.g. 404). */
class PermanentDownloadError extends Error {}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const DEFAULT_CONCURRENCY = 4;

export interface Downloaded {
  buffer: ArrayBuffer;
  fromCache: boolean;
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function readWithProgress(
  response: Response,
  expectedSize: number,
  onProgress?: (deltaBytes: number) => void,
  onChunk?: () => void,
): Promise<ArrayBuffer> {
  const out = new Uint8Array(expectedSize);
  let received = 0;
  if (!response.body) {
    const whole = new Uint8Array(await response.arrayBuffer());
    if (whole.length !== expectedSize) {
      throw new Error(
        `Size mismatch: got ${String(whole.length)}, expected ${String(expectedSize)}`,
      );
    }
    onProgress?.(whole.length);
    return whole.buffer;
  }
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (received + value.length > expectedSize) {
      await reader.cancel();
      throw new Error(`Size mismatch: more than the expected ${String(expectedSize)} bytes`);
    }
    out.set(value, received);
    received += value.length;
    onChunk?.();
    onProgress?.(value.length);
  }
  if (received !== expectedSize) {
    throw new Error(`Size mismatch: got ${String(received)}, expected ${String(expectedSize)}`);
  }
  return out.buffer;
}

/**
 * One network attempt: fetch, read fully, and check size and hash. Aborts when
 * no bytes arrive for `stallTimeoutMs`, so a connection that silently dies
 * (common on mobile) fails and is retried instead of hanging the load.
 */
async function downloadOnce(
  entry: FileEntry,
  url: string,
  options: DownloadOptions,
  onProgress: (deltaBytes: number) => void,
): Promise<ArrayBuffer> {
  const controller = new AbortController();
  const stallMs = options.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      controller.abort(new Error(`Download stalled for ${entry.path}`));
    }, stallMs);
  };
  arm();
  try {
    return await fetchAndVerify(entry, url, options, onProgress, controller.signal, arm);
  } catch (error) {
    // Prefer the stall reason over the generic AbortError it causes.
    throw controller.signal.aborted && controller.signal.reason instanceof Error
      ? controller.signal.reason
      : error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAndVerify(
  entry: FileEntry,
  url: string,
  options: DownloadOptions,
  onProgress: (deltaBytes: number) => void,
  signal: AbortSignal,
  onChunk: () => void,
): Promise<ArrayBuffer> {
  const fetchFn =
    options.fetchFn ?? ((u: string, init?: { signal?: AbortSignal }) => fetch(u, init));
  const response = await fetchFn(url, { signal });
  if (!response.ok) {
    const message = `Download failed (${String(response.status)}) for ${entry.path}`;
    throw response.status >= 400 &&
      response.status < 500 &&
      response.status !== 408 &&
      response.status !== 429
      ? new PermanentDownloadError(message)
      : new Error(message);
  }
  const buffer = await readWithProgress(response, entry.size, onProgress, onChunk);
  if ((await sha256Hex(buffer)) !== entry.sha256) {
    throw new Error(`Hash mismatch for ${entry.path}`);
  }
  return buffer;
}

/**
 * Mobile connections drop requests and truncate responses; one failed part
 * must not fail a 370 MB model load. Retries with backoff, and takes back the
 * progress reported by a failed attempt so the total stays accurate.
 */
async function downloadWithRetry(
  entry: FileEntry,
  url: string,
  options: DownloadOptions,
): Promise<ArrayBuffer> {
  const sleep = options.sleep ?? defaultSleep;
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let reported = 0;
    try {
      return await downloadOnce(entry, url, options, (delta) => {
        reported += delta;
        options.onProgress?.(delta);
      });
    } catch (error) {
      if (reported > 0) {
        options.onProgress?.(-reported);
      }
      if (error instanceof PermanentDownloadError) {
        throw error;
      }
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_BASE_MS * 2 ** (attempt - 1));
      }
    }
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Could not download ${entry.path} after ${String(MAX_ATTEMPTS)} attempts: ${reason}`,
  );
}

/**
 * Returns one file's bytes, from the cache when possible. Network downloads
 * are checked against the manifest's size and SHA-256 before being cached.
 */
export async function fetchVerified(
  entry: FileEntry,
  options: DownloadOptions,
): Promise<Downloaded> {
  const url = options.baseUrl + entry.path;
  const cached = await options.cache?.match(url);
  if (cached) {
    const buffer = await cached.arrayBuffer();
    if (buffer.byteLength === entry.size) {
      options.onProgress?.(entry.size);
      return { buffer, fromCache: true };
    }
  }
  const buffer = await downloadWithRetry(entry, url, options);
  try {
    await options.cache?.put(
      url,
      new Response(buffer, { headers: { 'Content-Length': String(entry.size) } }),
    );
  } catch (error) {
    // The bytes are verified; not being able to keep them is not fatal.
    options.onCacheError?.(error);
  }
  return { buffer, fromCache: false };
}

/**
 * Fetches every part and joins them, in order, into a single buffer. Several
 * parts download at once: on slow links each connection is often the limit.
 */
export async function assembleParts(
  data: ModelManifest['data'],
  options: DownloadOptions,
): Promise<Downloaded> {
  const out = new Uint8Array(data.size);
  const offsets: number[] = [];
  let total = 0;
  for (const part of data.parts) {
    offsets.push(total);
    total += part.size;
  }
  let fromCache = true;
  let next = 0;
  const worker = async (): Promise<void> => {
    for (let index = next++; index < data.parts.length; index = next++) {
      const part = data.parts[index];
      if (!part) {
        return;
      }
      const piece = await fetchVerified(part, options);
      out.set(new Uint8Array(piece.buffer), offsets[index] ?? 0);
      fromCache &&= piece.fromCache;
    }
  };
  const limit = Math.max(
    1,
    Math.min(options.concurrency ?? DEFAULT_CONCURRENCY, data.parts.length),
  );
  await Promise.all(Array.from({ length: limit }, worker));
  return { buffer: out.buffer, fromCache };
}
