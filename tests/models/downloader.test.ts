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
const noSleep = (): Promise<void> => Promise.resolve();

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
    expect(fetchFn).toHaveBeenCalledWith('/app/sherpa/a.bin', expect.anything());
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
    const result = await fetchVerified(e, { baseUrl: BASE, cache, fetchFn, sleep: noSleep });
    expect(result.fromCache).toBe(true);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('re-downloads when the cached copy has the wrong size', async () => {
    const body = bytes(100, 3);
    const e = entry('a.bin', body);
    const cache = memoryCache();
    cache.store.set('/app/sherpa/a.bin', bytes(7, 0));
    const fetchFn = vi.fn(() => Promise.resolve(new Response(body)));
    const result = await fetchVerified(e, { baseUrl: BASE, cache, fetchFn, sleep: noSleep });
    expect(result.fromCache).toBe(false);
    expect(cache.store.get('/app/sherpa/a.bin')?.length).toBe(100);
  });

  it('rejects a hash mismatch and does not cache it', async () => {
    const e = entry('a.bin', bytes(100, 4));
    const cache = memoryCache();
    const fetchFn = vi.fn(() => Promise.resolve(new Response(bytes(100, 5))));
    await expect(
      fetchVerified(e, { baseUrl: BASE, cache, fetchFn, sleep: noSleep }),
    ).rejects.toThrow(/hash/i);
    expect(cache.store.size).toBe(0);
  });

  it('rejects a size mismatch', async () => {
    const e = entry('a.bin', bytes(100, 6));
    const fetchFn = vi.fn(() => Promise.resolve(new Response(bytes(99, 6))));
    await expect(
      fetchVerified(e, { baseUrl: BASE, cache: memoryCache(), fetchFn, sleep: noSleep }),
    ).rejects.toThrow(/size/i);
  });

  it('rejects HTTP errors', async () => {
    const e = entry('a.bin', bytes(10, 7));
    const fetchFn = vi.fn(() => Promise.resolve(new Response('nope', { status: 404 })));
    await expect(
      fetchVerified(e, { baseUrl: BASE, cache: memoryCache(), fetchFn, sleep: noSleep }),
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

describe('fetchVerified retries', () => {
  const noWait = (): Promise<void> => Promise.resolve();

  it('retries a network failure and then succeeds', async () => {
    const body = bytes(200, 1);
    let calls = 0;
    const fetchFn = vi.fn(() =>
      ++calls < 3
        ? Promise.reject(new TypeError('Load failed'))
        : Promise.resolve(new Response(body)),
    );
    const sleep = vi.fn<(ms: number) => Promise<void>>(noWait);
    const result = await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache: null,
      fetchFn,
      sleep,
    });
    expect(result.buffer.byteLength).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([500, 1000]);
  });

  it('retries a truncated download and a server error', async () => {
    const body = bytes(200, 2);
    const responses = [
      new Response(body.subarray(0, 50)),
      new Response(null, { status: 503 }),
      new Response(body),
    ];
    const fetchFn = vi.fn(() =>
      Promise.resolve(responses.shift() ?? new Response(null, { status: 500 })),
    );
    const result = await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache: null,
      fetchFn,
      sleep: noWait,
    });
    expect(new Uint8Array(result.buffer)).toEqual(body);
  });

  it('does not double-count progress from a failed attempt', async () => {
    const body = bytes(200, 3);
    const responses = [new Response(body.subarray(0, 120)), new Response(body)];
    const fetchFn = vi.fn(() => Promise.resolve(responses.shift() ?? new Response(body)));
    let total = 0;
    await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache: null,
      fetchFn,
      sleep: noWait,
      onProgress: (delta) => {
        total += delta;
      },
    });
    expect(total).toBe(200);
  });

  it('gives up after the attempt limit with the last error', async () => {
    const fetchFn = vi.fn(() => Promise.reject(new TypeError('Load failed')));
    await expect(
      fetchVerified(entry('a.bin', bytes(10, 4)), {
        baseUrl: BASE,
        cache: null,
        fetchFn,
        sleep: noWait,
      }),
    ).rejects.toThrow(/a\.bin.*3 attempts.*Load failed/);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('does not retry a missing file', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response(null, { status: 404 })));
    await expect(
      fetchVerified(entry('a.bin', bytes(10, 5)), {
        baseUrl: BASE,
        cache: null,
        fetchFn,
        sleep: noWait,
      }),
    ).rejects.toThrow(/404/);
    expect(fetchFn).toHaveBeenCalledTimes(1);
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

  it('downloads several parts at once but never more than the limit', async () => {
    const parts = Array.from({ length: 7 }, (_, i) => bytes(50 + i, i));
    let active = 0;
    let peak = 0;
    const fetchFn = vi.fn(async (url: string) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      const index = Number(/part-(\d+)/.exec(url)?.[1]);
      return new Response(parts[index]);
    });
    const entries = parts.map((p, i) => entry(`data/part-${String(i)}.bin`, p));
    const size = parts.reduce((n, p) => n + p.length, 0);
    const result = await assembleParts(
      { size, parts: entries },
      { baseUrl: BASE, cache: null, fetchFn, concurrency: 3 },
    );
    expect(peak).toBe(3);
    const out = new Uint8Array(result.buffer);
    let offset = 0;
    for (const p of parts) {
      expect(out.subarray(offset, offset + p.length)).toEqual(p);
      offset += p.length;
    }
  });

  it('fails as a whole when one part fails', async () => {
    const good = bytes(10, 1);
    const fetchFn = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('b.bin') ? new Response(null, { status: 500 }) : new Response(good),
      ),
    );
    await expect(
      assembleParts(
        { size: 20, parts: [entry('a.bin', good), entry('b.bin', good)] },
        { baseUrl: BASE, cache: null, fetchFn, sleep: noSleep },
      ),
    ).rejects.toThrow(/500/);
  });
});

describe('fetchVerified stalls and storage', () => {
  it('aborts and retries a download that stalls', async () => {
    const body = bytes(100, 3);
    let calls = 0;
    const fetchFn = vi.fn((_url: string, init?: { signal?: AbortSignal }) => {
      calls += 1;
      if (calls === 1) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            init?.signal?.addEventListener('abort', () => {
              controller.error(new DOMException('Aborted', 'AbortError'));
            });
          },
        });
        return Promise.resolve(new Response(stream));
      }
      return Promise.resolve(new Response(body));
    });
    const result = await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache: null,
      fetchFn,
      sleep: noSleep,
      stallTimeoutMs: 20,
    });
    expect(result.buffer.byteLength).toBe(100);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('names the stall when every attempt stalls', async () => {
    const fetchFn = vi.fn((_url: string, init?: { signal?: AbortSignal }) =>
      Promise.resolve(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              init?.signal?.addEventListener('abort', () => {
                controller.error(new DOMException('Aborted', 'AbortError'));
              });
            },
          }),
        ),
      ),
    );
    await expect(
      fetchVerified(entry('a.bin', bytes(10, 1)), {
        baseUrl: BASE,
        cache: null,
        fetchFn,
        sleep: noSleep,
        stallTimeoutMs: 10,
      }),
    ).rejects.toThrow(/stalled/i);
  });

  it('still returns verified bytes when the cache is full', async () => {
    const body = bytes(50, 4);
    const cache: CacheLike = {
      match: () => Promise.resolve(undefined),
      put: () => Promise.reject(new DOMException('Quota exceeded', 'QuotaExceededError')),
    };
    const onCacheError = vi.fn();
    const result = await fetchVerified(entry('a.bin', body), {
      baseUrl: BASE,
      cache,
      fetchFn: () => Promise.resolve(new Response(body)),
      onCacheError,
    });
    expect(result.buffer.byteLength).toBe(50);
    expect(onCacheError).toHaveBeenCalledTimes(1);
  });
});
