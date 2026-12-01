// @vitest-environment node
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createManifestFetch } from '../../src/mt/modelFetch';
import type { MtManifest } from '../../src/models/mtManifest';

const enc = new TextEncoder();
const hash = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const a = enc.encode('hello ');
const b = enc.encode('world');
const whole = enc.encode('hello world');
const cfg = enc.encode('{"x":1}');

const manifest: MtManifest = {
  model: 'Xenova/opus-mt-zh-en',
  reverseModel: 'Xenova/opus-mt-en-zh',
  revision: 'r',
  ort: '1',
  files: [
    {
      path: 'models/m/config.json',
      size: cfg.length,
      sha256: hash(cfg),
      parts: [{ path: 'models/m/config.json', size: cfg.length, sha256: hash(cfg) }],
    },
    {
      path: 'models/m/onnx/enc.onnx',
      size: whole.length,
      sha256: hash(whole),
      parts: [
        { path: 'models/m/onnx/enc.onnx.part000', size: a.length, sha256: hash(a) },
        { path: 'models/m/onnx/enc.onnx.part001', size: b.length, sha256: hash(b) },
      ],
    },
  ],
};

const bodies = new Map<string, Uint8Array>([
  ['/app/mt/models/m/config.json', cfg],
  ['/app/mt/models/m/onnx/enc.onnx.part000', a],
  ['/app/mt/models/m/onnx/enc.onnx.part001', b],
]);

function setup(): {
  fetchFn: ReturnType<typeof vi.fn>;
  modelFetch: ReturnType<typeof createManifestFetch>;
} {
  const fetchFn = vi.fn((url: string) => {
    const body = bodies.get(url);
    return Promise.resolve(
      body ? new Response(new Uint8Array(body)) : new Response(null, { status: 404 }),
    );
  });
  const modelFetch = createManifestFetch(manifest, {
    baseUrl: '/app/mt/',
    origin: 'https://example.test',
    cache: null,
    fetchFn,
  });
  return { fetchFn, modelFetch };
}

describe('createManifestFetch', () => {
  it('serves a single-part file', async () => {
    const { modelFetch } = setup();
    const res = await modelFetch('/app/mt/models/m/config.json');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ x: 1 });
    expect(res.headers.get('content-length')).toBe(String(cfg.length));
  });

  it('joins a multi-part file, for absolute URLs too', async () => {
    const { modelFetch, fetchFn } = setup();
    const res = await modelFetch('https://example.test/app/mt/models/m/onnx/enc.onnx');
    expect(await res.text()).toBe('hello world');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('accepts URL and Request inputs', async () => {
    const { modelFetch } = setup();
    expect(
      (await modelFetch(new URL('https://example.test/app/mt/models/m/config.json'))).status,
    ).toBe(200);
    expect(
      (await modelFetch(new Request('https://example.test/app/mt/models/m/config.json'))).status,
    ).toBe(200);
  });

  it('answers a one-byte range probe with the size and no download', async () => {
    const { modelFetch, fetchFn } = setup();
    const res = await modelFetch('/app/mt/models/m/onnx/enc.onnx', {
      headers: { Range: 'bytes=0-0' },
    });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe(`bytes 0-0/${String(whole.length)}`);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('returns 404 for files not in the manifest without touching the network', async () => {
    const { modelFetch, fetchFn } = setup();
    expect((await modelFetch('/app/mt/models/m/missing.json')).status).toBe(404);
    expect((await modelFetch('/elsewhere/config.json')).status).toBe(404);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('never fetches other origins', async () => {
    const { modelFetch, fetchFn } = setup();
    const res = await modelFetch('https://huggingface.co/app/mt/models/m/config.json');
    expect(res.status).toBe(404);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('rejects corrupted parts and reports the real cause', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response(enc.encode('{"x":2}'))));
    const onError = vi.fn<(error: Error) => void>();
    const modelFetch = createManifestFetch(manifest, {
      baseUrl: '/app/mt/',
      origin: 'https://example.test',
      cache: null,
      fetchFn,
      sleep: () => Promise.resolve(),
      onError,
    });
    await expect(modelFetch('/app/mt/models/m/config.json')).rejects.toThrow(/hash/i);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0].message).toMatch(/config\.json.*3 attempts.*hash/i);
  });
});
