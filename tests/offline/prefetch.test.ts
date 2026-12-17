// @vitest-environment node
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { CacheLike } from '../../src/models/downloader';
import type { FileEntry } from '../../src/models/manifest';
import { manifestSource } from '../../src/offline/prefetch';

function bytes(n: number, seed: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (i * 17 + seed) & 0xff;
  return out;
}

function entry(path: string, body: Uint8Array): FileEntry {
  return { path, size: body.length, sha256: createHash('sha256').update(body).digest('hex') };
}

function memoryCache(): CacheLike & { store: Map<string, Response> } {
  const store = new Map<string, Response>();
  return {
    store,
    match: (url) => Promise.resolve(store.get(url)?.clone()),
    put: async (url, response) => {
      const body = await response.arrayBuffer();
      store.set(url, new Response(body, { headers: response.headers }));
    },
    delete: (url) => Promise.resolve(store.delete(url)),
  };
}

const BASE = '/app/sherpa/';
const files = { a: bytes(3000, 1), b: bytes(5000, 2), c: bytes(1000, 3) };
const manifest = {
  files: [entry('a.bin', files.a), entry('b.bin', files.b), entry('c.bin', files.c)],
};

function server(): { fetchFn: (url: string) => Promise<Response>; requests: string[] } {
  const requests: string[] = [];
  return {
    requests,
    fetchFn: (url: string) => {
      requests.push(url);
      if (url === `${BASE}manifest.json`) {
        return Promise.resolve(Response.json(manifest));
      }
      const name = url.slice(BASE.length).replace('.bin', '') as keyof typeof files;
      const body = files[name] as Uint8Array<ArrayBuffer> | undefined;
      return Promise.resolve(body ? new Response(body) : new Response(null, { status: 404 }));
    },
  };
}

function source(cache: CacheLike | null, fetchFn: (url: string) => Promise<Response>) {
  return manifestSource({
    baseUrl: BASE,
    manifestName: 'manifest.json',
    openCache: () => Promise.resolve(cache),
    parse: (json) => json as typeof manifest,
    files: (parsed) => parsed.files,
    fetchFn,
  });
}

describe('manifestSource', () => {
  it.each(['manifest.json', 'a.bin'])('propagates a full cache when writing %s', async (file) => {
    const cache = memoryCache();
    const put = cache.put.bind(cache);
    cache.put = (url, body) =>
      url.endsWith(file) ? Promise.reject(new Error('cache full')) : put(url, body);
    await expect(
      source(cache, server().fetchFn).save({
        signal: new AbortController().signal,
        onStored: vi.fn(),
      }),
    ).rejects.toThrow('cache full');
  });
  it('saves every file under the key the worker reads, and the manifest too', async () => {
    const cache = memoryCache();
    const { fetchFn } = server();
    const stored: number[] = [];
    const items = source(cache, fetchFn);

    expect(await items.measure()).toEqual({ total: 9000, stored: 0 });
    await items.save({ signal: new AbortController().signal, onStored: (n) => stored.push(n) });

    expect([...cache.store.keys()].sort()).toEqual([
      '/app/sherpa/a.bin',
      '/app/sherpa/b.bin',
      '/app/sherpa/c.bin',
      '/app/sherpa/manifest.json',
    ]);
    expect(stored.at(-1)).toBe(9000);
    expect(stored).toEqual([...stored].sort((x, y) => x - y));
    expect(await items.measure()).toEqual({ total: 9000, stored: 9000 });
  });

  it('downloads only what is missing, and reads nothing it already has', async () => {
    const cache = memoryCache();
    await cache.put(
      `${BASE}a.bin`,
      new Response(files.a, { headers: { 'Content-Length': String(files.a.length) } }),
    );
    const { fetchFn, requests } = server();
    const items = source(cache, fetchFn);
    expect(await items.measure()).toEqual({ total: 9000, stored: 3000 });
    await items.save({ signal: new AbortController().signal, onStored: vi.fn() });
    expect(requests.filter((url) => url.endsWith('.bin'))).toEqual([
      '/app/sherpa/b.bin',
      '/app/sherpa/c.bin',
    ]);
  });

  it('uses the stored manifest when offline', async () => {
    const cache = memoryCache();
    await source(cache, server().fetchFn).measure();
    const offline = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));
    expect(await source(cache, offline).measure()).toEqual({ total: 9000, stored: 0 });
  });

  it('makes no request for the manifest while the device says it is offline', async () => {
    const cache = memoryCache();
    await source(cache, server().fetchFn).measure();
    vi.stubGlobal('navigator', { onLine: false });
    try {
      const { fetchFn, requests } = server();
      expect(await source(cache, fetchFn).measure()).toEqual({ total: 9000, stored: 0 });
      expect(requests).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says a build without the files does not offer them', async () => {
    const missing = (): Promise<Response> => Promise.resolve(new Response(null, { status: 404 }));
    const items = source(memoryCache(), missing);
    expect(await items.measure()).toBeNull();
    await expect(
      items.save({ signal: new AbortController().signal, onStored: vi.fn() }),
    ).resolves.toBeUndefined();

    // Some hosts answer every path with the app's page instead of a 404.
    const page = (): Promise<Response> =>
      Promise.resolve(
        new Response('<!doctype html><title>App</title>', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
      );
    expect(await source(memoryCache(), page).measure()).toBeNull();
  });

  it('stops when asked, keeping the files already verified', async () => {
    const cache = memoryCache();
    const controller = new AbortController();
    const { fetchFn } = server();
    const items = source(cache, fetchFn);
    await expect(
      items.save({
        signal: controller.signal,
        onStored: (n) => {
          if (n >= 3000) {
            controller.abort(new Error('paused'));
          }
        },
      }),
    ).rejects.toThrow('paused');
    expect(cache.store.has(`${BASE}a.bin`)).toBe(true);
    expect(cache.store.has(`${BASE}c.bin`)).toBe(false);
  });

  it('refuses to save without a cache', async () => {
    const items = source(null, server().fetchFn);
    expect(await items.measure()).toEqual({ total: 9000, stored: 0 });
    await expect(
      items.save({ signal: new AbortController().signal, onStored: vi.fn() }),
    ).rejects.toThrow(/cannot store/);
  });
});
