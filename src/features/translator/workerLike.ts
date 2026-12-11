import type { WorkerRequest } from '../../asr/types';

/** The parts of a Worker the page uses (injectable for tests). */
export interface WorkerLike<TRequest = WorkerRequest> {
  postMessage: (message: TRequest, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}
