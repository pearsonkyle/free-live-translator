// @vitest-environment node
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { assembleParts, fetchVerified, type CacheLike } from '../../src/models/downloader';
import type { FileEntry } from '../../src/models/manifest';

function bytes(n: number, seed: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (i * 31 + seed) & 0xff;
  return out;
}

function entry(path: string, body: Uint8Array): FileEntry {
  return { path, size: body.length, sha256: createHash('sha256').update(body).digest('hex') };
}

function memoryCache(): CacheLike & { store: Map<string, Uint8Array<ArrayBuffer>> } {
  const store = new Map<string, Uint8Array<ArrayBuffer>>();
  return {
    store,
    match: (url) => {
      const hit = store.get(url);
      return Promise.resolve(hit ? new Response(hit) : undefined);
    },
    put: async (url, response) => {
      store.set(url, new Uint8Array(await response.arrayBuffer()));
    },
  };
}

const BASE = '/app/sherpa/';

describe('fetchVerified', () => {
  it('downloads, verifies, caches and reports progress', async () => {
    const body = bytes(5000, 1);
    const e = entry('a.bin', body);
    const cache = memoryCache();
    const fetchFn = vi.fn(() => Promise.resolve(new Response(body)));
    const onProgress = vi.fn();
    const result = await fetchVerified(e, { baseUrl: BASE, cache, fetchFn, onProgress });
    expect(new Uint8Array(result.buffer)).toEqual(body);
    expect(result.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalledWith('/app/sherpa/a.bin');
    expect(cache.store.has('/app/sherpa/a.bin')).toBe(true);
    const total = onProgress.mock.calls.reduce((n, [delta]) => n + (delta as number), 0);
    expect(total).toBe(5000);
  });

  it('uses the cache without touching the network', async () => {
    const body = bytes(100, 2);
    const e = entry('a.bin', body);
    const cache = memoryCache();
    cache.store.set('/app/sherpa/a.bin', body);
    const fetchFn = vi.fn();
    const result = await fetchVerified(e, { baseUrl: BASE, cache, fetchFn });
    expect(result.fromCache).toBe(true);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('re-downloads when the cached copy has the wrong size', async () => {
    const body = bytes(100, 3);
    const e = entry('a.bin', body);
    const cache = memoryCache();
    cache.store.set('/app/sherpa/a.bin', bytes(7, 0));
    const fetchFn = vi.fn(() => Promise.resolve(new Response(body)));
    const result = await fetchVerified(e, { baseUrl: BASE, cache, fetchFn });
    expect(result.fromCache).toBe(false);
    expect(cache.store.get('/app/sherpa/a.bin')?.length).toBe(100);
  });

  it('rejects a hash mismatch and does not cache it', async () => {
    const e = entry('a.bin', bytes(100, 4));
    const cache = memoryCache();
    const fetchFn = vi.fn(() => Promise.resolve(new Response(bytes(100, 5))));
    await expect(fetchVerified(e, { baseUrl: BASE, cache, fetchFn })).rejects.toThrow(/hash/i);
    expect(cache.store.size).toBe(0);
  });

  it('rejects a size mismatch', async () => {
    const e = entry('a.bin', bytes(100, 6));
    const fetchFn = vi.fn(() => Promise.resolve(new Response(bytes(99, 6))));
    await expect(
      fetchVerified(e, { baseUrl: BASE, cache: memoryCache(), fetchFn }),
    ).rejects.toThrow(/size/i);
  });

  it('rejects HTTP errors', async () => {
    const e = entry('a.bin', bytes(10, 7));
    const fetchFn = vi.fn(() => Promise.resolve(new Response('nope', { status: 404 })));
    await expect(
      fetchVerified(e, { baseUrl: BASE, cache: memoryCache(), fetchFn }),
    ).rejects.toThrow(/404/);
  });

  it('works without a cache', async () => {
    const body = bytes(64, 8);
    const fetchFn = vi.fn(() => Promise.resolve(new Response(body)));
    const result = await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache: null,
      fetchFn,
    });
    expect(result.buffer.byteLength).toBe(64);
  });
});

describe('assembleParts', () => {
  it('joins parts in order into one buffer', async () => {
    const a = bytes(300, 1);
    const b = bytes(200, 2);
    const bodies = new Map([
      ['/app/sherpa/data/part-000.bin', a],
      ['/app/sherpa/data/part-001.bin', b],
    ]);
    const fetchFn = vi.fn((url: string) => Promise.resolve(new Response(bodies.get(url))));
    const result = await assembleParts(
      { size: 500, parts: [entry('data/part-000.bin', a), entry('data/part-001.bin', b)] },
      { baseUrl: BASE, cache: memoryCache(), fetchFn },
    );
    const out = new Uint8Array(result.buffer);
    expect(out.length).toBe(500);
    expect(out.subarray(0, 300)).toEqual(a);
    expect(out.subarray(300)).toEqual(b);
    expect(result.fromCache).toBe(false);
  });
});
