import { createContext, use } from 'react';
import { startCapture, type CaptureHandle } from '../../../audio/capture';
import { hasTranslationCache } from '../../../mt/cache';
import type { MtRequest } from '../../../mt/types';
import { adapt } from '../../translator/adaptWorker';
import type { WorkerLike } from '../../translator/workerLike';
import { decodeAudio, probeDuration } from './decode';
import { opfsStore, type FileStore } from './fileStore';

/**
 * What opening the learner's own files needs from the device, so tests can
 * give it pretend decoding, translation and storage. The speech recogniser
 * comes from the speaking pages (SpeakDeps).
 */
export interface MediaDeps {
  probeDuration: (file: Blob) => Promise<number | null>;
  decodeAudio: (file: Blob) => Promise<Float32Array>;
  createTranslator: () => WorkerLike<MtRequest>;
  hasTranslationModels: () => Promise<boolean>;
  translationBaseUrl: string;
  files: FileStore;
  /** True on phones and other small devices, which get a shorter limit. */
  isSmallDevice: () => boolean;
  /** True where this tab's own sound can be captured (desktop Chromium). */
  canCaptureTab: () => boolean;
  /** Captures this tab's sound as 16 kHz frames, after the browser asks the learner. */
  captureTab: (onFrame: (samples: Float32Array) => void) => Promise<CaptureHandle>;
}

/** The sound of this tab only; the picture the browser insists on sharing is stopped at once. */
async function tabStream(): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: true,
    preferCurrentTab: true,
  } as DisplayMediaStreamOptions);
  for (const track of stream.getVideoTracks()) {
    track.stop();
    stream.removeTrack(track);
  }
  if (stream.getAudioTracks().length === 0) {
    throw new Error('No sound was shared.');
  }
  return stream;
}

export const MediaDepsContext = createContext<MediaDeps>({
  probeDuration,
  decodeAudio,
  createTranslator: () =>
    adapt(
      new Worker(new URL('../../../mt/mt.worker.ts', import.meta.url), {
        type: 'module',
        name: 'mt',
      }),
    ),
  hasTranslationModels: () => hasTranslationCache(globalThis.caches),
  translationBaseUrl: `${import.meta.env.BASE_URL}mt/`,
  files: opfsStore,
  isSmallDevice: () =>
    (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
    ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4,
  canCaptureTab: () =>
    'mediaDevices' in navigator &&
    typeof navigator.mediaDevices.getDisplayMedia === 'function' &&
    !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches),
  captureTab: (onFrame) => startCapture(onFrame, { getStream: tabStream }),
});

export function useMediaDeps(): MediaDeps {
  return use(MediaDepsContext);
}
