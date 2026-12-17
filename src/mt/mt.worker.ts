import { deviceOffline } from '../lib/online';
import { parseMtRequest } from '../lib/validate';
import type { CacheLike } from '../models/downloader';
import { modelBytes, parseMtManifest, type MtManifest } from '../models/mtManifest';
import { MT_CACHE_NAME as CACHE_NAME } from './cache';
import { createManifestFetch } from './modelFetch';
import { createOfflineTranslator, type Translate } from './offline';
import { writtenChinese } from './normalize';
import { TranslationQueue } from './queue';
import type { ChineseTarget } from './target';
import type { Direction, MtResponse } from './types';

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
/** Which way each queued request translates, by request id. */
const directions = new Map<number, { direction: Direction; target?: ChineseTarget }>();
/** Set once English to Chinese has been asked for, so it can be loaded ahead of use. */
let reverseTranslator: (() => Promise<Translate>) | null = null;
let prepareRequested = false;

/** Hong Kong Traditional characters, loaded only if Cantonese output is used. */
async function toCantonese(text: string): Promise<string> {
  const { toHongKong } = await import('./hant');
  return toHongKong(text);
}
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
  if (deviceOffline()) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseMtManifest(await cached.json());
    }
  }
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

/** Loads one direction's model, reporting download progress for it. */
async function loadTranslator(
  direction: Direction,
  manifest: MtManifest,
  baseUrl: string,
  cache: Cache | null,
): Promise<{ translate: Translate; bytes: number; fromCache: boolean }> {
  const modelId = direction === 'zh-en' ? manifest.model : manifest.reverseModel;
  // The runtime is downloaded with whichever model loads first.
  const runtimeBytes = manifest.files.reduce(
    (n, file) => (file.path.startsWith('ort/') ? n + file.size : n),
    0,
  );
  const total = modelBytes(manifest, modelId) + (direction === 'zh-en' ? runtimeBytes : 0);

  let loaded = 0;
  let lastPost = 0;
  let fromCache = true;
  let downloadError: Error | null = null;
  const cacheLike: CacheLike | null = cache
    ? {
        match: (url) => cache.match(url),
        put: (url, response) => cache.put(url, response),
        delete: (url) => cache.delete(url),
      }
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
        post({ type: 'progress', direction, loaded, total });
      }
    },
  });

  try {
    const translate = await createOfflineTranslator(modelId, baseUrl, modelFetch);
    return { translate, bytes: total, fromCache };
  } catch (error) {
    // Prefer the download failure over the library's generic "file not found".
    throw (downloadError as Error | null) ?? error;
  }
}

async function init(baseUrl: string): Promise<void> {
  const t0 = performance.now();
  const cache = await openCache();
  const manifest = await loadManifest(baseUrl, cache);
  const forward = await loadTranslator('zh-en', manifest, baseUrl, cache);

  // English to Chinese is only needed when the user types or turns on
  // "Translate my English", so its 128 MB model is downloaded and held in
  // memory from the first such request onwards.
  let reverse: Promise<Translate> | null = null;
  reverseTranslator = (): Promise<Translate> => {
    reverse ??= loadTranslator('en-zh', manifest, baseUrl, cache).then(
      (result) => result.translate,
      (error: unknown) => {
        reverse = null; // allow a retry on the next request
        throw error;
      },
    );
    return reverse;
  };

  queue = new TranslationQueue(
    async (text, id) => {
      const { direction, target } = directions.get(id) ?? { direction: 'zh-en' };
      directions.delete(id);
      if (direction === 'zh-en' || !reverseTranslator) {
        return forward.translate(text);
      }
      const chinese = writtenChinese(text, await (await reverseTranslator())(text));
      return target === 'cantonese' ? toCantonese(chinese) : chinese;
    },
    {
      onResult: (id, text, ms) => {
        post({ type: 'translation', id, text, ms });
      },
      onSkipped: (id) => {
        directions.delete(id);
        post({ type: 'skipped', id });
      },
      onError: (id, message) => {
        post({ type: 'error', id, message });
      },
    },
  );
  if (prepareRequested) {
    prepareReverse();
  }
  post({
    type: 'ready',
    loadMs: performance.now() - t0,
    modelBytes: forward.bytes,
    fromCache: forward.fromCache,
  });
}

/**
 * Loads English to Chinese ahead of its first use. A failure here is not
 * fatal: Chinese to English still works, and the next English line retries.
 */
function prepareReverse(): void {
  prepareRequested = true;
  reverseTranslator?.().catch((error: unknown) => {
    console.warn('English to Chinese model did not load; it will retry on next use.', error);
    post({ type: 'progress', direction: 'en-zh', loaded: 0, total: 0 }); // ends the progress line
  });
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
        directions.set(
          request.id,
          request.target === undefined
            ? { direction: request.direction }
            : { direction: request.direction, target: request.target },
        );
        queue.enqueue(request.id, request.text);
      } else {
        post({ type: 'error', id: request.id, message: 'Translation model is not loaded' });
      }
      break;
    case 'prepare':
      if (request.direction === 'en-zh') {
        prepareReverse();
      }
      break;
  }
};
