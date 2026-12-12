import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { WorkerRequest, WorkerResponse } from '../../../src/asr/types';
import type { SpeakDeps } from '../../../src/features/speak/speakDeps';
import type { WorkerLike } from '../../../src/features/translator/workerLike';

/** A pretend microphone: the test decides what it hears. */
export interface FakeMic {
  startCapture: SpeakDeps['startCapture'];
  stop: ReturnType<typeof vi.fn>;
  say: (samples: Float32Array) => void;
}

export function fakeMic(fail?: Error): FakeMic {
  let listener: ((samples: Float32Array) => void) | null = null;
  const stop = vi.fn(() => Promise.resolve());
  return {
    startCapture: (onFrame) => {
      if (fail) {
        return Promise.reject(fail);
      }
      listener = onFrame;
      return Promise.resolve({ inputSampleRate: 48_000, stop });
    },
    stop,
    say: (samples) => {
      act(() => {
        for (let at = 0; at < samples.length; at += 1600) {
          listener?.(samples.subarray(at, at + 1600));
        }
      });
    },
  };
}

export const READY: WorkerResponse = {
  type: 'ready',
  loadMs: 3000,
  downloadMs: 2000,
  initMs: 1000,
  heapBytes: 512 * 1048576,
  modelBytes: 252 * 1048576,
  fromCache: true,
  version: '1.12.20',
};

/**
 * A pretend speech recogniser. It answers each flush with `heard` (one
 * utterance per entry) unless `answer` is off, so a test can answer by hand.
 */
export class FakeRecogniser implements WorkerLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: WorkerRequest[] = [];
  terminated = false;
  heard: string[] = [];
  answer = true;

  postMessage(message: WorkerRequest): void {
    this.sent.push(message);
    if (message.type === 'flush' && this.answer) {
      const heard = [...this.heard];
      setTimeout(() => {
        for (const text of heard) {
          this.emit({
            type: 'utterance',
            text,
            lang: 'zh',
            startSec: 0,
            durationSec: 1,
            decodeMs: 100,
            rtf: 0.1,
          });
        }
        this.emit({ type: 'flushed' });
      }, 0);
    }
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(data: WorkerResponse): void {
    act(() => {
      this.onmessage?.(new MessageEvent('message', { data }));
    });
  }
}

export function speakDeps({
  mic = fakeMic(),
  recogniser = new FakeRecogniser(),
  hasModels = true,
}: { mic?: FakeMic; recogniser?: FakeRecogniser; hasModels?: boolean } = {}): SpeakDeps {
  return {
    startCapture: mic.startCapture,
    createRecogniser: () => recogniser,
    hasSpeechModels: () => Promise.resolve(hasModels),
    speechBaseUrl: '/sherpa/',
  };
}
