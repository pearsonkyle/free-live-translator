import { deviceOffline } from '../lib/online';
import type { CacheLike } from '../models/downloader';
import { parseTtsManifest, TTS_MANIFEST_NAME, type TtsManifest } from './manifest';

/** Cache Storage name for the speech output runtime and voices. */
export const TTS_CACHE_NAME = 'tts-voices-v1';

export async function openTtsCache(storage: CacheStorage | undefined): Promise<Cache | null> {
  try {
    return storage ? await storage.open(TTS_CACHE_NAME) : null;
  } catch {
    return null; // e.g. private browsing: every use downloads again
  }
}

export function asCacheLike(cache: Cache | null): CacheLike | null {
  return cache
    ? {
        match: (url) => cache.match(url),
        put: (url, response) => cache.put(url, response),
        delete: (url) => cache.delete(url),
      }
    : null;
}

/** Network first so new deployments are picked up; the stored copy when offline. */
export async function loadTtsManifest(
  baseUrl: string,
  cache: Cache | null,
  fetchFn: typeof fetch = fetch,
): Promise<TtsManifest> {
  const url = baseUrl + TTS_MANIFEST_NAME;
  if (deviceOffline()) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseTtsManifest(await cached.json());
    }
  }
  try {
    const response = await fetchFn(url, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Voice list request failed (${String(response.status)})`);
    }
    const manifest = parseTtsManifest(await response.clone().json());
    await cache?.put(url, response).catch(() => undefined);
    return manifest;
  } catch (error) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseTtsManifest(await cached.json());
    }
    throw error;
  }
}

/** Ids of the voices whose every part is stored on this device. */
export async function storedVoices(
  manifest: TtsManifest,
  baseUrl: string,
  cache: Pick<Cache, 'match'> | null,
): Promise<Set<string>> {
  const out = new Set<string>();
  if (!cache) {
    return out;
  }
  for (const voice of manifest.voices) {
    const found = await Promise.all(
      voice.bundle.parts.map((part) => cache.match(baseUrl + part.path)),
    );
    if (found.every((response) => response !== undefined)) {
      out.add(voice.id);
    }
  }
  return out;
}

/** Removes a voice's stored parts (finished and partly downloaded). The runtime stays. */
export async function deleteVoice(
  manifest: TtsManifest,
  baseUrl: string,
  voiceId: string,
  cache: Pick<Cache, 'delete'> | null,
  partialSuffix: string,
): Promise<void> {
  const voice = manifest.voices.find((v) => v.id === voiceId);
  if (!voice || !cache) {
    return;
  }
  await Promise.all(
    voice.bundle.parts.flatMap((part) => [
      cache.delete(baseUrl + part.path),
      cache.delete(baseUrl + part.path + partialSuffix),
    ]),
  );
}
