import { fetchVerified, type CacheLike } from '../models/downloader';
import {
  packFiles,
  PACK_IDS,
  type ContentFile,
  type ContentManifest,
  type PackId,
} from './manifest';

/**
 * Optional content packs (the full dictionary, all stroke order) are
 * downloaded on request into their own cache, checked against the manifest's
 * SHA-256, and read back from there, offline included.
 */

export const PACK_CACHE_NAME = 'content-packs-v1';

export interface PackStatus {
  id: PackId;
  /** Bytes of the pack's files already stored. */
  stored: number;
  size: number;
  ready: boolean;
}

export interface PackEnvironment {
  baseUrl: string;
  caches: CacheStorage | undefined;
  fetchFn?: typeof fetch;
}

/** Cache keys are absolute URLs; manifest paths are relative to the page. */
function absolute(url: string): string {
  const page = typeof location === 'undefined' ? 'http://localhost/' : location.href;
  return new URL(url, page).href;
}

async function openPackCache(caches: CacheStorage | undefined): Promise<Cache | null> {
  if (!caches) {
    return null;
  }
  try {
    return await caches.open(PACK_CACHE_NAME);
  } catch {
    return null;
  }
}

function asCacheLike(cache: Cache): CacheLike {
  return {
    match: (url) => cache.match(url),
    put: (url, response) => cache.put(url, response),
    delete: (url) => cache.delete(url),
  };
}

export async function packStatus(
  manifest: ContentManifest,
  id: PackId,
  environment: PackEnvironment,
): Promise<PackStatus> {
  const files = packFiles(manifest, id);
  const size = files.reduce((sum, entry) => sum + entry.size, 0);
  const cache = await openPackCache(environment.caches);
  if (!cache) {
    return { id, stored: 0, size, ready: false };
  }
  const keys = new Set((await cache.keys()).map((request) => request.url));
  const stored = files
    .filter((entry) => keys.has(absolute(environment.baseUrl + entry.path)))
    .reduce((sum, entry) => sum + entry.size, 0);
  return { id, stored, size, ready: files.length > 0 && stored === size };
}

/** Downloads every file of a pack that is not stored yet. */
export async function downloadPack(
  manifest: ContentManifest,
  id: PackId,
  environment: PackEnvironment & {
    onProgress?: (deltaBytes: number) => void;
    signal?: AbortSignal;
  },
): Promise<void> {
  const cache = await openPackCache(environment.caches);
  if (!cache) {
    throw new Error('This browser cannot store downloads (private browsing?).');
  }
  const files = packFiles(manifest, id);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < files.length) {
      const entry = files[next];
      next += 1;
      if (entry) {
        await fetchVerified(entry, {
          baseUrl: environment.baseUrl,
          cache: asCacheLike(cache),
          ...(environment.fetchFn ? { fetchFn: environment.fetchFn } : {}),
          ...(environment.onProgress ? { onProgress: environment.onProgress } : {}),
          ...(environment.signal ? { signal: environment.signal } : {}),
        });
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

/** Removes a pack, and any files left over from older versions of any pack. */
export async function removePack(
  manifest: ContentManifest,
  id: PackId | null,
  environment: PackEnvironment,
): Promise<void> {
  const cache = await openPackCache(environment.caches);
  if (!cache) {
    return;
  }
  const current = new Set(
    PACK_IDS.filter((other) => other !== id).flatMap((other) =>
      packFiles(manifest, other).map((entry) => absolute(environment.baseUrl + entry.path)),
    ),
  );
  for (const request of await cache.keys()) {
    if (!current.has(request.url.replace(/\?partial$/, ''))) {
      await cache.delete(request);
    }
  }
}

/** A stored pack file, or null if it has not been downloaded. */
export async function readPackFile(
  entry: ContentFile,
  environment: PackEnvironment,
): Promise<Response | null> {
  const cache = await openPackCache(environment.caches);
  const response = await cache?.match(environment.baseUrl + entry.path);
  return response ?? null;
}
