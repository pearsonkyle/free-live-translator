import { deviceOffline } from '../lib/online';
import { fetchVerified, type CacheLike, type FetchInit } from '../models/downloader';
import type { FileEntry } from '../models/manifest';

/**
 * Saving models for offline use without loading them: each file is fetched,
 * checked against its size and SHA-256, and stored under the same cache key
 * the worker reads, one file at a time. Nothing is compiled or kept in
 * memory, so this can run in the background on a phone.
 */

export interface SyncProgress {
  signal: AbortSignal;
  /** Bytes of this item stored so far, counting the file in flight. */
  onStored: (bytes: number) => void;
}

/** One thing to save for offline use: a model, a voice or the content packs. */
export interface SyncSource {
  /** Bytes in all and bytes already stored; null when this version does not offer it. */
  measure: () => Promise<{ total: number; stored: number } | null>;
  /** Downloads and stores whatever is missing. */
  save: (progress: SyncProgress) => Promise<void>;
}

/** The parts of the Cache API a source reads and writes. */
export type SourceCache = CacheLike;

export interface ManifestSourceOptions<M> {
  /** Directory of the model files, ending in "/". */
  baseUrl: string;
  manifestName: string;
  openCache: () => Promise<SourceCache | null>;
  parse: (json: unknown) => M;
  /** The files of the manifest this source saves. */
  files: (manifest: M) => FileEntry[];
  fetchFn?: (url: string, init?: FetchInit & { cache?: RequestCache }) => Promise<Response>;
}

/** A missing manifest (404): this build was made without these files. */
class NotOffered extends Error {}

/** Whether a file is stored whole, from its headers alone (the bytes are not read). */
async function isStored(cache: SourceCache, url: string, entry: FileEntry): Promise<boolean> {
  const response = await cache.match(url);
  return response !== undefined && Number(response.headers.get('Content-Length')) === entry.size;
}

/**
 * A source for files listed in a manifest next to them (speech recognition,
 * translation, voices). The manifest is read network first and stored, as the
 * workers do, so it is there when the device is offline.
 */
export function manifestSource<M>(options: ManifestSourceOptions<M>): SyncSource {
  const fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
  const manifestUrl = options.baseUrl + options.manifestName;

  const loadManifest = async (cache: SourceCache | null): Promise<M> => {
    if (deviceOffline()) {
      const stored = await cache?.match(manifestUrl);
      if (stored) {
        return options.parse(await stored.json());
      }
    }
    try {
      const response = await fetchFn(manifestUrl, { cache: 'no-cache' });
      // A missing file is a 404, or the app's own page where a host serves it for every path.
      const html = response.headers.get('content-type')?.includes('text/html') ?? false;
      if (response.status === 404 || (response.ok && html)) {
        throw new NotOffered(manifestUrl);
      }
      if (!response.ok) {
        throw new Error(`Manifest request failed (${String(response.status)})`);
      }
      const manifest = options.parse(await response.clone().json());
      await cache?.put(manifestUrl, response);
      return manifest;
    } catch (error) {
      const stored = await cache?.match(manifestUrl);
      if (stored) {
        return options.parse(await stored.json());
      }
      throw error;
    }
  };

  const files = async (): Promise<{ cache: SourceCache | null; entries: FileEntry[] } | null> => {
    const cache = await options.openCache();
    try {
      return { cache, entries: options.files(await loadManifest(cache)) };
    } catch (error) {
      if (error instanceof NotOffered) {
        return null;
      }
      throw error;
    }
  };

  return {
    measure: async () => {
      const found = await files();
      if (!found) {
        return null;
      }
      let total = 0;
      let stored = 0;
      for (const entry of found.entries) {
        total += entry.size;
        if (found.cache && (await isStored(found.cache, options.baseUrl + entry.path, entry))) {
          stored += entry.size;
        }
      }
      return { total, stored };
    },
    save: async ({ signal, onStored }) => {
      const found = await files();
      if (!found) {
        return;
      }
      const { cache, entries } = found;
      if (!cache) {
        throw new Error('This browser cannot store downloads (private browsing?).');
      }
      let done = 0;
      for (const entry of entries) {
        if (signal.aborted) {
          throw signal.reason instanceof Error ? signal.reason : new Error('Stopped');
        }
        if (!(await isStored(cache, options.baseUrl + entry.path, entry))) {
          let inFlight = 0;
          await fetchVerified(entry, {
            baseUrl: options.baseUrl,
            cache,
            fetchFn,
            signal,
            // Playback may use verified bytes once. Offline installation must keep them.
            onCacheError: (error) => {
              throw error;
            },
            onProgress: (delta) => {
              inFlight = Math.max(0, Math.min(entry.size, inFlight + delta));
              onStored(done + inFlight);
            },
          });
        }
        done += entry.size;
        onStored(done);
      }
    },
  };
}
