import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type SyntheticEvent,
  type JSX,
} from 'react';
import { needsTranslation, type LanguageCode } from '../asr/language';
import type { ReadyMessage, UtteranceMessage } from '../asr/types';
import type { CaptureHandle, CaptureOptions } from '../audio/capture';
import { useLocale, useMessages } from '../i18n/context';
import { typingLanguage, type Locale } from '../i18n/locale';
import type { Messages } from '../i18n/messages';
import {
  readChineseOnly,
  readMyChinese,
  readMyEnglish,
  saveChineseOnly,
  saveMyChinese,
  saveMyEnglish,
  type MyEnglish,
} from '../lib/preferences';
import { safeLocalStorage, SessionMarker } from '../lib/sessionMarker';
import { parseMtResponse, parseWorkerResponse } from '../lib/validate';
import { prepareForTranslation } from '../mt/normalize';
import type { SpokenLanguage } from '../tts/voices';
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
import {
  CheckIcon,
  CopyIcon,
  GearIcon,
  MicIcon,
  SendIcon,
  SpeakerIcon,
  StopIcon,
  TrashIcon,
} from './icons';
import { LanguageSwitch } from './LanguageSwitch';
import { SettingsSection, SettingsSheet, ToggleSetting } from './SettingsSheet';
import { buildReport } from './spikeReport';
import { useOnlineStatus } from './useOnlineStatus';
import { useSpeechOutput, type Reading, type SpeechDeps } from './useSpeechOutput';
import { planRow } from './rowPlan';
import { VoiceSettings } from './VoiceSettings';
import type { WorkerLike } from './workerLike';

export type { WorkerLike } from './workerLike';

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
  /**
   * Whether this browser already holds the speech models (or a download it
   * agreed to). If so the models load on their own; otherwise the user is
   * asked before the 370 MB download. Left out, the user is always asked.
   */
  hasCachedModels?: () => Promise<boolean>;
  /** Reading translations aloud; left out, the Voices settings are hidden. */
  speech?: SpeechDeps;
}

type Status = 'idle' | 'loading' | 'ready' | 'starting' | 'listening';
type MtStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** What the typing box takes: English to show in Chinese, or Chinese to show in English. */
interface TypedText {
  language: 'en' | 'zh';
  /** The `lang` attribute for the typed words. */
  lang: string;
}

type Translation =
  | { status: 'none' | 'pending' | 'skipped' | 'failed' | 'unavailable' }
  | { status: 'done'; text: string; ms: number };

interface Row {
  /** Also the id used in translate requests. */
  id: number;
  /** Null for text typed into the test box. */
  utterance: UtteranceMessage | null;
  text: string;
  /** The `lang` attribute of `text`. */
  textLang: string;
  /** The Chinese that English is translated into; null for Chinese to English. */
  toChinese: ChineseTarget | null;
  /** The owner's own words: the translation is shown large, to show someone. */
  large: boolean;
  translation: Translation;
}

interface State {
  status: Status;
  /** True once a model load has been asked for in this visit. */
  attempted: boolean;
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
  /** Removes every line from the screen; session totals are kept. */
  | { type: 'clear' }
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
  attempted: false,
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
/** How long the clear button waits for its second tap. */
export const CLEAR_CONFIRM_MS = 3000;
/** How long a copy button shows that it worked (or did not). */
const COPIED_MS = 1500;

function megabytes(bytes: number): string {
  return String(Math.round(bytes / MB));
}

function withError(state: State, message: string): string[] {
  return [...state.errors, message].slice(-MAX_ERRORS);
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'load':
      // Reloading the speech engine keeps a translation model that is ready or loading.
      return {
        ...state,
        status: 'loading',
        attempted: true,
        progress: null,
        ready: null,
        mtStatus: state.mtStatus === 'ready' ? 'ready' : 'loading',
        mtProgress: state.mtStatus === 'loading' ? state.mtProgress : null,
      };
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
        errors: withError(state, action.message),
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
    case 'clear':
      return { ...state, rows: [], trimmed: false };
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

function TranslationLine({
  translation,
  lang,
}: {
  translation: Translation;
  /** The `lang` attribute of the translated text. */
  lang: string;
}): JSX.Element | null {
  const t = useMessages();
  if (translation.status === 'none') {
    return null;
  }
  if (translation.status === 'done') {
    return (
      <span className="english" lang={lang}>
        {translation.text}
      </span>
    );
  }
  return <span className="english note">{t.translationNotes[translation.status]}</span>;
}

/** The text a line reads aloud and its language: its output, once translated. */
function readable(row: Row): { text: string; language: SpokenLanguage } | null {
  if (row.translation.status !== 'done') {
    return null;
  }
  return { text: row.translation.text, language: row.toChinese ?? 'en' };
}

/** The translated text of a line, the words to copy; null until it is translated. */
function translatedText(row: Row): string | null {
  return row.translation.status === 'done' ? row.translation.text : null;
}

/** Copies a line's translation and shows for a moment whether that worked. */
function CopyButton({ text }: { text: string }): JSX.Element {
  const t = useMessages();
  const [result, setResult] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (result === 'idle') {
      return;
    }
    const timer = setTimeout(() => {
      setResult('idle');
    }, COPIED_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [result]);
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };
  return (
    <button
      type="button"
      className={result === 'copied' ? 'icon-button row-action done' : 'icon-button row-action'}
      aria-label={
        result === 'copied' ? t.copied : result === 'failed' ? t.copyFailed : t.copyTranslation
      }
      title={t.copyTranslation}
      onClick={() => void copy()}
    >
      {result === 'copied' ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}

/**
 * One transcript line. Memoised so that the once-a-second timer and each new
 * line do not redraw every line already on screen.
 */
const TranscriptRow = memo(function TranscriptRow({
  row,
  showTimings,
  canRead,
  reading,
  onRead,
  onStopReading,
}: {
  row: Row;
  showTimings: boolean;
  /** True if a stored voice can read this line's output aloud. */
  canRead: boolean;
  /** Set while this line is being read. */
  reading: Reading['phase'] | null;
  onRead: (row: Row) => void;
  onStopReading: () => void;
}): JSX.Element {
  const t = useMessages();
  const { utterance, text, textLang, toChinese, large, translation } = row;
  const outputLang = toChinese === null ? 'en' : targetLang(toChinese);
  const copyable = translatedText(row);
  return (
    <li>
      <span className="row-head">
        <span className={`badge lang-${utterance ? utterance.lang : 'typed'}`}>
          {utterance ? t.languages[utterance.lang] : t.typed}
        </span>
        <span className="row-actions">
          {copyable !== null && <CopyButton text={copyable} />}
          {canRead && (
            <button
              type="button"
              className={
                reading === null ? 'icon-button row-action' : 'icon-button row-action active'
              }
              aria-label={reading === null ? t.readThisAloud : t.stopReading}
              aria-pressed={reading !== null}
              onClick={() => {
                if (reading === null) {
                  onRead(row);
                } else {
                  onStopReading();
                }
              }}
            >
              {reading === null ? <SpeakerIcon /> : <StopIcon />}
            </button>
          )}
        </span>
      </span>
      {large ? (
        <>
          {translation.status === 'done' ? (
            <span className="text shown" lang={outputLang}>
              {translation.text}
            </span>
          ) : (
            <TranslationLine translation={translation} lang={outputLang} />
          )}
          <span className="source" lang={textLang}>
            {text}
          </span>
        </>
      ) : (
        <>
          <span className="text" lang={textLang}>
            {text}
          </span>
          <TranslationLine translation={translation} lang={outputLang} />
        </>
      )}
      {showTimings && (
        <span className="timing">
          {utterance &&
            t.timing(
              utterance.durationSec.toFixed(1),
              String(Math.round(utterance.decodeMs)),
              utterance.rtf.toFixed(2),
            )}
          {translation.status === 'done' &&
            `${utterance ? ' · ' : ''}${t.translatedIn(String(Math.round(translation.ms)))}`}
        </span>
      )}
    </li>
  );
});

/**
 * The translator: mic → VAD → SenseVoice → translation. The main screen holds
 * only the transcript and the controls used while talking; settings and
 * diagnostics live in a sheet behind the gear button.
 */
export function Spike({
  deps,
  onLocaleChange,
}: {
  deps: SpikeDeps;
  /** Lets the settings change the interface language; without it that section is hidden. */
  onLocaleChange?: ((locale: Locale) => void) | undefined;
}): JSX.Element {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const t = useMessages();
  const locale = useLocale();
  const online = useOnlineStatus();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback((): void => {
    setSettingsOpen(false);
  }, []);
  const [showTimings, setShowTimings] = useState(false);
  /** True after one tap on the clear button, until the second tap or a timeout. */
  const [clearArmed, setClearArmed] = useState(false);
  const myEnglishLabelId = useId();
  /** Null while checking; true if the models were downloaded on an earlier visit. */
  const [cachedAtStart, setCachedAtStart] = useState<boolean | null>(
    deps.hasCachedModels ? null : false,
  );
  /** For messages written from worker and microphone callbacks. */
  const textRef = useRef<Messages>(t);
  useEffect(() => {
    textRef.current = t;
  }, [t]);
  const [listeningSec, setListeningSec] = useState(0);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const [typed, setTyped] = useState('');
  const typingBox = useMemo((): TypedText => {
    const language = typingLanguage(locale);
    return { language, lang: language === 'en' ? 'en' : locale };
  }, [locale]);
  const [myEnglish, setMyEnglish] = useState(() => readMyEnglish(safeLocalStorage()));
  const myEnglishRef = useRef(myEnglish);
  const [myChinese, setMyChinese] = useState(() => readMyChinese(safeLocalStorage()));
  const myChineseRef = useRef(myChinese);
  /** The interface language, for callbacks that outlive a render. */
  const localeRef = useRef(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);
  const [chineseOnly, setChineseOnly] = useState(() => readChineseOnly(safeLocalStorage()));
  const chineseOnlyRef = useRef(chineseOnly);
  const [saver, setSaver] = useState(false);
  const saverRef = useRef(false);
  const workerRef = useRef<WorkerLike | null>(null);
  const mtRef = useRef<WorkerLike<MtRequest> | null>(null);
  const mtReadyRef = useRef(false);
  /** True while a translation model load is under way, so a reload does not repeat it. */
  const mtBusyRef = useRef(false);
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

  /**
   * While the app speaks, the mic's audio is dropped so its own voice is not
   * transcribed; speech already under way is finished off first.
   */
  const flushForOutput = useCallback((): void => {
    if (captureRef.current) {
      workerRef.current?.postMessage({ type: 'flush' });
    }
  }, []);
  const speech = useSpeechOutput(deps.speech, { onOutputStart: flushForOutput });
  const { speak, isOutputActive, unlock: unlockAudio } = speech;
  const readAloudRef = useRef(speech.readAloud);
  useEffect(() => {
    readAloudRef.current = speech.readAloud;
  }, [speech.readAloud]);
  /** The owner's lines still being translated, to read aloud in this language when done. */
  const autoReadRef = useRef(new Map<number, SpokenLanguage>());
  const { voiceFor } = speech;
  const canRead = useCallback(
    (row: Row): boolean => {
      const output = readable(row);
      return output !== null && voiceFor(output.language) !== null;
    },
    [voiceFor],
  );
  const readRow = useCallback(
    (row: Row): void => {
      const output = readable(row);
      if (output) {
        speak(row.id, output.text, output.language);
      }
    },
    [speak],
  );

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
    if (!clearArmed) {
      return;
    }
    const timer = setTimeout(() => {
      setClearArmed(false);
    }, CLEAR_CONFIRM_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [clearArmed]);

  const { stop: stopReading } = speech;
  const clearTranscript = useCallback((): void => {
    setClearArmed(false);
    // Lines still waiting for their Chinese are not read aloud once gone.
    autoReadRef.current.clear();
    stopReading();
    dispatch({ type: 'clear' });
  }, [stopReading]);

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
   * Adds a transcript row, translated as `planRow` decides.
   */
  const addRow = useCallback(
    (text: string, utterance: UtteranceMessage | null, typed: TypedText | null = null): void => {
      if (utterance) {
        partialMtIdRef.current = null; // a translation still running is for replaced words
      }
      const id = nextIdRef.current++;
      const plan = planRow(utterance, typed?.language ?? 'en', {
        owner: typingLanguage(localeRef.current),
        myEnglish: myEnglishRef.current,
        myChinese: myChineseRef.current,
        readsIn: localeRef.current === 'zh-Hant' ? 'cantonese' : 'mandarin',
      });
      const { toChinese, large } = plan;
      const textLang = utterance ? (utterance.lang === 'en' ? 'en' : 'zh') : (typed?.lang ?? 'en');
      const canTranslate = mtReadyRef.current && text.length <= MAX_SOURCE_LENGTH;
      const translation: Translation = !plan.translate
        ? { status: 'none' }
        : canTranslate
          ? { status: 'pending' }
          : { status: 'unavailable' };
      dispatch({
        type: 'row',
        row: { id, utterance, text, textLang, toChinese, large, translation },
      });
      if (translation.status !== 'pending') {
        return;
      }
      if (large) {
        autoReadRef.current.set(id, toChinese ?? 'en');
      }
      if (toChinese === null) {
        mtRef.current?.postMessage({
          type: 'translate',
          id,
          text: prepareForTranslation(text, utterance?.lang ?? null),
          direction: 'zh-en',
        });
      } else {
        mtRef.current?.postMessage({
          type: 'translate',
          id,
          text,
          direction: 'en-zh',
          target: toChinese,
        });
      }
    },
    [],
  );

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
    mtBusyRef.current = true;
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
          mtBusyRef.current = false;
          dispatch({ type: 'mtReady', ready: message });
          if (myEnglishRef.current !== 'off') {
            mt.postMessage({ type: 'prepare', direction: 'en-zh' });
          }
          break;
        case 'translation': {
          dispatch({
            type: 'translation',
            id: message.id,
            translation: { status: 'done', text: message.text, ms: message.ms },
          });
          const language = autoReadRef.current.get(message.id);
          autoReadRef.current.delete(message.id);
          if (language !== undefined && readAloudRef.current) {
            speak(message.id, message.text, language);
          }
          break;
        }
        case 'skipped':
          autoReadRef.current.delete(message.id);
          dispatch({ type: 'translation', id: message.id, translation: { status: 'skipped' } });
          break;
        case 'error':
          if (message.id === undefined) {
            mtBusyRef.current = false;
            dispatch({
              type: 'mtFailed',
              message: textRef.current.translationError(message.message),
            });
          } else {
            autoReadRef.current.delete(message.id);
            dispatch({ type: 'translation', id: message.id, translation: { status: 'failed' } });
          }
          break;
      }
    };
    mt.onerror = (event): void => {
      mtReadyRef.current = false;
      mtBusyRef.current = false;
      const text = textRef.current;
      dispatch({
        type: 'mtFailed',
        message: text.translationError(event.message || text.translationWorkerCrashed),
      });
    };
    mt.postMessage({ type: 'init', baseUrl: deps.mtBaseUrl });
  }, [deps, speak]);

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
      const text = textRef.current;
      dispatch({
        type: 'crashed',
        message: text.engineStopped(event.message || text.engineWorkerCrashed),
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
    if (!mtReadyRef.current && !mtBusyRef.current) {
      startMtWorker();
    }
  }, [deps, addRow, showPartial, startMtWorker]);

  // A returning visitor's models are on the device: load them straight away
  // instead of asking. A first visit waits for a tap before the big download.
  useEffect(() => {
    const check = deps.hasCachedModels;
    if (!check) {
      return;
    }
    let cancelled = false;
    void check()
      .catch(() => false)
      .then((cached) => {
        if (cancelled) {
          return;
        }
        setCachedAtStart(cached);
        if (cached) {
          loadModels();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deps, loadModels]);

  const stop = useCallback(async (): Promise<void> => {
    const capture = captureRef.current;
    captureRef.current = null;
    try {
      await capture?.stop();
    } catch (error) {
      dispatch({ type: 'error', message: textRef.current.microphoneError(errorMessage(error)) });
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
    unlockAudio();
    dispatch({ type: 'starting' });
    let capture: CaptureHandle | null = null;
    const onEnded = (reason: string): void => {
      if (captureRef.current === capture && capture !== null) {
        dispatch({ type: 'error', message: textRef.current.microphoneError(reason) });
        void stop();
      }
    };
    try {
      capture = await deps.startCapture(
        (samples) => {
          if (isOutputActive()) {
            return; // the app's own voice
          }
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
        dispatch({ type: 'error', message: textRef.current.microphoneError(errorMessage(error)) });
      }
    } finally {
      startingRef.current = false;
    }
  }, [deps, stop, isOutputActive, unlockAudio]);

  const submitTyped = useCallback(
    (event: SyntheticEvent): void => {
      event.preventDefault();
      const text = typed.trim().slice(0, MAX_SOURCE_LENGTH);
      unlockAudio();
      if (text !== '') {
        addRow(text, null, typingBox);
        setTyped('');
      }
    },
    [typed, typingBox, addRow, unlockAudio],
  );

  /** Takes effect from the next line; picking a language loads its model now. */
  const changeMyChinese = useCallback((next: boolean): void => {
    myChineseRef.current = next;
    setMyChinese(next);
    saveMyChinese(safeLocalStorage(), next);
  }, []);

  const changeMyEnglish = useCallback((next: MyEnglish): void => {
    myEnglishRef.current = next;
    setMyEnglish(next);
    saveMyEnglish(safeLocalStorage(), next);
    if (next !== 'off' && mtReadyRef.current) {
      mtRef.current?.postMessage({ type: 'prepare', direction: 'en-zh' });
    }
  }, []);

  /**
   * The engine fixes its language when it starts, so a change made once it is
   * loaded restarts it (from the cache, a few seconds). Not offered while
   * loading or listening.
   */
  const changeChineseOnly = useCallback(
    (next: boolean): void => {
      chineseOnlyRef.current = next;
      setChineseOnly(next);
      saveChineseOnly(safeLocalStorage(), next);
      if (workerRef.current !== null) {
        loadModels();
      }
    },
    [loadModels],
  );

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
  const busy =
    state.status === 'loading' || state.status === 'starting' || state.status === 'listening';
  const showSetup = state.status === 'idle' && cachedAtStart !== null;
  const showLoading = state.status === 'loading' || state.mtStatus === 'loading';

  return (
    <div className="translator">
      <header className="topbar">
        <h1>{t.appTitle}</h1>
        {!online && (
          <p role="status" className="chip offline">
            {t.offline}
          </p>
        )}
        {state.rows.length > 0 &&
          (clearArmed ? (
            <button type="button" className="confirm-clear" onClick={clearTranscript}>
              <TrashIcon />
              {t.confirmClear}
            </button>
          ) : (
            <button
              type="button"
              className="icon-button"
              aria-label={t.clearTranscript}
              title={t.clearTranscript}
              onClick={() => {
                setClearArmed(true);
              }}
            >
              <TrashIcon />
            </button>
          ))}
        <button
          type="button"
          className="icon-button"
          aria-label={t.settings}
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
          onClick={() => {
            setSettingsOpen(true);
          }}
        >
          <GearIcon />
        </button>
      </header>

      <main className="spike-feed">
        {previousCrashSec !== null && (
          <p className="notice warning">{t.previousCrash(t.duration(previousCrashSec))}</p>
        )}
        {lastError !== undefined && (
          <p role="alert" className="notice error">
            {lastError}
          </p>
        )}
        {speech.error !== null && (
          <p role="alert" className="notice error">
            {t.voiceError(speech.error)}
          </p>
        )}

        {state.status === 'idle' && cachedAtStart === null && (
          <div className="card">
            <p className="card-hint">{t.preparing}</p>
          </div>
        )}
        {showSetup &&
          (cachedAtStart || state.attempted ? (
            <div className="card">
              <button type="button" className="primary" onClick={loadModels}>
                {t.reloadModels}
              </button>
            </div>
          ) : (
            <div className="card setup">
              <h2>{t.setupTitle}</h2>
              <p>{t.firstLoadHint}</p>
              <p className="card-hint">{t.privacyHint}</p>
              <button type="button" className="primary" onClick={loadModels}>
                {t.loadModels}
              </button>
            </div>
          ))}

        {showLoading && (
          <div className="card loading">
            {state.status === 'loading' && (
              <>
                <div
                  role="progressbar"
                  aria-label={t.speechModelDownload}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(percent)}
                  className="bar"
                >
                  <div className="fill" style={{ width: `${percent.toFixed(1)}%` }} />
                </div>
                <p>
                  {progress === null
                    ? t.preparing
                    : progress.stage === 'download'
                      ? t.speechModelProgress(megabytes(progress.loaded), megabytes(progress.total))
                      : t.startingEngine}
                </p>
              </>
            )}
            {state.mtStatus === 'loading' && (
              <p className="card-hint">
                {mtProgress
                  ? t.translationModelProgress(
                      megabytes(mtProgress.loaded),
                      megabytes(mtProgress.total),
                    )
                  : t.translationModelStarting}
              </p>
            )}
          </div>
        )}
        {state.mtStatus === 'failed' && (
          <p className="notice">
            {t.translationUnavailable}{' '}
            <button type="button" className="link" onClick={startMtWorker}>
              {t.retry}
            </button>
          </p>
        )}

        {state.rows.length === 0 && !state.partial && ready !== null && (
          <p className="empty">{t.emptyFeed}</p>
        )}
        {state.partial && (
          <div className="partial">
            <span className="badge">{t.stillTalking}</span>
            <span className="text" lang={state.partial.lang === 'en' ? 'en' : 'zh'}>
              {state.partial.text}
            </span>
            {state.partial.english !== null && (
              <span className="english">{state.partial.english}</span>
            )}
          </div>
        )}
        <ol className="transcript" aria-label={t.transcript} ref={transcriptRef}>
          {state.rows.map((row) => (
            <TranscriptRow
              key={row.id}
              row={row}
              showTimings={showTimings}
              canRead={canRead(row)}
              reading={speech.reading?.key === row.id ? speech.reading.phase : null}
              onRead={readRow}
              onStopReading={speech.stop}
            />
          ))}
        </ol>
        {state.trimmed && <p className="empty">{t.trimmed(String(MAX_ROWS))}</p>}
      </main>

      <footer className="dock">
        <form className="try" onSubmit={submitTyped}>
          <label htmlFor="typed-text" className="visually-hidden">
            {typingBox.language === 'en' ? t.typeEnglish : t.typeChinese}
          </label>
          <input
            id="typed-text"
            type="text"
            lang={typingBox.lang}
            autoComplete="off"
            enterKeyHint="send"
            placeholder={typingBox.language === 'en' ? t.typeEnglish : t.typeChinese}
            value={typed}
            maxLength={MAX_SOURCE_LENGTH}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
          <button
            type="submit"
            className="icon-button send"
            aria-label={typingBox.language === 'en' ? t.showInChinese : t.showInEnglish}
            disabled={state.mtStatus !== 'ready' || typed.trim() === ''}
          >
            <SendIcon />
          </button>
        </form>
        {reverseProgress && (
          <p className="dock-hint">
            {t.chineseOutputProgress(
              megabytes(reverseProgress.loaded),
              megabytes(reverseProgress.total),
            )}
          </p>
        )}
        {listening && (
          <p className={state.speaking ? 'dock-hint live speaking' : 'dock-hint live'}>
            <span className="dot" aria-hidden="true" />
            {t.duration(listeningSec)} · {state.speaking ? t.hearingSpeech : t.waitingForSpeech}
          </p>
        )}
        {listening ? (
          <button type="button" className="mic stop" onClick={() => void stop()}>
            <StopIcon />
            {t.stop}
          </button>
        ) : (
          <button
            type="button"
            className="mic"
            onClick={() => void start()}
            disabled={state.status !== 'ready'}
          >
            <MicIcon />
            {state.status === 'starting' ? t.starting : t.startListening}
          </button>
        )}
      </footer>

      <SettingsSheet open={settingsOpen} onClose={closeSettings}>
        {onLocaleChange && (
          <SettingsSection title={t.interfaceLanguage}>
            <div className="setting-row">
              <LanguageSwitch locale={locale} onChange={onLocaleChange} />
            </div>
          </SettingsSection>
        )}

        <SettingsSection title={t.sectionTranslation}>
          {typingBox.language === 'zh' ? (
            <ToggleSetting
              label={t.showMyChinese}
              detail={t.showMyChineseDetail}
              checked={myChinese}
              onChange={changeMyChinese}
            />
          ) : (
            <label className="setting-row column">
              <span className="setting-text">
                <span className="setting-label" id={myEnglishLabelId}>
                  {t.translateMyEnglish}
                </span>
                {myEnglish !== 'off' && chineseOnly && (
                  <span className="setting-detail">{t.chineseOnlyBlocksEnglish}</span>
                )}
                {myEnglish === 'cantonese' && (
                  <span className="setting-detail">{t.cantoneseHint}</span>
                )}
              </span>
              <select
                aria-labelledby={myEnglishLabelId}
                value={myEnglish}
                onChange={(event) => {
                  const value = event.target.value;
                  changeMyEnglish(value === 'mandarin' || value === 'cantonese' ? value : 'off');
                }}
              >
                <option value="off">{t.myEnglishOff}</option>
                <option value="mandarin">{t.myEnglishMandarin}</option>
                <option value="cantonese">{t.myEnglishCantonese}</option>
              </select>
            </label>
          )}
        </SettingsSection>

        <SettingsSection title={t.sectionListening}>
          <ToggleSetting
            label={t.chineseOnly}
            detail={t.chineseOnlyDetail}
            note={listening ? t.listeningLocked : undefined}
            checked={chineseOnly}
            disabled={busy}
            onChange={changeChineseOnly}
          />
          <ToggleSetting
            label={t.batterySaver}
            detail={t.batterySaverDetail}
            checked={saver}
            onChange={changeSaver}
          />
        </SettingsSection>

        {deps.speech && (
          <SettingsSection title={t.sectionVoices}>
            <VoiceSettings speech={speech} myEnglish={myEnglish} owner={typingBox.language} />
          </SettingsSection>
        )}

        <SettingsSection title={t.sectionDiagnostics}>
          <div className="setting-row column">
            <p className="setting-detail">{t.privacyHint}</p>
            {state.mtStatus === 'ready' && <p className="setting-detail">{t.translationReady}</p>}
            {ready && (
              <dl className="stats">
                <dt>{t.statModelLoad}</dt>
                <dd>{t.modelLoadTime((ready.loadMs / 1000).toFixed(1), ready.fromCache)}</dd>
                <dt>{t.statEngineMemory}</dt>
                <dd>{megabytes(ready.heapBytes)} MB</dd>
                <dt>{t.statListening}</dt>
                <dd>{t.duration(listeningSec)}</dd>
                <dt>{t.statUtterances}</dt>
                <dd>{summary.count}</dd>
                <dt>{t.statSpeed}</dt>
                <dd>
                  {summary.count === 0
                    ? t.notApplicable
                    : t.rtfSummary(
                        summary.meanRtf.toFixed(2),
                        summary.worstRtf.toFixed(2),
                        summary.passesGate,
                      )}
                </dd>
                <dt>{t.statTranslation}</dt>
                <dd>
                  {mtStats.done === 0
                    ? t.notApplicable
                    : t.translationSummary(
                        String(mtStats.done),
                        String(Math.round(mtStats.meanMs)),
                      )}
                </dd>
              </dl>
            )}
          </div>
          <ToggleSetting label={t.showTimings} checked={showTimings} onChange={setShowTimings} />
          {(ready !== null || state.mtReady !== null) && (
            <div className="setting-row column">
              <button type="button" className="secondary" onClick={() => void copyReport()}>
                {copied === 'yes' ? t.reportCopied : t.copyReport}
              </button>
              {copied === 'failed' && (
                <textarea
                  className="report"
                  readOnly
                  aria-label={t.report}
                  value={reportText}
                  rows={12}
                />
              )}
            </div>
          )}
          <p className="version">{t.version(__APP_VERSION__)}</p>
        </SettingsSection>
      </SettingsSheet>
    </div>
  );
}
