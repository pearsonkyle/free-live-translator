import type { WorkerLike } from './workerLike';

/** Wraps a real Worker in the small interface the screens are tested against. */
export function adapt<TRequest>(worker: Worker): WorkerLike<TRequest> {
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
