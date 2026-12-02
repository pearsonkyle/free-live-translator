import type { FileEntry, ModelManifest } from './manifest';

/** The subset of the Cache API the downloader needs (injectable for tests). */
export interface CacheLike {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
  delete(url: string): Promise<boolean>;
}

export interface FetchInit {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface DownloadOptions {
  /** Directory URL the manifest paths are relative to; must end with "/". */
  baseUrl: string;
  /** Persistent store; null disables caching (e.g. private browsing). */
  cache: CacheLike | null;
  fetchFn?: (url: string, init?: FetchInit) => Promise<Response>;
  /** Called with the number of bytes that just became available (negative when bytes are dropped). */
  onProgress?: (deltaBytes: number) => void;
  /** How many parts to download at the same time (default 4). */
  concurrency?: number;
  /** Waits between retries (injectable for tests). */
  sleep?: (ms: number) => Promise<void>;
  /** Abort an attempt that receives no bytes for this long (default 30 s). */
  stallTimeoutMs?: number;
  /** Told when verified bytes could not be stored, e.g. the quota is full. */
  onCacheError?: (error: unknown) => void;
  /** Stops the download; the bytes received so far are kept for the next try. */
  signal?: AbortSignal;
  /** Store a partly downloaded file after every this many new bytes (default 4 MiB). */
  checkpointBytes?: number;
}

const DEFAULT_STALL_TIMEOUT_MS = 30_000;
const DEFAULT_CHECKPOINT_BYTES = 4 * 1024 * 1024;

/**
 * A file gives up after this many attempts in a row that add no new bytes.
 * An attempt that gets further than any before it resets the count, so a
 * patchy connection keeps going as long as it makes progress.
 */
export const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 500;

/** Cache key suffix for the bytes of a file that has not finished downloading. */
export const PARTIAL_SUFFIX = '?partial';
/** Stored with a partial file: the ETag or Last-Modified its bytes came from. */
const VALIDATOR_HEADER = 'X-Resume-Validator';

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

/**
 * One file's download in progress. `bytes[0, received)` is a prefix of the
 * file as served under `validator`; it survives failed attempts, and is
 * stored in the cache so a reload or a new worker can continue from it.
 */
interface PartialFile {
  readonly entry: FileEntry;
  readonly url: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
  received: number;
  validator: string | null;
  /** How many bytes the stored copy holds. */
  saved: number;
  /** Serialises cache writes so an older prefix never overwrites a newer one. */
  writes: Promise<void>;
}

function partialKey(url: string): string {
  return url + PARTIAL_SUFFIX;
}

/** A strong ETag, else Last-Modified: what If-Range accepts. */
function validatorOf(response: Response): string | null {
  const etag = response.headers.get('ETag');
  if (etag && !etag.startsWith('W/')) {
    return etag;
  }
  return response.headers.get('Last-Modified');
}

async function loadPartial(
  entry: FileEntry,
  url: string,
  cache: CacheLike | null,
): Promise<PartialFile> {
  const state: PartialFile = {
    entry,
    url,
    bytes: new Uint8Array(entry.size),
    received: 0,
    validator: null,
    saved: 0,
    writes: Promise.resolve(),
  };
  try {
    const stored = await cache?.match(partialKey(url));
    if (stored) {
      const prefix = new Uint8Array(await stored.arrayBuffer());
      if (prefix.length > 0 && prefix.length < entry.size) {
        state.bytes.set(prefix);
        state.received = prefix.length;
        state.saved = prefix.length;
        state.validator = stored.headers.get(VALIDATOR_HEADER) || null;
      }
    }
  } catch {
    // An unreadable partial copy only costs a fresh start.
  }
  return state;
}

/** Queues a write of the current prefix; failures are ignored (it is only a head start). */
function checkpoint(state: PartialFile, cache: CacheLike | null): Promise<void> {
  if (!cache || state.received === 0 || state.received === state.saved) {
    return state.writes;
  }
  const received = state.received;
  const prefix = state.bytes.slice(0, received);
  const headers: Record<string, string> = { 'Content-Length': String(received) };
  if (state.validator) {
    headers[VALIDATOR_HEADER] = state.validator;
  }
  state.saved = received;
  state.writes = state.writes.then(async () => {
    try {
      await cache.put(partialKey(state.url), new Response(prefix, { headers }));
    } catch {
      state.saved = 0; // e.g. the quota is full; try again at the next checkpoint
    }
  });
  return state.writes;
}

/** Drops the bytes received so far, takes back their progress, and forgets the stored copy. */
function restart(
  state: PartialFile,
  cache: CacheLike | null,
  onProgress?: (deltaBytes: number) => void,
): void {
  if (state.received > 0) {
    onProgress?.(-state.received);
  }
  state.received = 0;
  state.validator = null;
  if (state.saved > 0) {
    state.saved = 0;
    state.writes = state.writes.then(async () => {
      await cache?.delete(partialKey(state.url)).catch(() => false);
    });
  }
}

function parseContentRange(
  value: string | null,
): { start: number; end: number; total: number } | null {
  const match = value ? /^bytes (\d+)-(\d+)\/(\d+)$/.exec(value.trim()) : null;
  if (!match) {
    return null;
  }
  return { start: Number(match[1]), end: Number(match[2]), total: Number(match[3]) };
}

async function readInto(
  state: PartialFile,
  response: Response,
  options: DownloadOptions,
  onChunk: () => void,
): Promise<void> {
  const size = state.entry.size;
  const every = options.checkpointBytes ?? DEFAULT_CHECKPOINT_BYTES;
  const add = (value: Uint8Array): void => {
    if (state.received + value.length > size) {
      throw new Error(`Size mismatch: more than the expected ${String(size)} bytes`);
    }
    state.bytes.set(value, state.received);
    state.received += value.length;
    options.onProgress?.(value.length);
  };
  if (!response.body) {
    add(new Uint8Array(await response.arrayBuffer()));
    return;
  }
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return;
    }
    try {
      add(value);
    } catch (error) {
      await reader.cancel();
      throw error;
    }
    onChunk();
    if (state.received - state.saved >= every) {
      void checkpoint(state, options.cache);
    }
  }
}

/**
 * One network attempt. Asks only for the bytes still missing when some are
 * already here (If-Range makes the server send the whole file instead if it
 * changed), checks the size and hash, and keeps every byte that arrived when
 * the connection drops.
 */
async function attempt(
  state: PartialFile,
  options: DownloadOptions,
  signal: AbortSignal,
  onChunk: () => void,
): Promise<void> {
  const { entry, url } = state;
  const fetchFn = options.fetchFn ?? ((u: string, init?: FetchInit) => fetch(u, init));
  const resumeFrom = state.received;
  const init: FetchInit = { signal };
  if (resumeFrom > 0) {
    init.headers = { Range: `bytes=${String(resumeFrom)}-` };
    if (state.validator) {
      init.headers['If-Range'] = state.validator;
    }
  }
  const response = await fetchFn(url, init);
  if (response.status === 416) {
    restart(state, options.cache, options.onProgress);
    throw new Error(`Could not resume ${entry.path}; starting it again`);
  }
  if (!response.ok) {
    const message = `Download failed (${String(response.status)}) for ${entry.path}`;
    throw response.status >= 400 &&
      response.status < 500 &&
      response.status !== 408 &&
      response.status !== 429
      ? new PermanentDownloadError(message)
      : new Error(message);
  }
  if (response.status === 206) {
    const range = parseContentRange(response.headers.get('Content-Range'));
    if (
      resumeFrom === 0 ||
      !range ||
      range.start !== resumeFrom ||
      range.end !== entry.size - 1 ||
      range.total !== entry.size
    ) {
      await response.body?.cancel();
      restart(state, options.cache, options.onProgress);
      throw new Error(`Unexpected partial response for ${entry.path}`);
    }
  } else {
    // The whole file: the server ignored the range, or the file changed.
    restart(state, options.cache, options.onProgress);
    state.validator = validatorOf(response);
  }
  await readInto(state, response, options, onChunk);
  if (state.received !== entry.size) {
    throw new Error(`Size mismatch: got ${String(state.received)}, expected ${String(entry.size)}`);
  }
  if ((await sha256Hex(state.bytes.buffer)) !== entry.sha256) {
    restart(state, options.cache, options.onProgress);
    throw new Error(`Hash mismatch for ${entry.path}`);
  }
}

/**
 * Runs one attempt, aborting it when no bytes arrive for `stallTimeoutMs`, so
 * a connection that silently dies (common on mobile) fails and is retried
 * instead of hanging the load. Also aborts when `options.signal` does.
 */
async function attemptWithStallTimeout(
  state: PartialFile,
  options: DownloadOptions,
): Promise<void> {
  const controller = new AbortController();
  const stallMs = options.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      controller.abort(new Error(`Download stalled for ${state.entry.path}`));
    }, stallMs);
  };
  const outer = options.signal;
  const forward = (): void => {
    controller.abort(outer?.reason);
  };
  outer?.addEventListener('abort', forward);
  arm();
  try {
    await attempt(state, options, controller.signal, arm);
  } catch (error) {
    // Prefer the stall reason over the generic AbortError it causes.
    throw controller.signal.aborted && controller.signal.reason instanceof Error
      ? controller.signal.reason
      : error;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forward);
  }
}

/**
 * Mobile connections drop requests and truncate responses; one failed part
 * must not fail a 370 MB model load, and must not throw away what arrived.
 * Starts from any stored partial copy, retries with backoff while attempts
 * make progress, and stores what it has before giving up.
 */
async function downloadWithResume(
  entry: FileEntry,
  url: string,
  options: DownloadOptions,
): Promise<{ buffer: ArrayBuffer; hadPartial: boolean }> {
  const sleep = options.sleep ?? defaultSleep;
  const state = await loadPartial(entry, url, options.cache);
  const hadPartial = state.saved > 0;
  if (state.received > 0) {
    options.onProgress?.(state.received);
  }
  let best = state.received;
  let failures = 0;
  let lastError: unknown;
  for (;;) {
    if (options.signal?.aborted) {
      throw options.signal.reason instanceof Error ? options.signal.reason : new Error('Aborted');
    }
    try {
      await attemptWithStallTimeout(state, options);
      await state.writes;
      return { buffer: state.bytes.buffer, hadPartial: hadPartial || state.saved > 0 };
    } catch (error) {
      await checkpoint(state, options.cache);
      if (error instanceof PermanentDownloadError || options.signal?.aborted) {
        throw error;
      }
      lastError = error;
      if (state.received > best) {
        best = state.received;
        failures = 0;
      } else {
        failures += 1;
      }
      if (failures >= MAX_ATTEMPTS) {
        break;
      }
      await sleep(RETRY_BASE_MS * 2 ** Math.max(0, failures - 1));
    }
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Could not download ${entry.path} after ${String(MAX_ATTEMPTS)} attempts: ${reason}`,
  );
}

/**
 * Returns one file's bytes, from the cache when possible. Network downloads
 * are checked against the manifest's size and SHA-256 before being cached; a
 * download that fails part way leaves its bytes in the cache to resume from.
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
  const { buffer, hadPartial } = await downloadWithResume(entry, url, options);
  try {
    await options.cache?.put(
      url,
      new Response(buffer, { headers: { 'Content-Length': String(entry.size) } }),
    );
    if (hadPartial) {
      await options.cache?.delete(partialKey(url));
    }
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
  const failure: { failed: boolean; error?: unknown } = { failed: false };
  // When one part fails, stop the others so they store what they have, and
  // settle before reporting: a retry then resumes instead of racing them.
  const controller = new AbortController();
  const outer = options.signal;
  const forward = (): void => {
    controller.abort(outer?.reason);
  };
  outer?.addEventListener('abort', forward);
  const fail = (error: unknown): void => {
    if (!failure.failed) {
      failure.failed = true;
      failure.error = error;
      controller.abort(error);
    }
  };
  const partOptions: DownloadOptions = { ...options, signal: controller.signal };
  const worker = async (): Promise<void> => {
    for (let index = next++; index < data.parts.length && !failure.failed; index = next++) {
      const part = data.parts[index];
      if (!part) {
        return;
      }
      try {
        const piece = await fetchVerified(part, partOptions);
        out.set(new Uint8Array(piece.buffer), offsets[index] ?? 0);
        fromCache &&= piece.fromCache;
      } catch (error) {
        fail(error);
        return;
      }
    }
  };
  const limit = Math.max(
    1,
    Math.min(options.concurrency ?? DEFAULT_CONCURRENCY, data.parts.length),
  );
  try {
    await Promise.all(Array.from({ length: limit }, worker));
  } finally {
    outer?.removeEventListener('abort', forward);
  }
  if (failure.failed) {
    throw failure.error;
  }
  return { buffer: out.buffer, fromCache };
}
