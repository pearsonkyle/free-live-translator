import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaptureHandle } from '../../../audio/capture';
import { parseWorkerResponse } from '../../../lib/validate';
import { useSpeakDeps } from '../../speak/speakDeps';
import type { WorkerLike } from '../../translator/workerLike';
import type { MediaLine } from '../media/importMedia';
import { useMediaDeps } from '../media/mediaDeps';

export type ListenSource = 'mic' | 'tab';

export type ListenStatus = 'idle' | 'needsModels' | 'loading' | 'listening' | 'failed';

export interface ListenAlong {
  status: ListenStatus;
  percent: number;
  lines: readonly MediaLine[];
  start: (source: ListenSource) => void;
  /** Agrees to download the recogniser, then starts. */
  download: () => void;
  stop: () => void;
}

const SPOKEN = /[\p{Script=Han}a-z]/iu;

/**
 * Subtitles made while an online video plays: its sound, from the microphone
 * or (on a computer) this tab, goes to the speech recogniser on this device.
 * Each line is timed from where the video was when listening started.
 */
export function useListenAlong(videoTime: () => number): ListenAlong {
  const speak = useSpeakDeps();
  const media = useMediaDeps();
  const [status, setStatus] = useState<ListenStatus>('idle');
  const [percent, setPercent] = useState(0);
  const [lines, setLines] = useState<readonly MediaLine[]>([]);
  const worker = useRef<WorkerLike | null>(null);
  const capture = useRef<CaptureHandle | null>(null);
  const remaining = useRef(300 * 16000);
  const pending = useRef<ListenSource>('mic');
  const timeRef = useRef(videoTime);

  useEffect(() => {
    timeRef.current = videoTime;
  }, [videoTime]);

  const shutDown = useCallback((flush: boolean) => {
    const handle = capture.current;
    capture.current = null;
    void handle?.stop();
    const current = worker.current;
    if (!current) {
      return;
    }
    if (flush) {
      // The last utterance arrives before "flushed"; then the worker goes.
      current.postMessage({ type: 'flush' });
      worker.current = null;
      const previous = current.onmessage;
      current.onmessage = (event) => {
        previous?.(event);
        if (parseWorkerResponse(event.data)?.type === 'flushed') {
          current.terminate();
        }
      };
    } else {
      worker.current = null;
      current.terminate();
    }
  }, []);

  useEffect(
    () => () => {
      shutDown(false);
    },
    [shutDown],
  );

  const begin = useCallback(
    (source: ListenSource) => {
      shutDown(false);
      if (remaining.current === 0) {
        remaining.current = 300 * 16000;
        setLines([]);
      }
      const created = speak.createRecogniser();
      worker.current = created;
      setStatus('loading');
      setPercent(0);
      let anchor = 0;
      const fail = (): void => {
        if (worker.current === created) {
          shutDown(false);
          setStatus('failed');
        }
      };
      created.onerror = fail;
      created.onmessage = (event) => {
        const message = parseWorkerResponse(event.data);
        if (!message) {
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
          case 'ready': {
            const onFrame = (samples: Float32Array): void => {
              if (worker.current !== created) return;
              const frame =
                samples.length > remaining.current ? samples.slice(0, remaining.current) : samples;
              remaining.current -= frame.length;
              created.postMessage({ type: 'audio', samples: frame }, [frame.buffer]);
              if (remaining.current === 0) {
                shutDown(true);
                setStatus('idle');
              }
            };
            const started =
              source === 'tab' ? media.captureTab(onFrame) : speak.startCapture(onFrame);
            started.then((handle) => {
              if (worker.current !== created) {
                void handle.stop();
                return;
              }
              capture.current = handle;
              anchor = timeRef.current();
              setStatus('listening');
            }, fail);
            break;
          }
          case 'utterance': {
            const text = message.text.trim();
            if (SPOKEN.test(text)) {
              const start = anchor + message.startSec;
              setLines((before) =>
                [
                  ...before,
                  { start, end: start + message.durationSec, text, translation: '' },
                ].sort((a, b) => a.start - b.start),
              );
            }
            break;
          }
          case 'error':
            if (capture.current === null) {
              fail();
            }
            break;
          case 'flushed':
          case 'partial':
          case 'speech':
            break;
        }
      };
      created.postMessage({ type: 'previews', enabled: false });
      created.postMessage({ type: 'init', baseUrl: speak.speechBaseUrl, chineseOnly: false });
    },
    [speak, media, shutDown],
  );

  const start = useCallback(
    (source: ListenSource) => {
      pending.current = source;
      speak.hasSpeechModels().then(
        (has) => {
          if (has) {
            begin(source);
          } else {
            setStatus('needsModels');
          }
        },
        () => {
          setStatus('needsModels');
        },
      );
    },
    [speak, begin],
  );

  const download = useCallback(() => {
    begin(pending.current);
  }, [begin]);

  const stop = useCallback(() => {
    shutDown(true);
    setStatus('idle');
  }, [shutDown]);

  return { status, percent, lines, start, download, stop };
}
