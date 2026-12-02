import { describe, expect, it, vi } from 'vitest';
import { parseTtsManifest } from '../../src/tts/manifest';
import { deleteVoice, loadTtsManifest, storedVoices } from '../../src/tts/store';
import { manifestJson } from './fixture';

function memoryCache(): Cache & { keys_: Map<string, Response> } {
  const keys_ = new Map<string, Response>();
  return {
    keys_,
    match: (url: string) => Promise.resolve(keys_.get(url)?.clone()),
    put: (url: string, response: Response) => {
      keys_.set(url, response);
      return Promise.resolve();
    },
    delete: (url: string) => Promise.resolve(keys_.delete(url)),
  } as unknown as Cache & { keys_: Map<string, Response> };
}

describe('voice store', () => {
  const manifest = parseTtsManifest(manifestJson());

  it('lists a voice as stored only when every part is cached', async () => {
    const cache = memoryCache();
    expect(await storedVoices(manifest, '/tts/', cache)).toEqual(new Set());
    await cache.put('/tts/voices/en-ryan/part-000.bin', new Response('x'));
    expect(await storedVoices(manifest, '/tts/', cache)).toEqual(new Set(['en-ryan']));
    expect(await storedVoices(manifest, '/tts/', null)).toEqual(new Set());
  });

  it('deletes a voice, including a half-finished download, but not the runtime', async () => {
    const cache = memoryCache();
    await cache.put('/tts/voices/en-ryan/part-000.bin', new Response('x'));
    await cache.put('/tts/voices/zh-huayan/part-000.bin?partial', new Response('x'));
    await cache.put('/tts/runtime/sherpa-onnx-wasm-main-tts.wasm', new Response('x'));
    await deleteVoice(manifest, '/tts/', 'en-ryan', cache, '?partial');
    await deleteVoice(manifest, '/tts/', 'zh-huayan', cache, '?partial');
    expect([...cache.keys_.keys()]).toEqual(['/tts/runtime/sherpa-onnx-wasm-main-tts.wasm']);
  });

  it('loads the manifest from the network, and from the cache when offline', async () => {
    const cache = memoryCache();
    const online = vi.fn(() => Promise.resolve(Response.json(manifestJson())));
    expect((await loadTtsManifest('/tts/', cache, online)).voices).toHaveLength(4);
    expect(online).toHaveBeenCalledWith('/tts/manifest.json', { cache: 'no-cache' });
    const offline = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    expect((await loadTtsManifest('/tts/', cache, offline)).voices).toHaveLength(4);
    await expect(loadTtsManifest('/tts/', memoryCache(), offline)).rejects.toThrow(/fetch/);
  });
});
