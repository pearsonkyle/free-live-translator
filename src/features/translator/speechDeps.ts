import { createPlayer } from '../../tts/player';
import type { TtsRequest } from '../../tts/types';
import { adapt } from './adaptWorker';
import type { SpeechDeps } from './useSpeechOutput';

let shared: SpeechDeps | null = null;

/**
 * The read-aloud voices, wired to the real worker and audio output. One set
 * for the whole app, so the translator and the learning pages share a player.
 */
export function createSpeechDeps(): SpeechDeps {
  shared ??= {
    baseUrl: `${import.meta.env.BASE_URL}tts/`,
    createWorker: () =>
      adapt<TtsRequest>(
        new Worker(new URL('../../tts/tts.worker.ts', import.meta.url), {
          type: 'module',
          name: 'tts',
        }),
      ),
    player: createPlayer(),
    caches: globalThis.caches,
  };
  return shared;
}
