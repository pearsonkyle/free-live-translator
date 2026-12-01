import type { JSX } from 'react';
import { startCapture } from '../audio/capture';
import { Spike, type SpikeDeps, type WorkerLike } from './Spike';

function adapt<TRequest>(worker: Worker): WorkerLike<TRequest> {
  const adapter: WorkerLike<TRequest> = {
    postMessage: (message, transfer) => {
      worker.postMessage(message, transfer ?? []);
    },
    terminate: () => {
      worker.terminate();
    },
    onmessage: null,
    onerror: null,
  };
  worker.onmessage = (event: MessageEvent<unknown>): void => {
    adapter.onmessage?.(event);
  };
  worker.onerror = (event): void => {
    adapter.onerror?.(event);
  };
  return adapter;
}

const deps: SpikeDeps = {
  createWorker: () =>
    adapt(
      new Worker(new URL('../asr/asr.worker.ts', import.meta.url), { type: 'module', name: 'asr' }),
    ),
  createMtWorker: () =>
    adapt(
      new Worker(new URL('../mt/mt.worker.ts', import.meta.url), { type: 'module', name: 'mt' }),
    ),
  startCapture,
  baseUrl: `${import.meta.env.BASE_URL}sherpa/`,
  mtBaseUrl: `${import.meta.env.BASE_URL}mt/`,
};

/** The live test wired to the real worker and microphone. */
export default function SpikePage(): JSX.Element {
  return <Spike deps={deps} />;
}
