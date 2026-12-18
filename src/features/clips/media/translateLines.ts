import { parseMtResponse } from '../../../lib/validate';
import { prepareForTranslation } from '../../../mt/normalize';
import { MAX_SOURCE_LENGTH, type MtRequest, type MtResponse } from '../../../mt/types';
import type { WorkerLike } from '../../translator/workerLike';

/**
 * Translates the lines of a transcript with the translator's own model, one
 * line at a time (the worker drops lines that queue up, as live speech
 * would). A line that fails is left without a translation.
 */
export async function translateLines(
  worker: WorkerLike<MtRequest>,
  baseUrl: string,
  texts: readonly string[],
  {
    target = 'mandarin',
    onLoading,
    onDone,
  }: {
    target?: 'mandarin' | 'cantonese';
    /** Download progress of the model, 0–100. */
    onLoading?: (percent: number) => void;
    /** Lines translated so far. */
    onDone?: (done: number) => void;
  } = {},
): Promise<string[]> {
  const inbox: MtResponse[] = [];
  let waiting: ((message: MtResponse) => void) | null = null;
  const next = (): Promise<MtResponse> => {
    const queued = inbox.shift();
    return queued
      ? Promise.resolve(queued)
      : new Promise((resolve) => {
          waiting = resolve;
        });
  };
  worker.onmessage = (event) => {
    const message = parseMtResponse(event.data);
    if (!message) {
      return;
    }
    if (waiting) {
      const resolve = waiting;
      waiting = null;
      resolve(message);
    } else {
      inbox.push(message);
    }
  };
  let stopped: ((error: Error) => void) | null = null;
  const failed = new Promise<never>((_resolve, reject) => {
    stopped = reject;
  });
  worker.onerror = () => {
    stopped?.(new Error('The translator stopped.'));
  };

  const loaded = next();
  worker.postMessage({ type: 'init', baseUrl });
  for (let message = await Promise.race([loaded, failed]); ;) {
    if (message.type === 'ready') {
      break;
    }
    if (message.type === 'error') {
      throw new Error(message.message);
    }
    if (message.type === 'progress' && message.total > 0) {
      onLoading?.(Math.round((100 * message.loaded) / message.total));
    }
    message = await Promise.race([next(), failed]);
  }

  const out: string[] = [];
  for (const [id, text] of texts.entries()) {
    if (!text || text.length > MAX_SOURCE_LENGTH) {
      out.push('');
      onDone?.(id + 1);
      continue;
    }
    const answer = next();
    worker.postMessage({
      type: 'translate',
      id,

      ...(/\p{Script=Han}/u.test(text)
        ? { text: prepareForTranslation(text, null), direction: 'zh-en' as const }
        : { text, direction: 'en-zh' as const, target }),
    });
    let message = await Promise.race([answer, failed]);
    while (!('id' in message) || message.id !== id) {
      if (message.type === 'error' && message.id === undefined) throw new Error(message.message);
      message = await Promise.race([next(), failed]);
    }
    out.push(message.type === 'translation' ? message.text : '');
    onDone?.(id + 1);
  }
  return out;
}
