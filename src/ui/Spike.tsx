import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type JSX } from 'react';
import { languageLabel } from '../asr/language';
import { summarise } from '../asr/metrics';
import type { ReadyMessage, UtteranceMessage, WorkerRequest } from '../asr/types';
import type { CaptureHandle } from '../audio/capture';
import { SessionMarker } from '../lib/sessionMarker';
import { parseWorkerResponse } from '../lib/validate';
import { buildReport, formatDuration } from './spikeReport';

export interface WorkerLike {
  postMessage: (message: WorkerRequest, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export interface SpikeDeps {
  createWorker: () => WorkerLike;
  startCapture: (onFrame: (samples: Float32Array) => void) => Promise<CaptureHandle>;
  /** Directory the model manifest is served from. */
  baseUrl: string;
}

type Status = 'idle' | 'loading' | 'ready' | 'listening';

interface State {
  status: Status;
  progress: { stage: 'download' | 'init'; loaded: number; total: number } | null;
  ready: ReadyMessage | null;
  utterances: UtteranceMessage[];
  speaking: boolean;
  errors: string[];
  inputSampleRate: number | null;
}

type Action =
  | { type: 'load' }
  | { type: 'progress'; stage: 'download' | 'init'; loaded: number; total: number }
  | { type: 'ready'; ready: ReadyMessage }
  | { type: 'utterance'; utterance: UtteranceMessage }
  | { type: 'speech'; active: boolean }
  | { type: 'error'; message: string }
  | { type: 'listening'; inputSampleRate: number }
  | { type: 'stopped' };

const INITIAL: State = {
  status: 'idle',
  progress: null,
  ready: null,
  utterances: [],
  speaking: false,
  errors: [],
  inputSampleRate: null,
};

const MAX_ERRORS = 20;
const MB = 1048576;

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'load':
      return { ...state, status: 'loading', progress: null };
    case 'progress':
      return {
        ...state,
        progress: { stage: action.stage, loaded: action.loaded, total: action.total },
      };
    case 'ready':
      return { ...state, status: 'ready', progress: null, ready: action.ready };
    case 'utterance':
      return { ...state, utterances: [...state.utterances, action.utterance] };
    case 'speech':
      return { ...state, speaking: action.active };
    case 'error':
      return {
        ...state,
        // A failure while loading returns to idle so the download can be retried.
        status: state.status === 'loading' ? 'idle' : state.status,
        progress: state.status === 'loading' ? null : state.progress,
        errors: [...state.errors, action.message].slice(-MAX_ERRORS),
      };
    case 'listening':
      return { ...state, status: 'listening', inputSampleRate: action.inputSampleRate };
    case 'stopped':
      return { ...state, status: state.ready ? 'ready' : 'idle', speaking: false };
  }
}

function isStandalone(): boolean {
  const displayMode =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return displayMode || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Phase 1 device spike: mic → VAD → SenseVoice, with timings for the decision gate. */
export function Spike({ deps }: { deps: SpikeDeps }): JSX.Element {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const [listeningSec, setListeningSec] = useState(0);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const workerRef = useRef<WorkerLike | null>(null);
  const captureRef = useRef<CaptureHandle | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const marker = useMemo(() => new SessionMarker(localStorage), []);
  const [previousCrashSec] = useState(() => marker.takeCrash()?.ranForSec ?? null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      void captureRef.current?.stop();
      void wakeLockRef.current?.release();
    },
    [],
  );

  const listening = state.status === 'listening';

  useEffect(() => {
    if (!listening) {
      return;
    }
    const startedAt = Date.now();
    marker.begin(startedAt);
    const timer = setInterval(() => {
      const now = Date.now();
      setListeningSec(Math.round((now - startedAt) / 1000));
      marker.beat(now);
    }, 1000);
    const acquireWakeLock = (): void => {
      if (document.visibilityState === 'visible' && 'wakeLock' in navigator) {
        navigator.wakeLock
          .request('screen')
          .then((lock) => {
            wakeLockRef.current = lock;
          })
          .catch(() => undefined); // best effort: the test still works without it
      }
    };
    acquireWakeLock();
    document.addEventListener('visibilitychange', acquireWakeLock);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', acquireWakeLock);
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
      marker.end();
    };
  }, [listening, marker]);

  const loadModel = useCallback((): void => {
    dispatch({ type: 'load' });
    // Ask the browser not to evict the ~250 MB of cached model files.
    if ('storage' in navigator && typeof navigator.storage.persist === 'function') {
      void navigator.storage.persist().catch(() => false);
    }
    workerRef.current?.terminate();
    const worker = deps.createWorker();
    workerRef.current = worker;
    worker.onmessage = (event): void => {
      const message = parseWorkerResponse(event.data);
      if (!message) {
        return;
      }
      switch (message.type) {
        case 'progress':
          dispatch(message);
          break;
        case 'ready':
          dispatch({ type: 'ready', ready: message });
          break;
        case 'utterance':
          dispatch({ type: 'utterance', utterance: message });
          break;
        case 'speech':
          dispatch(message);
          break;
        case 'error':
          dispatch(message);
          break;
      }
    };
    worker.onerror = (event): void => {
      dispatch({ type: 'error', message: event.message || 'Speech worker crashed' });
    };
    worker.postMessage({ type: 'init', baseUrl: deps.baseUrl });
  }, [deps]);

  const start = useCallback(async (): Promise<void> => {
    try {
      const capture = await deps.startCapture((samples) => {
        workerRef.current?.postMessage({ type: 'audio', samples }, [samples.buffer]);
      });
      captureRef.current = capture;
      setListeningSec(0);
      dispatch({ type: 'listening', inputSampleRate: capture.inputSampleRate });
    } catch (error) {
      dispatch({ type: 'error', message: `Microphone: ${errorMessage(error)}` });
    }
  }, [deps]);

  const stop = useCallback(async (): Promise<void> => {
    const capture = captureRef.current;
    captureRef.current = null;
    try {
      await capture?.stop();
    } catch (error) {
      dispatch({ type: 'error', message: `Microphone: ${errorMessage(error)}` });
    }
    workerRef.current?.postMessage({ type: 'flush' });
    dispatch({ type: 'stopped' });
  }, []);

  const summary = useMemo(() => summarise(state.utterances), [state.utterances]);

  const report = useMemo(
    () =>
      buildReport({
        appVersion: __APP_VERSION__,
        userAgent: navigator.userAgent,
        standalone: isStandalone(),
        crossOriginIsolated: Boolean(
          (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated,
        ),
        inputSampleRate: state.inputSampleRate,
        ready: state.ready,
        listeningSec,
        utterances: state.utterances,
        previousCrashSec,
        errors: state.errors,
      }),
    [state, listeningSec, previousCrashSec],
  );

  const copyReport = useCallback(async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }, [report]);

  const { progress, ready } = state;
  const percent = progress && progress.total > 0 ? (progress.loaded / progress.total) * 100 : 0;
  const lastError = state.errors.at(-1);

  return (
    <section className="spike">
      <h2>Speech test</h2>
      <p className="hint">
        Phase 1 device test. Everything runs on this device; no audio leaves it.
      </p>

      {previousCrashSec !== null && (
        <p className="warning">
          The previous session ended unexpectedly after {formatDuration(previousCrashSec)}. iOS may
          have closed the app to free memory.
        </p>
      )}

      <div className="controls">
        <button type="button" onClick={loadModel} disabled={state.status !== 'idle'}>
          {ready ? 'Speech model loaded' : 'Load speech model'}
        </button>
        {listening ? (
          <button type="button" className="stop" onClick={() => void stop()}>
            Stop
          </button>
        ) : (
          <button type="button" onClick={() => void start()} disabled={state.status !== 'ready'}>
            Start listening
          </button>
        )}
      </div>

      {state.status === 'idle' && !ready && (
        <p className="hint">The first load downloads about 250 MB. Use Wi-Fi.</p>
      )}

      {progress && (
        <div className="progress">
          <div
            role="progressbar"
            aria-label="Model download"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            className="bar"
          >
            <div className="fill" style={{ width: `${percent.toFixed(1)}%` }} />
          </div>
          <p>
            {progress.stage === 'download'
              ? `Downloading: ${String(Math.round(progress.loaded / MB))} of ${String(Math.round(progress.total / MB))} MB`
              : 'Starting the speech engine…'}
          </p>
        </div>
      )}

      {lastError !== undefined && (
        <p role="alert" className="error">
          {lastError}
        </p>
      )}

      {ready && (
        <dl className="stats">
          <dt>Model load</dt>
          <dd>
            {(ready.loadMs / 1000).toFixed(1)} s ({ready.fromCache ? 'from cache' : 'downloaded'})
          </dd>
          <dt>Engine memory</dt>
          <dd>{Math.round(ready.heapBytes / MB)} MB</dd>
          <dt>Listening</dt>
          <dd>
            {formatDuration(listeningSec)}
            {listening && (state.speaking ? ' · hearing speech' : ' · waiting for speech')}
          </dd>
          <dt>Utterances</dt>
          <dd>{summary.count}</dd>
          <dt>Speed (RTF)</dt>
          <dd>
            {summary.count === 0
              ? 'n/a'
              : `mean ${summary.meanRtf.toFixed(2)}, worst ${summary.worstRtf.toFixed(2)} · ${summary.passesGate ? 'PASS' : 'FAIL'}`}
          </dd>
        </dl>
      )}

      {ready && (
        <div className="controls">
          <button type="button" onClick={() => void copyReport()}>
            {copied === 'yes' ? 'Report copied' : 'Copy report'}
          </button>
        </div>
      )}
      {copied === 'failed' && (
        <textarea className="report" readOnly aria-label="Report" value={report} rows={12} />
      )}

      <ol className="transcript" aria-label="Transcript">
        {state.utterances.map((u, index) => (
          <li key={`${String(index)}-${String(u.startSec)}`}>
            <span className={`badge lang-${u.lang}`}>{languageLabel(u.lang)}</span>
            <span className="text">{u.text}</span>
            <span className="timing">
              {u.durationSec.toFixed(1)} s audio · {Math.round(u.decodeMs)} ms · RTF{' '}
              {u.rtf.toFixed(2)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
