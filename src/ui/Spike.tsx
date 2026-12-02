import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type SyntheticEvent,
  type JSX,
} from 'react';
import { languageLabel, needsTranslation, type LanguageCode } from '../asr/language';
import type { ReadyMessage, UtteranceMessage, WorkerRequest } from '../asr/types';
import type { CaptureHandle, CaptureOptions } from '../audio/capture';
import {
  readChineseOnly,
  readMyEnglish,
  saveChineseOnly,
  saveMyEnglish,
  type MyEnglish,
} from '../lib/preferences';
import { safeLocalStorage, SessionMarker } from '../lib/sessionMarker';
import { parseMtResponse, parseWorkerResponse } from '../lib/validate';
import { prepareForTranslation } from '../mt/normalize';
import { targetLang, type ChineseTarget } from '../mt/target';
import { MAX_SOURCE_LENGTH, type MtReadyMessage, type MtRequest } from '../mt/types';
import {
  EMPTY_STATS,
  addTranslation,
  addUtterance,
  timingSummary,
  translationStats,
  type SessionStats,
} from './sessionStats';
import { buildReport, formatDuration } from './spikeReport';

export interface WorkerLike<TRequest = WorkerRequest> {
  postMessage: (message: TRequest, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

export interface SpikeDeps {
  createWorker: () => WorkerLike;
  createMtWorker: () => WorkerLike<MtRequest>;
  startCapture: (
    onFrame: (samples: Float32Array) => void,
    options?: CaptureOptions,
  ) => Promise<CaptureHandle>;
  /** Directory the speech model manifest is served from. */
  baseUrl: string;
  /** Directory the translation model manifest is served from. */
  mtBaseUrl: string;
}

type Status = 'idle' | 'loading' | 'ready' | 'starting' | 'listening';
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
  /** Set for the user's English (typed or spoken): shown in this Chinese, large. */
  toChinese: ChineseTarget | null;
  translation: Translation;
}

interface State {
  status: Status;
  progress: { stage: 'download' | 'init'; loaded: number; total: number } | null;
  ready: ReadyMessage | null;
  mtStatus: MtStatus;
  mtProgress: { loaded: number; total: number } | null;
  /** First-use download of the English to Chinese model. */
  reverseProgress: { loaded: number; total: number } | null;
  mtReady: MtReadyMessage | null;
  /** Newest first, at most MAX_ROWS. */
  rows: Row[];
  /** Speech that has not finished yet: the words so far and their translation. */
  partial: { text: string; lang: LanguageCode; english: string | null } | null;
  /** Totals for the whole session, including rows already trimmed. */
  stats: SessionStats;
  /** True once old rows have been dropped from the screen. */
  trimmed: boolean;
  speaking: boolean;
  errors: string[];
  inputSampleRate: number | null;
}

type Action =
  | { type: 'load' }
  | { type: 'progress'; stage: 'download' | 'init'; loaded: number; total: number }
  | { type: 'ready'; ready: ReadyMessage }
  | { type: 'mtProgress'; loaded: number; total: number }
  | { type: 'reverseProgress'; loaded: number; total: number }
  | { type: 'mtReady'; ready: MtReadyMessage }
  | { type: 'mtFailed'; message: string }
  | { type: 'partial'; text: string; lang: LanguageCode }
  | { type: 'partialEnglish'; text: string }
  | { type: 'row'; row: Row }
  | { type: 'translation'; id: number; translation: Translation }
  | { type: 'speech'; active: boolean }
  | { type: 'error'; message: string }
  /** The speech worker died; its model must be loaded again. */
  | { type: 'crashed'; message: string }
  | { type: 'starting' }
  | { type: 'listening'; inputSampleRate: number }
  | { type: 'stopped' };

const INITIAL: State = {
  status: 'idle',
  progress: null,
  ready: null,
  mtStatus: 'idle',
  mtProgress: null,
  reverseProgress: null,
  mtReady: null,
  rows: [],
  partial: null,
  stats: EMPTY_STATS,
  trimmed: false,
  speaking: false,
  errors: [],
  inputSampleRate: null,
};

const MAX_ERRORS = 20;
/**
 * Lines kept on screen. A long session would otherwise grow the page without
 * limit: about an hour of steady talk fits, older lines are removed.
 */
export const MAX_ROWS = 300;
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
    case 'reverseProgress':
      return {
        ...state,
        reverseProgress:
          action.loaded >= action.total ? null : { loaded: action.loaded, total: action.total },
      };
    case 'mtReady':
      return { ...state, mtStatus: 'ready', mtProgress: null, mtReady: action.ready };
    case 'mtFailed':
      return {
        ...state,
        mtStatus: 'failed',
        mtProgress: null,
        reverseProgress: null,
        errors: withError(state, `Translation: ${action.message}`),
      };
    case 'partial':
      return {
        ...state,
        partial:
          action.text === ''
            ? null
            : { text: action.text, lang: action.lang, english: state.partial?.english ?? null },
      };
    case 'partialEnglish':
      return state.partial
        ? { ...state, partial: { ...state.partial, english: action.text } }
        : state;
    case 'row':
      return {
        ...state,
        // Finished speech replaces the words so far.
        partial: action.row.utterance ? null : state.partial,
        rows: [action.row, ...state.rows].slice(0, MAX_ROWS),
        trimmed: state.trimmed || state.rows.length >= MAX_ROWS,
        stats: action.row.utterance ? addUtterance(state.stats, action.row.utterance) : state.stats,
      };
    case 'translation':
      return {
        ...state,
        stats: addTranslation(state.stats, action.translation),
        // An English row that failed ends any download shown for its model.
        reverseProgress:
          action.translation.status === 'failed' &&
          state.rows.some((row) => row.id === action.id && row.toChinese !== null)
            ? null
            : state.reverseProgress,
        rows: state.rows.map((row) =>
          row.id === action.id ? { ...row, translation: action.translation } : row,
        ),
      };
    case 'speech':
      return { ...state, speaking: action.active };
    case 'error':
      return {
        ...state,
        // A failure while loading returns to idle so the download can be retried;
        // a failure while starting the mic returns to ready.
        status:
          state.status === 'loading'
            ? 'idle'
            : state.status === 'starting'
              ? 'ready'
              : state.status,
        progress: state.status === 'loading' ? null : state.progress,
        errors: withError(state, action.message),
      };
    case 'crashed':
      return {
        ...state,
        status: 'idle',
        progress: null,
        ready: null,
        partial: null,
        speaking: false,
        errors: withError(state, action.message),
      };
    case 'starting':
      return state.status === 'ready' ? { ...state, status: 'starting' } : state;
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

/** True if any part of the element is inside the viewport and its scroll container. */
function isInView(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  if (rect.bottom < 0 || rect.top > height) {
    return false;
  }
  const container = element.closest('.spike-feed');
  if (!container) {
    return true;
  }
  const box = container.getBoundingClientRect();
  return rect.bottom >= box.top && rect.top <= box.bottom;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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

/**
 * One transcript line. Memoised so that the once-a-second timer and each new
 * line do not redraw every line already on screen.
 */
const TranscriptRow = memo(function TranscriptRow({ row }: { row: Row }): JSX.Element {
  const { utterance, text, toChinese, translation } = row;
  return (
    <li>
      <span className={`badge lang-${utterance ? utterance.lang : 'typed'}`}>
        {utterance ? languageLabel(utterance.lang) : 'Typed'}
      </span>
      {toChinese === null ? (
        <>
          <span className="text" lang={utterance?.lang === 'en' ? 'en' : 'zh'}>
            {text}
          </span>
          <TranslationLine translation={translation} />
        </>
      ) : (
        <>
          {translation.status === 'done' ? (
            <span className="text shown" lang={targetLang(toChinese)}>
              {translation.text}
            </span>
          ) : (
            <TranslationLine translation={translation} />
          )}
          <span className="source" lang="en">
            {text}
          </span>
        </>
      )}
      <span className="timing">
        {utterance &&
          `${utterance.durationSec.toFixed(1)} s audio · ${String(Math.round(utterance.decodeMs))} ms · RTF ${utterance.rtf.toFixed(2)}`}
        {translation.status === 'done' &&
          `${utterance ? ' · ' : ''}translated in ${String(Math.round(translation.ms))} ms`}
      </span>
    </li>
  );
});

/** Device test page: mic → VAD → SenseVoice → translation, with timings. */
export function Spike({ deps }: { deps: SpikeDeps }): JSX.Element {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const [listeningSec, setListeningSec] = useState(0);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [typed, setTyped] = useState('');
  const [myEnglish, setMyEnglish] = useState(() => readMyEnglish(safeLocalStorage()));
  const myEnglishRef = useRef(myEnglish);
  const [chineseOnly, setChineseOnly] = useState(() => readChineseOnly(safeLocalStorage()));
  const chineseOnlyRef = useRef(chineseOnly);
  const [saver, setSaver] = useState(false);
  const saverRef = useRef(false);
  const workerRef = useRef<WorkerLike | null>(null);
  const mtRef = useRef<WorkerLike<MtRequest> | null>(null);
  const mtReadyRef = useRef(false);
  const nextIdRef = useRef(0);
  /** Id of the one translation of unfinished speech in flight, if any. */
  const partialMtIdRef = useRef<number | null>(null);
  const captureRef = useRef<CaptureHandle | null>(null);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const transcriptRef = useRef<HTMLOListElement | null>(null);
  const marker = useMemo(() => new SessionMarker(safeLocalStorage()), []);
  const [previousCrashSec] = useState(() => marker.takeCrash()?.ranForSec ?? null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      workerRef.current?.terminate();
      workerRef.current = null;
      mtRef.current?.terminate();
      mtRef.current = null;
      void captureRef.current?.stop();
      captureRef.current = null;
      void wakeLockRef.current?.release();
    };
  }, []);

  // The newest line is at the top. Keep it in view, unless the reader has
  // scrolled down to an older one.
  const newestId = state.rows[0]?.id;
  useEffect(() => {
    const first = transcriptRef.current?.firstElementChild;
    if (!first || typeof first.scrollIntoView !== 'function') {
      return;
    }
    const previous = first.nextElementSibling;
    if (previous === null || isInView(previous)) {
      first.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [newestId]);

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

  /**
   * Adds a transcript row. Heard Chinese is translated to English. Typed text
   * (no utterance), and heard English when "Translate my English" is on, is
   * translated to Chinese to show to someone.
   */
  const addRow = useCallback((text: string, utterance: UtteranceMessage | null): void => {
    if (utterance) {
      partialMtIdRef.current = null; // a translation still running is for replaced words
    }
    const id = nextIdRef.current++;
    const choice = myEnglishRef.current;
    const toChinese: ChineseTarget | null =
      utterance === null
        ? choice === 'off'
          ? 'mandarin'
          : choice
        : utterance.lang === 'en' && choice !== 'off'
          ? choice
          : null;
    const wantsTranslation =
      toChinese !== null || (utterance !== null && needsTranslation(utterance.lang));
    const canTranslate = mtReadyRef.current && text.length <= MAX_SOURCE_LENGTH;
    const translation: Translation = !wantsTranslation
      ? { status: 'none' }
      : canTranslate
        ? { status: 'pending' }
        : { status: 'unavailable' };
    dispatch({ type: 'row', row: { id, utterance, text, toChinese, translation } });
    if (translation.status !== 'pending') {
      return;
    }
    if (toChinese === null && utterance) {
      mtRef.current?.postMessage({
        type: 'translate',
        id,
        text: prepareForTranslation(text, utterance.lang),
        direction: 'zh-en',
      });
    } else if (toChinese !== null) {
      mtRef.current?.postMessage({
        type: 'translate',
        id,
        text,
        direction: 'en-zh',
        target: toChinese,
      });
    }
  }, []);

  /** Shows the words so far and translates them, one request at a time. */
  const showPartial = useCallback((text: string, lang: LanguageCode): void => {
    dispatch({ type: 'partial', text, lang });
    if (
      text !== '' &&
      needsTranslation(lang) &&
      mtReadyRef.current &&
      partialMtIdRef.current === null &&
      text.length <= MAX_SOURCE_LENGTH
    ) {
      const id = nextIdRef.current++;
      partialMtIdRef.current = id;
      mtRef.current?.postMessage({
        type: 'translate',
        id,
        text: prepareForTranslation(text, lang),
        direction: 'zh-en',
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
      // Replies about unfinished speech never touch the transcript or its totals.
      if ('id' in message && message.id === partialMtIdRef.current) {
        partialMtIdRef.current = null;
        if (message.type === 'translation') {
          dispatch({ type: 'partialEnglish', text: message.text });
        }
        return;
      }
      switch (message.type) {
        case 'progress':
          dispatch({
            type: message.direction === 'zh-en' ? 'mtProgress' : 'reverseProgress',
            loaded: message.loaded,
            total: message.total,
          });
          break;
        case 'ready':
          mtReadyRef.current = true;
          dispatch({ type: 'mtReady', ready: message });
          if (myEnglishRef.current !== 'off') {
            mt.postMessage({ type: 'prepare', direction: 'en-zh' });
          }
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
        case 'partial':
          showPartial(message.text, message.lang);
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
      // A dead worker cannot recover (often out of memory on iOS): release the
      // mic and the worker, and let the user load the model again.
      worker.terminate();
      if (workerRef.current === worker) {
        workerRef.current = null;
      }
      const capture = captureRef.current;
      captureRef.current = null;
      void capture?.stop().catch(() => undefined);
      dispatch({
        type: 'crashed',
        message: `Speech engine stopped: ${event.message || 'the worker crashed'}. Load the models again.`,
      });
    };
    worker.postMessage({
      type: 'init',
      baseUrl: deps.baseUrl,
      chineseOnly: chineseOnlyRef.current,
    });
    if (saverRef.current) {
      worker.postMessage({ type: 'previews', enabled: false });
    }
    if (!mtReadyRef.current) {
      startMtWorker();
    }
  }, [deps, addRow, showPartial, startMtWorker]);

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

  const start = useCallback(async (): Promise<void> => {
    // A second tap while the permission prompt is up must not open a second mic.
    if (startingRef.current || captureRef.current) {
      return;
    }
    startingRef.current = true;
    dispatch({ type: 'starting' });
    let capture: CaptureHandle | null = null;
    const onEnded = (reason: string): void => {
      if (captureRef.current === capture && capture !== null) {
        dispatch({ type: 'error', message: `Microphone: ${reason}` });
        void stop();
      }
    };
    try {
      capture = await deps.startCapture(
        (samples) => {
          workerRef.current?.postMessage({ type: 'audio', samples, sentAt: Date.now() }, [
            samples.buffer,
          ]);
        },
        { onEnded },
      );
      if (!mountedRef.current) {
        void capture.stop().catch(() => undefined);
        return;
      }
      captureRef.current = capture;
      setListeningSec(0);
      dispatch({ type: 'listening', inputSampleRate: capture.inputSampleRate });
    } catch (error) {
      if (mountedRef.current) {
        dispatch({ type: 'error', message: `Microphone: ${errorMessage(error)}` });
      }
    } finally {
      startingRef.current = false;
    }
  }, [deps, stop]);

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

  /** Takes effect from the next line; picking a language loads its model now. */
  const changeMyEnglish = useCallback((next: MyEnglish): void => {
    myEnglishRef.current = next;
    setMyEnglish(next);
    saveMyEnglish(safeLocalStorage(), next);
    if (next !== 'off' && mtReadyRef.current) {
      mtRef.current?.postMessage({ type: 'prepare', direction: 'en-zh' });
    }
  }, []);

  /** Only before loading: the engine fixes its language when it starts. */
  const changeChineseOnly = useCallback((next: boolean): void => {
    chineseOnlyRef.current = next;
    setChineseOnly(next);
    saveChineseOnly(safeLocalStorage(), next);
  }, []);

  const changeSaver = useCallback((next: boolean): void => {
    saverRef.current = next;
    setSaver(next);
    workerRef.current?.postMessage({ type: 'previews', enabled: !next });
  }, []);

  const summary = useMemo(() => timingSummary(state.stats), [state.stats]);
  const mtStats = useMemo(() => translationStats(state.stats), [state.stats]);

  const [reportText, setReportText] = useState('');

  /** Built only when asked for: it changes every second while listening. */
  const copyReport = async (): Promise<void> => {
    const report = buildReport({
      appVersion: __APP_VERSION__,
      userAgent: navigator.userAgent,
      standalone: isStandalone(),
      crossOriginIsolated: Boolean(
        (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated,
      ),
      inputSampleRate: state.inputSampleRate,
      myEnglish,
      chineseOnly,
      batterySaver: saver,
      ready: state.ready,
      listeningSec,
      summary,
      languages: state.stats.languages,
      mt: state.mtReady,
      translations: mtStats,
      previousCrashSec,
      errors: state.errors,
    });
    setReportText(report);
    try {
      await navigator.clipboard.writeText(report);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  const { progress, ready, mtProgress, reverseProgress } = state;
  const percent = progress && progress.total > 0 ? (progress.loaded / progress.total) * 100 : 0;
  const lastError = state.errors.at(-1);
  const loaded = ready !== null;

  return (
    <section className="spike">
      <div className="spike-panel">
        <h2>Live test</h2>
        <p className="hint">Everything runs on this device; no audio or text leaves it.</p>

        {previousCrashSec !== null && (
          <p className="warning">
            The previous session ended unexpectedly after {formatDuration(previousCrashSec)}. iOS
            may have closed the app to free memory.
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
              {state.status === 'starting' ? 'Starting…' : 'Start listening'}
            </button>
          )}
        </div>

        <label className="choice">
          Translate my English into
          <select
            value={myEnglish}
            onChange={(event) => {
              const value = event.target.value;
              changeMyEnglish(value === 'mandarin' || value === 'cantonese' ? value : 'off');
            }}
          >
            <option value="off">Off</option>
            <option value="mandarin">Mandarin (Simplified)</option>
            <option value="cantonese">Cantonese (Traditional)</option>
          </select>
        </label>
        {myEnglish !== 'off' && chineseOnly && (
          <p className="hint">Turn off Chinese only, or English speech is not recognised.</p>
        )}
        {myEnglish === 'cantonese' && (
          <p className="hint">
            Written Chinese in Hong Kong characters, which Cantonese speakers read; not spoken-style
            Cantonese.
          </p>
        )}
        <label className="toggle">
          <input
            type="checkbox"
            checked={chineseOnly}
            disabled={state.status !== 'idle'}
            onChange={(event) => {
              changeChineseOnly(event.target.checked);
            }}
          />
          Chinese only (stops English, Japanese and Korean misreads; set before loading)
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={saver}
            onChange={(event) => {
              changeSaver(event.target.checked);
            }}
          />
          Battery saver (text appears after each pause)
        </label>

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
          <label htmlFor="typed-english">Type English to show in Chinese</label>
          <div className="controls">
            <input
              id="typed-english"
              type="text"
              lang="en"
              autoComplete="off"
              enterKeyHint="send"
              value={typed}
              maxLength={MAX_SOURCE_LENGTH}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
            <button type="submit" disabled={state.mtStatus !== 'ready' || typed.trim() === ''}>
              Show in Chinese
            </button>
          </div>
          {reverseProgress && (
            <p className="hint">
              {`Chinese output model: ${String(Math.round(reverseProgress.loaded / MB))} of ${String(Math.round(reverseProgress.total / MB))} MB (first use only)`}
            </p>
          )}
        </form>

        {(loaded || state.mtReady) && (
          <div className="controls">
            <button type="button" onClick={() => void copyReport()}>
              {copied === 'yes' ? 'Report copied' : 'Copy report'}
            </button>
          </div>
        )}
        {copied === 'failed' && (
          <textarea className="report" readOnly aria-label="Report" value={reportText} rows={12} />
        )}
      </div>

      <div className="spike-feed">
        {state.rows.length === 0 && !state.partial && (
          <p className="hint empty">
            Speech and its translation will appear here, and so will the Chinese for anything you
            type.
          </p>
        )}
        {state.partial && (
          <div className="partial">
            <span className="badge">Still talking…</span>
            <span className="text" lang={state.partial.lang === 'en' ? 'en' : 'zh'}>
              {state.partial.text}
            </span>
            {state.partial.english !== null && (
              <span className="english">{state.partial.english}</span>
            )}
          </div>
        )}
        <ol className="transcript" aria-label="Transcript" ref={transcriptRef}>
          {state.rows.map((row) => (
            <TranscriptRow key={row.id} row={row} />
          ))}
        </ol>
        {state.trimmed && (
          <p className="hint">
            Showing the latest {MAX_ROWS} lines. Older lines are removed to keep long sessions
            running.
          </p>
        )}
      </div>
    </section>
  );
}
