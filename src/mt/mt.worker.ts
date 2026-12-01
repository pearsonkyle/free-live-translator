import { parseMtRequest } from '../lib/validate';
import type { CacheLike } from '../models/downloader';
import { parseMtManifest, type MtManifest } from '../models/mtManifest';
import { createManifestFetch } from './modelFetch';
import { createOfflineTranslator } from './offline';
import { TranslationQueue } from './queue';
import type { MtResponse } from './types';

const CACHE_NAME = 'mt-models-v1';
const MANIFEST_NAME = 'manifest.json';
const PROGRESS_INTERVAL_MS = 100;

const scope = self as unknown as {
  postMessage: (message: MtResponse) => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  location: { origin: string };
};

function post(message: MtResponse): void {
  scope.postMessage(message);
}

let warnedCacheFull = false;
function warnCacheFull(error: unknown): void {
  if (!warnedCacheFull) {
    warnedCacheFull = true;
    console.warn('Translation model could not be stored offline; it will download again.', error);
  }
}

let queue: TranslationQueue | null = null;
let initStarted = false;

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

/** Network first so new deployments are picked up; cached copy when offline. */
async function loadManifest(baseUrl: string, cache: Cache | null): Promise<MtManifest> {
  const url = baseUrl + MANIFEST_NAME;
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Manifest request failed (${String(response.status)})`);
    }
    const manifest = parseMtManifest(await response.clone().json());
    await cache?.put(url, response);
    return manifest;
  } catch (error) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseMtManifest(await cached.json());
    }
    throw error;
  }
}

async function init(baseUrl: string): Promise<void> {
  const t0 = performance.now();
  const cache = await openCache();
  const manifest = await loadManifest(baseUrl, cache);
  const total = manifest.files.reduce((n, file) => n + file.size, 0);

  let loaded = 0;
  let lastPost = 0;
  let fromCache = true;
  let downloadError: Error | null = null;
  const cacheLike: CacheLike | null = cache
    ? { match: (url) => cache.match(url), put: (url, response) => cache.put(url, response) }
    : null;
  const modelFetch = createManifestFetch(manifest, {
    baseUrl,
    origin: scope.location.origin,
    cache: cacheLike,
    fetchFn: (url, init) => {
      fromCache = false;
      return fetch(url, init);
    },
    onCacheError: warnCacheFull,
    onError: (error) => {
      downloadError = error;
    },
    onProgress: (delta) => {
      // The library may read a file more than once; never report past 100%.
      // Deltas are negative when a failed attempt is rolled back before a retry.
      loaded = Math.max(0, Math.min(total, loaded + delta));
      const now = performance.now();
      if (now - lastPost >= PROGRESS_INTERVAL_MS || loaded === total) {
        lastPost = now;
        post({ type: 'progress', loaded, total });
      }
    },
  });

  let translate: Awaited<ReturnType<typeof createOfflineTranslator>>;
  try {
    translate = await createOfflineTranslator(manifest, baseUrl, modelFetch);
  } catch (error) {
    // Prefer the download failure over the library's generic "file not found".
    throw (downloadError as Error | null) ?? error;
  }
  queue = new TranslationQueue(translate, {
    onResult: (id, text, ms) => {
      post({ type: 'translation', id, text, ms });
    },
    onSkipped: (id) => {
      post({ type: 'skipped', id });
    },
    onError: (id, message) => {
      post({ type: 'error', id, message });
    },
  });
  post({ type: 'ready', loadMs: performance.now() - t0, modelBytes: total, fromCache });
}

function fail(error: unknown): void {
  post({ type: 'error', message: error instanceof Error ? error.message : String(error) });
}

scope.onmessage = (event: MessageEvent<unknown>): void => {
  const request = parseMtRequest(event.data);
  if (!request) {
    post({ type: 'error', message: 'Ignored a malformed message' });
    return;
  }
  switch (request.type) {
    case 'init':
      if (!initStarted) {
        initStarted = true;
        init(request.baseUrl).catch((error: unknown) => {
          initStarted = false;
          fail(error);
        });
      }
      break;
    case 'translate':
      if (queue) {
        queue.enqueue(request.id, request.text);
      } else {
        post({ type: 'error', id: request.id, message: 'Translation model is not loaded' });
      }
      break;
  }
};
