import { describe, expect, it } from 'vitest';
import { SPEECH_CACHE_NAME } from '../../../src/asr/cache';
import {
  formatBytes,
  readLibrary,
  removeItem,
  storageUse,
} from '../../../src/features/offline/library';
import { MT_CACHE_NAME } from '../../../src/mt/cache';

function fakeCaches(contents: Record<string, number>): CacheStorage {
  const store = new Map(Object.entries(contents));
  return {
    keys: () => Promise.resolve([...store.keys()]),
    has: (name: string) => Promise.resolve(store.has(name)),
    delete: (name: string) => Promise.resolve(store.delete(name)),
    open: (name: string) =>
      Promise.resolve({
        keys: () => Promise.resolve(Array.from({ length: store.get(name) ?? 0 }, () => ({}))),
      } as unknown as Cache),
    match: () => Promise.resolve(undefined),
  };
}

describe('offline library', () => {
  it('reports the app, models and voices this browser holds', async () => {
    const caches = fakeCaches({
      'workbox-precache-v2-https://example.test/': 40,
      [SPEECH_CACHE_NAME]: 3,
      [MT_CACHE_NAME]: 0,
    });
    const items = await readLibrary(caches);
    expect(items.map((item) => [item.id, item.ready, item.files])).toEqual([
      ['app', true, 40],
      ['speech', true, 3],
      ['translation', false, 0],
      ['voices', false, 0],
    ]);
    expect(items[0]?.cacheName).toBeNull();
  });

  it('removes a model by deleting its cache', async () => {
    const caches = fakeCaches({ [SPEECH_CACHE_NAME]: 3 });
    const [, speech] = await readLibrary(caches);
    expect(speech?.ready).toBe(true);
    if (speech) {
      await removeItem(caches, speech);
    }
    expect((await readLibrary(caches))[1]?.ready).toBe(false);
  });

  it('copes with a browser that has no caches', async () => {
    const items = await readLibrary(undefined);
    expect(items.every((item) => !item.ready)).toBe(true);
  });

  it('reads storage use when the browser shares it', async () => {
    const manager = {
      estimate: () => Promise.resolve({ usage: 2_000_000, quota: 8_000_000_000 }),
    } as unknown as StorageManager;
    expect(await storageUse(manager)).toEqual({ used: 2_000_000, quota: 8_000_000_000 });
    expect(await storageUse(undefined)).toBeNull();
  });

  it('formats sizes for people', () => {
    expect(formatBytes(512, 'en')).toBe('512 B');
    expect(formatBytes(240_000_000, 'en')).toBe('240 MB');
    expect(formatBytes(1_450_000_000, 'en')).toBe('1.5 GB');
    expect(formatBytes(3_200, 'en')).toBe('3.2 KB');
  });
});
