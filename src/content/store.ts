import { parseChars, type CharTable } from '../engines/chars/chars';
import { Dictionary } from '../engines/dictionary/dictionary';
import { parseWords } from '../engines/dictionary/parse';
import { ShapeIndex } from '../engines/shapes/lookalikes';
import { parseSoundsIndex, WordSounds } from '../engines/sounds/wordSounds';
import { parseContentManifest, type ContentFile, type ContentManifest } from './manifest';
import { packStatus, readPackFile, type PackEnvironment } from './packs';

/**
 * The learning content, loaded once per visit. Core files come from the
 * service worker's precache (or the network on a first visit); pack files only
 * from the pack cache, never the network, so a page never starts a big
 * download by itself.
 */

export class ContentMissingError extends Error {
  constructor() {
    super('The dictionary is not available in this build (run npm run content).');
  }
}

export interface ContentSource {
  baseUrl: string;
  fetchFn: typeof fetch;
  caches: CacheStorage | undefined;
}

export interface StrokeData {
  strokes: string[];
  medians: number[][][];
  radStrokes?: number[];
}

export interface PictureShape {
  0: string;
  1: Record<string, string>;
  2?: PictureShape[];
}

export interface Pictures {
  words: Record<string, string>;
  shapes: Record<string, PictureShape[]>;
}

export function defaultSource(): ContentSource {
  return {
    baseUrl: `${import.meta.env.BASE_URL}content/`,
    fetchFn: (input, init) => globalThis.fetch(input, init),
    caches: globalThis.caches,
  };
}

/** Pack files of word sounds held in memory at once (about 1.5 MB each). */
const SOUND_FILES_KEPT = 3;

export class ContentStore {
  private manifestPromise: Promise<ContentManifest> | null = null;
  private dictionaryPromise: Promise<Dictionary> | null = null;
  private charsPromise: Promise<CharTable> | null = null;
  private picturesPromise: Promise<Pictures> | null = null;
  private shapesPromise: Promise<ShapeIndex | null> | null = null;
  private soundsPromise: Promise<WordSounds | null> | null = null;
  private readonly strokeBuckets = new Map<string, Promise<Record<string, StrokeData>>>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly source: ContentSource = defaultSource()) {}

  get environment(): PackEnvironment {
    return {
      baseUrl: this.source.baseUrl,
      caches: this.source.caches,
      fetchFn: this.source.fetchFn,
    };
  }

  manifest(): Promise<ContentManifest> {
    this.manifestPromise ??= (async () => {
      const response = await this.source.fetchFn(`${this.source.baseUrl}manifest.json`);
      if (!response.ok || !(response.headers.get('content-type') ?? '').includes('json')) {
        throw new ContentMissingError();
      }
      return parseContentManifest(await response.json());
    })();
    this.manifestPromise.catch(() => {
      this.manifestPromise = null;
    });
    return this.manifestPromise;
  }

  private async coreFile(entry: ContentFile): Promise<Response> {
    const response = await this.source.fetchFn(this.source.baseUrl + entry.path);
    if (!response.ok) {
      throw new Error(`Could not load ${entry.path} (HTTP ${String(response.status)})`);
    }
    return response;
  }

  /** Core words, plus the full dictionary pack when it is stored. */
  dictionary(): Promise<Dictionary> {
    this.dictionaryPromise ??= (async () => {
      const manifest = await this.manifest();
      const parts = await Promise.all(
        manifest.core.words.map(async (entry) =>
          parseWords(await (await this.coreFile(entry)).text()),
        ),
      );
      const dictionary = new Dictionary(parts.flat());
      const status = await packStatus(manifest, 'dictionary', this.environment);
      if (status.ready) {
        for (const entry of manifest.packs.dictionary.words) {
          const response = await readPackFile(entry, this.environment);
          if (response) {
            dictionary.add(parseWords(await response.text()));
          }
        }
      }
      return dictionary;
    })();
    this.dictionaryPromise.catch(() => {
      this.dictionaryPromise = null;
    });
    return this.dictionaryPromise;
  }

  chars(): Promise<CharTable> {
    this.charsPromise ??= (async () => {
      const manifest = await this.manifest();
      return parseChars(await (await this.coreFile(manifest.core.chars)).json());
    })();
    this.charsPromise.catch(() => {
      this.charsPromise = null;
    });
    return this.charsPromise;
  }

  pictures(): Promise<Pictures> {
    this.picturesPromise ??= (async () => {
      const manifest = await this.manifest();
      return (await (await this.coreFile(manifest.core.pictures)).json()) as Pictures;
    })();
    this.picturesPromise.catch(() => {
      this.picturesPromise = null;
    });
    return this.picturesPromise;
  }

  /**
   * Look-alikes and search by drawing: every character when the look-alikes
   * pack is stored, else the common ones; null in builds without them.
   */
  shapes(): Promise<ShapeIndex | null> {
    this.shapesPromise ??= (async () => {
      const manifest = await this.manifest();
      const pack = manifest.packs.lookalikes;
      if (pack && (await packStatus(manifest, 'lookalikes', this.environment)).ready) {
        const [index, data] = pack.files;
        const indexResponse = index && (await readPackFile(index, this.environment));
        const dataResponse = data && (await readPackFile(data, this.environment));
        if (indexResponse && dataResponse) {
          return new ShapeIndex(await indexResponse.json(), await dataResponse.arrayBuffer(), {
            complete: true,
          });
        }
      }
      const core = manifest.core.shapes;
      if (!core) {
        return null;
      }
      const [index, data] = await Promise.all([
        this.coreFile(core.index),
        this.coreFile(core.data),
      ]);
      return new ShapeIndex(await index.json(), await data.arrayBuffer());
    })();
    this.shapesPromise.catch(() => {
      this.shapesPromise = null;
    });
    return this.shapesPromise;
  }

  private bucket(entry: ContentFile, pack: boolean): Promise<Record<string, StrokeData>> {
    const key = entry.path;
    let promise = this.strokeBuckets.get(key);
    if (!promise) {
      promise = (async () => {
        const response = pack
          ? await readPackFile(entry, this.environment)
          : await this.coreFile(entry);
        return response ? ((await response.json()) as Record<string, StrokeData>) : {};
      })();
      promise.catch(() => this.strokeBuckets.delete(key));
      this.strokeBuckets.set(key, promise);
    }
    return promise;
  }

  /** Stroke order for a character: the core set, then the stroke pack if stored. */
  async strokes(char: string): Promise<StrokeData | null> {
    const manifest = await this.manifest();
    const code = char.codePointAt(0) ?? 0;
    const core = manifest.core.strokes;
    const coreEntry = core.files[code % core.buckets];
    if (coreEntry) {
      const found = (await this.bucket(coreEntry, false))[char];
      if (found) {
        return found;
      }
    }
    const pack = manifest.packs.strokes;
    const packEntry = pack.files[code % pack.buckets];
    if (packEntry) {
      return (await this.bucket(packEntry, true))[char] ?? null;
    }
    return null;
  }

  /**
   * The recorded word sounds, once their pack is stored; null before then
   * and in builds without them. The pack's files are read from the pack
   * cache as clips are played, and only the last few are kept in memory.
   */
  wordSounds(): Promise<WordSounds | null> {
    this.soundsPromise ??= (async () => {
      const manifest = await this.manifest();
      const pack = manifest.packs.sounds;
      if (!pack || !(await packStatus(manifest, 'sounds', this.environment)).ready) {
        return null;
      }
      const index = await readPackFile(pack.index, this.environment);
      if (!index) {
        return null;
      }
      const kept = new Map<number, Promise<ArrayBuffer>>();
      const readFile = (file: number): Promise<ArrayBuffer> => {
        let data = kept.get(file);
        if (data) {
          kept.delete(file);
          kept.set(file, data);
        } else {
          const entry = pack.files[file];
          data = (async () => {
            const response = entry ? await readPackFile(entry, this.environment) : null;
            if (!response) {
              throw new Error('The word sounds pack is not stored.');
            }
            return response.arrayBuffer();
          })();
          data.catch(() => kept.delete(file));
          kept.set(file, data);
          if (kept.size > SOUND_FILES_KEPT) {
            const oldest = kept.keys().next().value;
            if (oldest !== undefined) {
              kept.delete(oldest);
            }
          }
        }
        return data;
      };
      return new WordSounds(parseSoundsIndex(await index.json()), readFile);
    })();
    this.soundsPromise.catch(() => {
      this.soundsPromise = null;
    });
    return this.soundsPromise;
  }

  /** After a pack is downloaded or removed: reload what depends on it. */
  packsChanged(): void {
    this.dictionaryPromise = null;
    this.shapesPromise = null;
    this.soundsPromise = null;
    this.strokeBuckets.clear();
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

let shared: ContentStore | null = null;

export function contentStore(): ContentStore {
  shared ??= new ContentStore();
  return shared;
}

/** For tests: use a store reading from fixtures. */
export function setContentStore(store: ContentStore | null): void {
  shared = store;
}
