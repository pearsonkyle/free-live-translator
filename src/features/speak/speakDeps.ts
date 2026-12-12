import { createContext, use } from 'react';
import { hasSpeechCache } from '../../asr/cache';
import { startCapture, type CaptureHandle } from '../../audio/capture';
import { adapt } from '../translator/adaptWorker';
import type { WorkerLike } from '../translator/workerLike';

/**
 * What the speaking pages need from the device, so tests can give them a
 * pretend microphone and recogniser.
 */
export interface SpeakDeps {
  /** Starts the microphone; 16 kHz mono frames go to `onFrame`. */
  startCapture: (onFrame: (samples: Float32Array) => void) => Promise<CaptureHandle>;
  /** The translator's speech recogniser, in a worker of its own. */
  createRecogniser: () => WorkerLike;
  /** True once the recogniser's models have been downloaded on this browser. */
  hasSpeechModels: () => Promise<boolean>;
  speechBaseUrl: string;
}

export const SpeakDepsContext = createContext<SpeakDeps>({
  startCapture: (onFrame) => startCapture(onFrame),
  createRecogniser: () =>
    adapt(
      new Worker(new URL('../../asr/asr.worker.ts', import.meta.url), {
        type: 'module',
        name: 'asr',
      }),
    ),
  hasSpeechModels: () => hasSpeechCache(globalThis.caches),
  speechBaseUrl: `${import.meta.env.BASE_URL}sherpa/`,
});

export function useSpeakDeps(): SpeakDeps {
  return use(SpeakDepsContext);
}
