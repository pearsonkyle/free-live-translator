import { useCallback, useEffect, useRef, useState } from 'react';
import { SAMPLE_RATE } from '../../engines/pitch/track';
import { parseWorkerResponse } from '../../lib/validate';
import type { WorkerLike } from '../translator/workerLike';
import { useSpeakDeps } from './speakDeps';

/**
 * The translator's speech recogniser for shadowing: loaded only on the page
 * that uses it, fixed to Chinese, without translation. It loads by itself if
 * its models were downloaded before; otherwise the page offers to download
 * them (from this site, once). Recordings stay in this browser.
 */

export type RecogniserStatus = 'checking' | 'absent' | 'loading' | 'ready' | 'failed';

export interface Recogniser {
  status: RecogniserStatus;
  /** Loading progress, 0–100. */
  percent: number;
  load: () => void;
  /** What the recogniser understood in a recording; '' when nothing. */
  transcribe: (samples: Float32Array) => Promise<string>;
}

/** Quiet before and after a recording, so the voice detector finds its edges. */
const PAD = Math.round(0.3 * SAMPLE_RATE);

interface Job {
  texts: string[];
  resolve: (text: string) => void;
  reject: (error: Error) => void;
}

export function useRecogniser(): Recogniser {
  const deps = useSpeakDeps();
  const [status, setStatus] = useState<RecogniserStatus>('checking');
  const [percent, setPercent] = useState(0);
  const worker = useRef<WorkerLike | null>(null);
  const ready = useRef(false);
  const job = useRef<Job | null>(null);
  const alive = useRef(true);

  const failJob = (message: string): void => {
    const current = job.current;
    job.current = null;
    current?.reject(new Error(message));
  };

  const load = useCallback(() => {
    if (worker.current) {
      return;
    }
    const created = deps.createRecogniser();
    worker.current = created;
    ready.current = false;
    setStatus('loading');
    setPercent(0);
    const giveUp = (): void => {
      created.terminate();
      if (worker.current === created) {
        worker.current = null;
        ready.current = false;
      }
      failJob('The recogniser stopped.');
      if (alive.current) {
        setStatus('failed');
      }
    };
    created.onmessage = (event) => {
      const message = parseWorkerResponse(event.data);
      if (!message || worker.current !== created) {
        return;
      }
      switch (message.type) {
        case 'progress':
          setPercent(
            message.stage === 'init'
              ? 95
              : Math.round((90 * message.loaded) / Math.max(1, message.total)),
          );
          break;
        case 'ready':
          ready.current = true;
          setPercent(100);
          setStatus('ready');
          break;
        case 'utterance':
          job.current?.texts.push(message.text);
          break;
        case 'flushed': {
          const current = job.current;
          job.current = null;
          current?.resolve(current.texts.join(''));
          break;
        }
        case 'error':
          // Before it is ready, an error means it could not load.
          if (!ready.current) {
            giveUp();
          } else {
            failJob(message.message);
          }
          break;
        case 'partial':
        case 'speech':
          break;
      }
    };
    created.onerror = () => {
      giveUp();
    };
    created.postMessage({ type: 'previews', enabled: false });
    created.postMessage({ type: 'init', baseUrl: deps.speechBaseUrl, chineseOnly: true });
  }, [deps]);

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    deps.hasSpeechModels().then(
      (has) => {
        if (cancelled) {
          return;
        }
        if (has) {
          load();
        } else {
          setStatus('absent');
        }
      },
      () => {
        if (!cancelled) {
          setStatus('absent');
        }
      },
    );
    return () => {
      cancelled = true;
      alive.current = false;
      failJob('The page closed.');
      worker.current?.terminate();
      worker.current = null;
      ready.current = false;
    };
  }, [deps, load]);

  const transcribe = useCallback(
    (samples: Float32Array) =>
      new Promise<string>((resolve, reject) => {
        const current = worker.current;
        if (!current || !ready.current) {
          reject(new Error('The recogniser is not ready.'));
          return;
        }
        failJob('Replaced by a new recording.');
        job.current = { texts: [], resolve, reject };
        const padded = new Float32Array(samples.length + 2 * PAD);
        padded.set(samples, PAD);
        current.postMessage({ type: 'reset' });
        current.postMessage({ type: 'audio', samples: padded }, [padded.buffer]);
        current.postMessage({ type: 'flush' });
      }),
    [],
  );

  return { status, percent, load, transcribe };
}
