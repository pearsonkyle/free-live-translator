import { SPEECH_CACHE_NAME } from '../../asr/cache';
import { MT_CACHE_NAME } from '../../mt/cache';
import { TTS_CACHE_NAME } from '../../tts/store';

/**
 * What this browser holds for offline use. The app itself is in the service
 * worker's precache; models and voices are in their own caches, written when
 * they are downloaded on the Translate tab.
 */

export type LibraryItemId = 'app' | 'speech' | 'translation' | 'voices';

export interface LibraryItem {
  id: LibraryItemId;
  ready: boolean;
  files: number;
  /** The cache to delete to remove this item; null when it cannot be removed here. */
  cacheName: string | null;
}

const PRECACHE_PREFIX = 'workbox-precache';

const MODEL_CACHES: { id: LibraryItemId; cacheName: string }[] = [
  { id: 'speech', cacheName: SPEECH_CACHE_NAME },
  { id: 'translation', cacheName: MT_CACHE_NAME },
  { id: 'voices', cacheName: TTS_CACHE_NAME },
];

async function countFiles(storage: CacheStorage, name: string): Promise<number> {
  const cache = await storage.open(name);
  return (await cache.keys()).length;
}

export async function readLibrary(storage: CacheStorage | undefined): Promise<LibraryItem[]> {
  if (!storage) {
    return [
      { id: 'app', ready: false, files: 0, cacheName: null },
      ...MODEL_CACHES.map(({ id }) => ({ id, ready: false, files: 0, cacheName: null })),
    ];
  }
  const names = await storage.keys().catch(() => [] as string[]);
  const precache = names.find((name) => name.startsWith(PRECACHE_PREFIX));
  const app: LibraryItem = {
    id: 'app',
    ready: precache !== undefined,
    files: precache === undefined ? 0 : await countFiles(storage, precache).catch(() => 0),
    cacheName: null,
  };
  const models = await Promise.all(
    MODEL_CACHES.map(async ({ id, cacheName }): Promise<LibraryItem> => {
      if (!names.includes(cacheName)) {
        return { id, ready: false, files: 0, cacheName };
      }
      const files = await countFiles(storage, cacheName).catch(() => 0);
      return { id, ready: files > 0, files, cacheName };
    }),
  );
  return [app, ...models];
}

export async function removeItem(
  storage: CacheStorage | undefined,
  item: LibraryItem,
): Promise<void> {
  if (storage && item.cacheName !== null) {
    await storage.delete(item.cacheName);
  }
}

export interface StorageUse {
  used: number;
  quota: number;
}

export async function storageUse(manager: StorageManager | undefined): Promise<StorageUse | null> {
  if (!manager || typeof manager.estimate !== 'function') {
    return null;
  }
  try {
    const { usage, quota } = await manager.estimate();
    return usage === undefined || quota === undefined ? null : { used: usage, quota };
  } catch {
    return null;
  }
}

/** "12 MB", "1.4 GB": sizes for people, in the interface language's number format. */
export function formatBytes(bytes: number, locale: string): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = value < 10 && unit > 0 ? 1 : 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  return `${number} ${units[unit] ?? 'B'}`;
}
