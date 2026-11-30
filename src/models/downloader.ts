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
  fetchFn?: (url: string) => Promise<Response>;
  /** Called with the number of bytes that just became available. */
  onProgress?: (deltaBytes: number) => void;
}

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
    onProgress?.(value.length);
  }
  if (received !== expectedSize) {
    throw new Error(`Size mismatch: got ${String(received)}, expected ${String(expectedSize)}`);
  }
  return out.buffer;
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
  const fetchFn = options.fetchFn ?? ((u: string) => fetch(u));
  const response = await fetchFn(url);
  if (!response.ok) {
    throw new Error(`Download failed (${String(response.status)}) for ${entry.path}`);
  }
  const buffer = await readWithProgress(response, entry.size, options.onProgress);
  if ((await sha256Hex(buffer)) !== entry.sha256) {
    throw new Error(`Hash mismatch for ${entry.path}`);
  }
  await options.cache?.put(
    url,
    new Response(buffer, { headers: { 'Content-Length': String(entry.size) } }),
  );
  return { buffer, fromCache: false };
}

/** Fetches every part in order and joins them into a single buffer. */
export async function assembleParts(
  data: ModelManifest['data'],
  options: DownloadOptions,
): Promise<Downloaded> {
  const out = new Uint8Array(data.size);
  let offset = 0;
  let fromCache = true;
  for (const part of data.parts) {
    const piece = await fetchVerified(part, options);
    out.set(new Uint8Array(piece.buffer), offset);
    offset += part.size;
    fromCache &&= piece.fromCache;
  }
  return { buffer: out.buffer, fromCache };
}
