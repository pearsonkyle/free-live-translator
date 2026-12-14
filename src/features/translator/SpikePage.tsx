import type { JSX } from 'react';
import { hasSpeechCache } from '../../asr/cache';
import { startCapture } from '../../audio/capture';
import type { Locale } from '../../i18n/locale';
import { adapt } from './adaptWorker';
import { createSpeechDeps } from './speechDeps';
import { Spike, type SpikeDeps } from './Spike';

const deps: SpikeDeps = {
  createWorker: () =>
    adapt(
      new Worker(new URL('../../asr/asr.worker.ts', import.meta.url), {
        type: 'module',
        name: 'asr',
      }),
    ),
  createMtWorker: () =>
    adapt(
      new Worker(new URL('../../mt/mt.worker.ts', import.meta.url), { type: 'module', name: 'mt' }),
    ),
  startCapture,
  baseUrl: `${import.meta.env.BASE_URL}sherpa/`,
  mtBaseUrl: `${import.meta.env.BASE_URL}mt/`,
  hasCachedModels: () => hasSpeechCache(globalThis.caches),
  speech: createSpeechDeps(),
  // Its own chunk: the translator opens without the learning content code.
  dictionary: () =>
    import('../../content/store').then(({ contentStore }) => contentStore().dictionary()),
};

/** The translator wired to the real workers and microphone. */
export default function SpikePage({
  onLocaleChange,
}: {
  onLocaleChange?: ((locale: Locale) => void) | undefined;
}): JSX.Element {
  return <Spike deps={deps} onLocaleChange={onLocaleChange} />;
}
