import { createHash } from 'node:crypto';
import type { ContentManifest } from '../../src/content/manifest';
import { ContentStore } from '../../src/content/store';
import { CHARS_JSON, WORDS_TSV } from '../engines/fixtures';
import { fakeShapes } from './fakeShapes';
import { SOUND_FILES, SOUNDS_INDEX } from './fakeSounds';

const BASE = 'http://localhost/app/content/';

function fileEntry(
  path: string,
  body: string | Uint8Array,
): { path: string; size: number; sha256: string } {
  const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
  return { path, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
}

/** A Cache Storage kept in memory, keyed by absolute URL. */
export function memoryCaches(): CacheStorage & { stores: Map<string, Map<string, Uint8Array>> } {
  const stores = new Map<string, Map<string, Uint8Array>>();
  const key = (request: RequestInfo | URL): string =>
    new URL(
      typeof request === 'string' ? request : request instanceof URL ? request.href : request.url,
      BASE,
    ).href;
  const open = (name: string): Cache => {
    let store = stores.get(name);
    if (!store) {
      store = new Map();
      stores.set(name, store);
    }
    const cache = store;
    return {
      match: (request: RequestInfo | URL) => {
        const hit = cache.get(key(request));
        return Promise.resolve(hit ? new Response(hit as BlobPart) : undefined);
      },
      put: async (request: RequestInfo | URL, response: Response) => {
        cache.set(key(request), new Uint8Array(await response.arrayBuffer()));
      },
      delete: (request: RequestInfo | URL) => Promise.resolve(cache.delete(key(request))),
      keys: () => Promise.resolve([...cache.keys()].map((url) => new Request(url))),
    } as unknown as Cache;
  };
  return {
    stores,
    open: (name: string) => Promise.resolve(open(name)),
    has: (name: string) => Promise.resolve(stores.has(name)),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
    keys: () => Promise.resolve([...stores.keys()]),
    match: () => Promise.resolve(undefined),
  };
}

/**
 * A content build in memory: the fixture words split between the core and
 * the dictionary pack, the fixture characters, a picture and stroke data;
 * with `shapes`, a small look-alikes index in the core too; with `sounds`, a
 * word sounds pack.
 */
export function fakeContent({
  shapes = false,
  sounds = false,
}: { shapes?: boolean; sounds?: boolean } = {}): {
  store: ContentStore;
  caches: ReturnType<typeof memoryCaches>;
  requests: string[];
  manifest: ContentManifest;
} {
  const lines = WORDS_TSV.split('\n');
  const coreWords = [lines[0], ...lines.slice(1).filter((line) => !line.startsWith('饮茶'))].join(
    '\n',
  );
  const packWords = [lines[0], ...lines.filter((line) => line.startsWith('饮茶'))].join('\n');
  const pictures = JSON.stringify({
    words: { 咖啡: '2615' },
    shapes: { '2615': [['path', { d: 'M0 0L10 10', stroke: 'ink', fill: 'none' }]] },
  });
  const coreStrokes = JSON.stringify({
    好: {
      strokes: ['M 0 0 Z'],
      medians: [
        [
          [0, 0],
          [1, 1],
        ],
      ],
    },
  });
  const emptyBucket = JSON.stringify({});
  const packStrokes = JSON.stringify({
    茶: {
      strokes: ['M 1 1 Z'],
      medians: [
        [
          [1, 1],
          [2, 2],
        ],
      ],
    },
  });
  const shapeFiles = fakeShapes();
  const files: Record<string, string | Uint8Array> = {
    'core/words-0.tsv': coreWords,
    'core/chars.json': JSON.stringify(CHARS_JSON),
    'core/pictures.json': pictures,
    'core/strokes/s0.json': emptyBucket,
    'core/strokes/s1.json': coreStrokes,
    'dictionary/words-0.tsv': packWords,
    'strokes/s0.json': packStrokes,
    'strokes/s1.json': emptyBucket,
    ...(shapes ? { 'core/shapes.json': shapeFiles.json, 'core/shapes.bin': shapeFiles.bin } : {}),
    ...(sounds
      ? {
          'sounds/index.json': JSON.stringify(SOUNDS_INDEX),
          'sounds/clips-0.bin': SOUND_FILES[0] ?? new Uint8Array(),
          'sounds/clips-1.bin': SOUND_FILES[1] ?? new Uint8Array(),
        }
      : {}),
  };
  const entry = (path: string): { path: string; size: number; sha256: string } =>
    fileEntry(path, files[path] ?? '');
  // 好 (U+597D) is odd, bucket 1 of 2; 茶 (U+8336) is even, bucket 0.
  const manifest: ContentManifest = {
    format: 1,
    core: {
      words: [{ ...entry('core/words-0.tsv'), count: 26 }],
      chars: entry('core/chars.json'),
      pictures: entry('core/pictures.json'),
      strokes: {
        buckets: 2,
        files: [entry('core/strokes/s0.json'), entry('core/strokes/s1.json')],
      },
      ...(shapes
        ? { shapes: { index: entry('core/shapes.json'), data: entry('core/shapes.bin') } }
        : {}),
    },
    packs: {
      dictionary: {
        size: entry('dictionary/words-0.tsv').size,
        words: [{ ...entry('dictionary/words-0.tsv'), count: 1 }],
      },
      strokes: {
        size: entry('strokes/s0.json').size + entry('strokes/s1.json').size,
        buckets: 2,
        files: [entry('strokes/s0.json'), entry('strokes/s1.json')],
      },
      ...(sounds
        ? {
            sounds: {
              size: ['sounds/index.json', 'sounds/clips-0.bin', 'sounds/clips-1.bin']
                .map((path) => entry(path).size)
                .reduce((sum, size) => sum + size, 0),
              index: entry('sounds/index.json'),
              files: [entry('sounds/clips-0.bin'), entry('sounds/clips-1.bin')],
              clips: Object.keys(SOUNDS_INDEX.clips).length,
            },
          }
        : {}),
    },
  };
  const requests: string[] = [];
  const fetchFn = (input: RequestInfo | URL): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input.toString(), BASE).href;
    requests.push(url);
    const path = url.replace(BASE, '');
    if (path === 'manifest.json') {
      return Promise.resolve(
        new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/json' } }),
      );
    }
    const body = files[path];
    return Promise.resolve(
      body === undefined
        ? new Response('missing', { status: 404 })
        : new Response(typeof body === 'string' ? body : (body as BlobPart)),
    );
  };
  const caches = memoryCaches();
  const store = new ContentStore({ baseUrl: BASE, fetchFn: fetchFn, caches });
  return { store, caches, requests, manifest };
}
