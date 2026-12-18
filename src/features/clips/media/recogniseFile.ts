import type { WorkerResponse } from '../../../asr/types';
import { parseWorkerResponse } from '../../../lib/validate';
import type { WorkerLike } from '../../translator/workerLike';

/** One utterance and where it is in the recording, in seconds. */
export interface Heard {
  text: string;
  start: number;
  end: number;
}

const RATE = 16_000;
/** The most audio in one message (the worker takes up to 60 s). */
const CHUNK = 30 * RATE;
/** Quiet after the end, so the voice detector closes the last utterance. */
const TAIL = Math.round(0.3 * RATE);

/**
 * Transcribes a whole recording with the translator's speech recogniser, in
 * a worker of its own that is shut down afterwards, fixed to Chinese.
 */
export async function recogniseFile(
  worker: WorkerLike,
  baseUrl: string,
  samples: Float32Array,
  {
    onLoading,
    onHeard,
  }: {
    /** Loading progress of the models, 0–100. */
    onLoading?: (percent: number) => void;
    onHeard?: (heard: Heard) => void;
  } = {},
): Promise<Heard[]> {
  const heard: Heard[] = [];
  try {
    return await new Promise<Heard[]>((resolve, reject) => {
      let ready = false;
      worker.onerror = () => {
        reject(new Error('The recogniser stopped.'));
      };
      worker.onmessage = (event) => {
        const message: WorkerResponse | null = parseWorkerResponse(event.data);
        if (!message) {
          return;
        }
        switch (message.type) {
          case 'progress':
            onLoading?.(
              message.stage === 'init'
                ? 95
                : Math.round((90 * message.loaded) / Math.max(1, message.total)),
            );
            break;
          case 'ready': {
            ready = true;
            onLoading?.(100);
            const padded = new Float32Array(samples.length + TAIL);
            padded.set(samples);
            worker.postMessage({ type: 'reset' });
            for (let at = 0; at < padded.length; at += CHUNK) {
              const part = padded.slice(at, at + CHUNK);
              worker.postMessage({ type: 'audio', samples: part }, [part.buffer]);
            }
            worker.postMessage({ type: 'flush' });
            break;
          }
          case 'utterance': {
            const one = {
              text: message.text,
              start: message.startSec,
              end: message.startSec + message.durationSec,
            };
            heard.push(one);
            onHeard?.(one);
            break;
          }
          case 'flushed':
            resolve(heard);
            break;
          case 'error':
            if (!ready) {
              reject(new Error(message.message));
            }
            break;
          case 'partial':
          case 'speech':
            break;
        }
      };
      worker.postMessage({ type: 'previews', enabled: false });
      worker.postMessage({ type: 'init', baseUrl, chineseOnly: false });
    });
  } finally {
    worker.terminate();
  }
}
