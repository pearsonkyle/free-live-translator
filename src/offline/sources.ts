import { SPEECH_CACHE_NAME } from '../asr/cache';
import { availablePacks } from '../content/manifest';
import { downloadPack, packStatus } from '../content/packs';
import { ContentMissingError, contentStore } from '../content/store';
import { MANIFEST_NAME, parseManifest } from '../models/manifest';
import { parseMtManifest } from '../models/mtManifest';
import { MT_CACHE_NAME } from '../mt/cache';
import { parseTtsManifest, TTS_MANIFEST_NAME } from '../tts/manifest';
import { TTS_CACHE_NAME } from '../tts/store';
import { manifestSource, type SourceCache, type SyncSource } from './prefetch';
import type { SyncItemId } from './plan';

/** The same directories the workers load from. */
const BASE = import.meta.env.BASE_URL;
export const SPEECH_BASE = `${BASE}sherpa/`;
export const TRANSLATION_BASE = `${BASE}mt/`;
export const VOICE_BASE = `${BASE}tts/`;

/** The voices the course speaks with, by item. */
const VOICE_IDS = {
  'voice-en': 'en-lessac',
  'voice-zh': 'zh-huayan',
  'voice-yue': 'yue-xiaomai',
} as const;

function opener(name: string): () => Promise<SourceCache | null> {
  return async () => {
    try {
      const cache = await globalThis.caches.open(name);
      return {
        match: (url) => cache.match(url),
        put: (url, response) => cache.put(url, response),
        delete: (url) => cache.delete(url),
      };
    } catch {
      return null; // private browsing, or no Cache API
    }
  };
}

function voiceSource(id: keyof typeof VOICE_IDS): SyncSource {
  return manifestSource({
    baseUrl: VOICE_BASE,
    manifestName: TTS_MANIFEST_NAME,
    openCache: opener(TTS_CACHE_NAME),
    parse: parseTtsManifest,
    files: (manifest) => {
      const voice = manifest.voices.find((one) => one.id === VOICE_IDS[id]);
      if (!voice) {
        return [];
      }
      const { glue, api, wasm } = manifest.runtime;
      const cast =
        id === 'voice-zh'
          ? manifest.voices.find((one) => one.id === 'zh-cast')
          : id === 'voice-en'
            ? manifest.voices.find((one) => one.id === 'en-ryan')
            : undefined;
      return [glue, api, wasm, ...voice.bundle.parts, ...(cast?.bundle.parts ?? [])];
    },
  });
}

/** Word sounds, and the dictionary, stroke order and look-alikes for every character. */
const packsSource: SyncSource = {
  measure: async () => {
    const store = contentStore();
    try {
      const manifest = await store.manifest();
      const statuses = await Promise.all(
        availablePacks(manifest).map((id) => packStatus(manifest, id, store.environment)),
      );
      return {
        total: statuses.reduce((sum, status) => sum + status.size, 0),
        stored: statuses.reduce((sum, status) => sum + status.stored, 0),
      };
    } catch (error) {
      if (error instanceof ContentMissingError) {
        return null;
      }
      throw error;
    }
  },
  save: async ({ signal, onStored }) => {
    const store = contentStore();
    const manifest = await store.manifest();
    let base = 0;
    for (const id of availablePacks(manifest)) {
      const status = await packStatus(manifest, id, store.environment);
      if (!status.ready) {
        let done = status.stored;
        onStored(base + done);
        await downloadPack(manifest, id, {
          ...store.environment,
          signal,
          onProgress: (delta) => {
            done = Math.max(0, Math.min(status.size, done + delta));
            onStored(base + done);
          },
        });
      }
      base += status.size;
      onStored(base);
    }
    store.packsChanged();
  },
};

export const SYNC_SOURCES: Record<SyncItemId, SyncSource> = {
  packs: packsSource,
  speech: manifestSource({
    baseUrl: SPEECH_BASE,
    manifestName: MANIFEST_NAME,
    openCache: opener(SPEECH_CACHE_NAME),
    parse: parseManifest,
    files: ({ files, data }) => [files.glue, files.asr, files.vad, files.wasm, ...data.parts],
  }),
  'voice-zh': voiceSource('voice-zh'),
  translation: manifestSource({
    baseUrl: TRANSLATION_BASE,
    manifestName: MANIFEST_NAME,
    openCache: opener(MT_CACHE_NAME),
    parse: parseMtManifest,
    files: (manifest) => manifest.files.flatMap((file) => file.parts),
  }),
  'voice-en': voiceSource('voice-en'),
  'voice-yue': voiceSource('voice-yue'),
};
