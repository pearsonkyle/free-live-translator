import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type SyntheticEvent,
  type JSX,
} from 'react';
import { languageLabel, needsTranslation } from '../asr/language';
import { summarise } from '../asr/metrics';
import type { ReadyMessage, UtteranceMessage, WorkerRequest } from '../asr/types';
import type { CaptureHandle } from '../audio/capture';
import { SessionMarker } from '../lib/sessionMarker';
import { parseMtResponse, parseWorkerResponse } from '../lib/validate';
import { prepareForTranslation } from '../mt/normalize';
import { MAX_SOURCE_LENGTH, type MtReadyMessage, type MtRequest } from '../mt/types';
import { buildReport, formatDuration, type TranslationStats } from './spikeReport';

export interface WorkerLike<TRequest = WorkerRequest> {
  postMessage: (message: TRequest, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export interface SpikeDeps {
  createWorker: () => WorkerLike;
  createMtWorker: () => WorkerLike<MtRequest>;
  startCapture: (onFrame: (samples: Float32Array) => void) => Promise<CaptureHandle>;
  /** Directory the speech model manifest is served from. */
  baseUrl: string;
  /** Directory the translation model manifest is served from. */
  mtBaseUrl: string;
}

type Status = 'idle' | 'loading' | 'ready' | 'listening';
type MtStatus = 'idle' | 'loading' | 'ready' | 'failed';

type Translation =
  | { status: 'none' | 'pending' | 'skipped' | 'failed' | 'unavailable' }
  | { status: 'done'; text: string; ms: number };

interface Row {
  /** Also the id used in translate requests. */
  id: number;
  /** Null for text typed into the test box. */
  utterance: UtteranceMessage | null;
  text: string;
  translation: Translation;
}

interface State {
  status: Status;
  progress: { stage: 'download' | 'init'; loaded: number; total: number } | null;
  ready: ReadyMessage | null;
  mtStatus: MtStatus;
  mtProgress: { loaded: number; total: number } | null;
  mtReady: MtReadyMessage | null;
  rows: Row[];
  speaking: boolean;
  errors: string[];
  inputSampleRate: number | null;
}

type Action =
  | { type: 'load' }
  | { type: 'progress'; stage: 'download' | 'init'; loaded: number; total: number }
  | { type: 'ready'; ready: ReadyMessage }
  | { type: 'mtProgress'; loaded: number; total: number }
  | { type: 'mtReady'; ready: MtReadyMessage }
  | { type: 'mtFailed'; message: string }
  | { type: 'row'; row: Row }
  | { type: 'translation'; id: number; translation: Translation }
  | { type: 'speech'; active: boolean }
  | { type: 'error'; message: string }
  | { type: 'listening'; inputSampleRate: number }
  | { type: 'stopped' };

const INITIAL: State = {
  status: 'idle',
  progress: null,
  ready: null,
  mtStatus: 'idle',
  mtProgress: null,
  mtReady: null,
  rows: [],
  speaking: false,
  errors: [],
  inputSampleRate: null,
};

const MAX_ERRORS = 20;
const MB = 1048576;

function withError(state: State, message: string): string[] {
  return [...state.errors, message].slice(-MAX_ERRORS);
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'load':
      return { ...state, status: 'loading', progress: null, mtStatus: 'loading', mtProgress: null };
    case 'progress':
      return {
        ...state,
        progress: { stage: action.stage, loaded: action.loaded, total: action.total },
      };
    case 'ready':
      return { ...state, status: 'ready', progress: null, ready: action.ready };
    case 'mtProgress':
      return { ...state, mtProgress: { loaded: action.loaded, total: action.total } };
    case 'mtReady':
      return { ...state, mtStatus: 'ready', mtProgress: null, mtReady: action.ready };
    case 'mtFailed':
      return {
        ...state,
        mtStatus: 'failed',
        mtProgress: null,
        errors: withError(state, `Translation: ${action.message}`),
      };
    case 'row':
      return { ...state, rows: [...state.rows, action.row] };
    case 'translation':
      return {
        ...state,
        rows: state.rows.map((row) =>
          row.id === action.id ? { ...row, translation: action.translation } : row,
        ),
      };
    case 'speech':
      return { ...state, speaking: action.active };
    case 'error':
      return {
        ...state,
        // A failure while loading returns to idle so the download can be retried.
        status: state.status === 'loading' ? 'idle' : state.status,
        progress: state.status === 'loading' ? null : state.progress,
        errors: withError(state, action.message),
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

function translationStats(rows: readonly Row[]): TranslationStats {
  let done = 0;
  let skipped = 0;
  let failed = 0;
  let totalMs = 0;
  for (const { translation } of rows) {
    if (translation.status === 'done') {
      done += 1;
      totalMs += translation.ms;
    } else if (translation.status === 'skipped') {
      skipped += 1;
    } else if (translation.status === 'failed') {
      failed += 1;
    }
  }
  return { done, skipped, failed, meanMs: done > 0 ? totalMs / done : 0 };
}

const TRANSLATION_NOTES: Record<Exclude<Translation['status'], 'none' | 'done'>, string> = {
  pending: 'Translating…',
  skipped: 'Translation skipped (fell behind)',
  failed: 'Translation failed',
  unavailable: 'No translation (model not loaded)',
};

function TranslationLine({ translation }: { translation: Translation }): JSX.Element | null {
  if (translation.status === 'none') {
    return null;
  }
  if (translation.status === 'done') {
    return <span className="english">{translation.text}</span>;
  }
  return <span className="english note">{TRANSLATION_NOTES[translation.status]}</span>;
}

/** Device test page: mic → VAD → SenseVoice → translation, with timings. */
export function Spike({ deps }: { deps: SpikeDeps }): JSX.Element {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const [listeningSec, setListeningSec] = useState(0);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [typed, setTyped] = useState('');
  const workerRef = useRef<WorkerLike | null>(null);
  const mtRef = useRef<WorkerLike<MtRequest> | null>(null);
  const mtReadyRef = useRef(false);
  const nextIdRef = useRef(0);
  const captureRef = useRef<CaptureHandle | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const marker = useMemo(() => new SessionMarker(localStorage), []);
  const [previousCrashSec] = useState(() => marker.takeCrash()?.ranForSec ?? null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      mtRef.current?.terminate();
      mtRef.current = null;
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

  /** Adds a transcript row and, for Chinese text, asks for its translation. */
  const addRow = useCallback((text: string, utterance: UtteranceMessage | null): void => {
    const id = nextIdRef.current++;
    const wantsTranslation = utterance === null || needsTranslation(utterance.lang);
    const canTranslate = mtReadyRef.current && text.length <= MAX_SOURCE_LENGTH;
    const translation: Translation = !wantsTranslation
      ? { status: 'none' }
      : canTranslate
        ? { status: 'pending' }
        : { status: 'unavailable' };
    dispatch({ type: 'row', row: { id, utterance, text, translation } });
    if (translation.status === 'pending') {
      mtRef.current?.postMessage({
        type: 'translate',
        id,
        text: prepareForTranslation(text, utterance?.lang ?? null),
      });
    }
  }, []);

  const startMtWorker = useCallback((): void => {
    mtRef.current?.terminate();
    mtReadyRef.current = false;
    const mt = deps.createMtWorker();
    mtRef.current = mt;
    mt.onmessage = (event): void => {
      const message = parseMtResponse(event.data);
      if (!message) {
        return;
      }
      switch (message.type) {
        case 'progress':
          dispatch({ type: 'mtProgress', loaded: message.loaded, total: message.total });
          break;
        case 'ready':
          mtReadyRef.current = true;
          dispatch({ type: 'mtReady', ready: message });
          break;
        case 'translation':
          dispatch({
            type: 'translation',
            id: message.id,
            translation: { status: 'done', text: message.text, ms: message.ms },
          });
          break;
        case 'skipped':
          dispatch({ type: 'translation', id: message.id, translation: { status: 'skipped' } });
          break;
        case 'error':
          if (message.id === undefined) {
            dispatch({ type: 'mtFailed', message: message.message });
          } else {
            dispatch({ type: 'translation', id: message.id, translation: { status: 'failed' } });
          }
          break;
      }
    };
    mt.onerror = (event): void => {
      mtReadyRef.current = false;
      dispatch({ type: 'mtFailed', message: event.message || 'Translation worker crashed' });
    };
    mt.postMessage({ type: 'init', baseUrl: deps.mtBaseUrl });
  }, [deps]);

  const loadModels = useCallback((): void => {
    dispatch({ type: 'load' });
    // Ask the browser not to evict the cached model files.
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
          addRow(message.text, message);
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
    if (!mtReadyRef.current) {
      startMtWorker();
    }
  }, [deps, addRow, startMtWorker]);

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

  const submitTyped = useCallback(
    (event: SyntheticEvent): void => {
      event.preventDefault();
      const text = typed.trim().slice(0, MAX_SOURCE_LENGTH);
      if (text !== '') {
        addRow(text, null);
        setTyped('');
      }
    },
    [typed, addRow],
  );

  const utterances = useMemo(
    () => state.rows.flatMap((row) => (row.utterance ? [row.utterance] : [])),
    [state.rows],
  );
  const summary = useMemo(() => summarise(utterances), [utterances]);
  const mtStats = useMemo(() => translationStats(state.rows), [state.rows]);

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
        utterances,
        mt: state.mtReady,
        translations: mtStats,
        previousCrashSec,
        errors: state.errors,
      }),
    [state, utterances, mtStats, listeningSec, previousCrashSec],
  );

  const copyReport = useCallback(async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }, [report]);

  const { progress, ready, mtProgress } = state;
  const percent = progress && progress.total > 0 ? (progress.loaded / progress.total) * 100 : 0;
  const lastError = state.errors.at(-1);
  const loaded = ready !== null;

  return (
    <section className="spike">
      <h2>Live test</h2>
      <p className="hint">Everything runs on this device; no audio or text leaves it.</p>

      {previousCrashSec !== null && (
        <p className="warning">
          The previous session ended unexpectedly after {formatDuration(previousCrashSec)}. iOS may
          have closed the app to free memory.
        </p>
      )}

      <div className="controls">
        <button type="button" onClick={loadModels} disabled={state.status !== 'idle'}>
          {loaded ? 'Models loaded' : 'Load models'}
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

      {state.status === 'idle' && !loaded && (
        <p className="hint">The first load downloads about 370 MB. Use Wi-Fi.</p>
      )}

      {progress && (
        <div className="progress">
          <div
            role="progressbar"
            aria-label="Speech model download"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            className="bar"
          >
            <div className="fill" style={{ width: `${percent.toFixed(1)}%` }} />
          </div>
          <p>
            {progress.stage === 'download'
              ? `Speech model: ${String(Math.round(progress.loaded / MB))} of ${String(Math.round(progress.total / MB))} MB`
              : 'Starting the speech engine…'}
          </p>
        </div>
      )}

      {state.mtStatus === 'loading' && (
        <p className="hint">
          {mtProgress
            ? `Translation model: ${String(Math.round(mtProgress.loaded / MB))} of ${String(Math.round(mtProgress.total / MB))} MB`
            : 'Translation model: starting…'}
        </p>
      )}
      {state.mtStatus === 'ready' && <p className="hint">Translation ready</p>}
      {state.mtStatus === 'failed' && (
        <p className="hint">
          Translation is unavailable.{' '}
          <button type="button" className="link" onClick={startMtWorker}>
            Retry
          </button>
        </p>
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
          <dt>Translation</dt>
          <dd>
            {mtStats.done === 0
              ? 'n/a'
              : `${String(mtStats.done)} done, mean ${String(Math.round(mtStats.meanMs))} ms`}
          </dd>
        </dl>
      )}

      <form className="try" onSubmit={submitTyped}>
        <label htmlFor="typed-chinese">Type Chinese to translate</label>
        <div className="controls">
          <input
            id="typed-chinese"
            type="text"
            lang="zh"
            value={typed}
            maxLength={MAX_SOURCE_LENGTH}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
          <button type="submit" disabled={state.mtStatus !== 'ready' || typed.trim() === ''}>
            Translate
          </button>
        </div>
      </form>

      {(loaded || state.mtReady) && (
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
        {state.rows.map(({ id, utterance, text, translation }) => (
          <li key={id}>
            <span className={`badge lang-${utterance ? utterance.lang : 'typed'}`}>
              {utterance ? languageLabel(utterance.lang) : 'Typed'}
            </span>
            <span className="text" lang={utterance?.lang === 'en' ? 'en' : 'zh'}>
              {text}
            </span>
            <TranslationLine translation={translation} />
            <span className="timing">
              {utterance &&
                `${utterance.durationSec.toFixed(1)} s audio · ${String(Math.round(utterance.decodeMs))} ms · RTF ${utterance.rtf.toFixed(2)}`}
              {translation.status === 'done' &&
                `${utterance ? ' · ' : ''}translated in ${String(Math.round(translation.ms))} ms`}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
