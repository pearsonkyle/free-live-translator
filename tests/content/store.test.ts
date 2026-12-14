// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { availablePacks } from '../../src/content/manifest';
import { downloadPack, packStatus, removePack } from '../../src/content/packs';
import { ContentMissingError, ContentStore } from '../../src/content/store';
import { fakeContent } from './fakeContent';

describe('content store', () => {
  it('loads the core dictionary, characters and pictures', async () => {
    const { store } = fakeContent();
    const dictionary = await store.dictionary();
    expect(dictionary.first('工作')?.pinyin).toBe('gong1 zuo4');
    expect(dictionary.has('饮茶')).toBe(false);
    expect((await store.chars()).get('好')?.definition).toBe('good, excellent');
    expect((await store.pictures()).words['咖啡']).toBe('2615');
  });

  it('reads stroke order from the core, and from the pack only once it is stored', async () => {
    const { store, requests } = fakeContent();
    expect((await store.strokes('好'))?.strokes).toEqual(['M 0 0 Z']);
    expect(await store.strokes('茶')).toBeNull();
    // A missing pack is never fetched from the network by a lookup.
    expect(requests.some((url) => url.includes('/content/strokes/'))).toBe(false);
  });

  it('downloads a pack, verifies it and then uses it', async () => {
    const { store, caches, manifest } = fakeContent();
    const environment = store.environment;
    expect((await packStatus(manifest, 'dictionary', environment)).ready).toBe(false);

    let progress = 0;
    await downloadPack(manifest, 'dictionary', {
      ...environment,
      onProgress: (delta) => {
        progress += delta;
      },
    });
    const status = await packStatus(manifest, 'dictionary', environment);
    expect(status).toEqual({
      id: 'dictionary',
      stored: manifest.packs.dictionary.size,
      size: manifest.packs.dictionary.size,
      ready: true,
    });
    expect(progress).toBe(manifest.packs.dictionary.size);

    await store.dictionary();
    store.packsChanged();
    expect((await store.dictionary()).first('飲茶')?.pinyin).toBe('yin3 cha2');

    await downloadPack(manifest, 'strokes', environment);
    store.packsChanged();
    expect((await store.strokes('茶'))?.strokes).toEqual(['M 1 1 Z']);

    await removePack(manifest, 'dictionary', environment);
    expect((await packStatus(manifest, 'dictionary', environment)).ready).toBe(false);
    expect((await packStatus(manifest, 'strokes', environment)).ready).toBe(true);
    expect(caches.stores.get('content-packs-v1')?.size).toBe(2);
  });

  it('plays word sounds only from a stored pack, reading clips from its files', async () => {
    const { store, manifest, requests } = fakeContent({ sounds: true });
    expect(availablePacks(manifest)[0]).toBe('sounds');
    expect(await store.wordSounds()).toBeNull();
    expect(requests.some((url) => url.includes('/content/sounds/'))).toBe(false);

    await downloadPack(manifest, 'sounds', store.environment);
    store.packsChanged();
    const sounds = await store.wordSounds();
    if (!sounds) {
      throw new Error('expected the word sounds');
    }
    expect(sounds.sampleRate).toBe(22050);
    const read = async (text: string, reading?: string): Promise<number[]> => {
      const clip = sounds.find(text, reading);
      return clip ? [...new Uint8Array(await sounds.bytes(clip))] : [];
    };
    expect(sounds.find('你好')).toMatchObject({ key: '你好|ni3 hao3', ms: 600 });
    expect(await read('你好')).toEqual([1, 2, 3, 4]);
    expect(await read('行', 'hang2')).toEqual([6, 5]);

    await removePack(manifest, 'sounds', store.environment);
    store.packsChanged();
    expect(await store.wordSounds()).toBeNull();
  });

  it('has no word sounds in builds without them', async () => {
    const { store, manifest } = fakeContent();
    expect(availablePacks(manifest)).not.toContain('sounds');
    expect(await store.wordSounds()).toBeNull();
  });

  it('refuses a pack file whose bytes do not match the manifest', async () => {
    const { store, manifest } = fakeContent();
    const tampered = {
      ...manifest,
      packs: {
        ...manifest.packs,
        dictionary: {
          ...manifest.packs.dictionary,
          words: manifest.packs.dictionary.words.map((file) => ({
            ...file,
            sha256: '0'.repeat(64),
          })),
        },
      },
    };
    await expect(downloadPack(tampered, 'dictionary', store.environment)).rejects.toThrow();
    expect((await packStatus(tampered, 'dictionary', store.environment)).ready).toBe(false);
  });

  it('says so when the build has no content', async () => {
    const store = new ContentStore({
      baseUrl: 'http://localhost/app/content/',
      fetchFn: () =>
        Promise.resolve(
          new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
        ),
      caches: undefined,
    });
    await expect(store.dictionary()).rejects.toBeInstanceOf(ContentMissingError);
  });
});
