import { moRecording } from '../../ai/moVoice';
import { decodeAudio } from '../../tts/decode';
import { timeStretch } from '../../tts/stretch';
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type SyntheticEvent,
  type JSX,
} from 'react';
import { Mo } from '../talk/Mo';
import { jawTrack, type Track } from '../talk/useMo';
import { deliveryFor, speakerId } from '../clips/cast';
import { useSettings } from '../../app/settings';
import { needsTranslation, type LanguageCode } from '../../asr/language';
import type { UtteranceMessage } from '../../asr/types';
import type { CaptureHandle, CaptureOptions } from '../../audio/capture';
import { useLocale, useMessages } from '../../i18n/context';
import { typingLanguage, type Locale } from '../../i18n/locale';
import type { Messages } from '../../i18n/messages';
import {
  readChineseOnly,
  readMyChinese,
  readMyEnglish,
  saveChineseOnly,
  saveMyChinese,
  saveMyEnglish,
  resolveMyEnglish,
  type MyEnglishChoice,
} from '../../lib/preferences';
import { safeLocalStorage, SessionMarker } from '../../lib/sessionMarker';
import { parseMtResponse, parseWorkerResponse } from '../../lib/validate';
import { Turns } from './turns';
import { Phrase } from './Phrase';
import type { SpokenLanguage } from '../../tts/voices';
import { targetLang } from '../../mt/target';
import { MAX_SOURCE_LENGTH, type MtRequest } from '../../mt/types';
import { timingSummary, translationStats } from './sessionStats';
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
import { chineseTarget, textOffsetAt } from './lookup';
import { useHongKong } from '../words/useHongKong';
import type { ReadingKind } from '../words/reading';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { ReadingLine } from './ReadingLine';
import { readingWords, type ReadingWord } from './readings';
import { useOnlineStatus } from './useOnlineStatus';
import { useSpeechOutput, type Reading, type SpeechDeps } from './useSpeechOutput';
import { planRow } from './rowPlan';
import { VoiceSettings } from './VoiceSettings';
import { INITIAL, MAX_ROWS, reducer, type Row, type Translation, type TypedText } from './state';
import type { WorkerLike } from './workerLike';
import type { LookupRequest } from '../words/TranslatorLookup';
import type { VoiceApi } from '../words/voiceContext';

export type { WorkerLike } from './workerLike';

/** The word sheet, loaded on the first tap on a Chinese line. */
const TranslatorLookup = lazy(() => import('../words/TranslatorLookup'));

/** The read-aloud key for words spoken from the word sheet; never a row's id. */
const LOOKUP_KEY = -1;
export { MAX_ROWS } from './state';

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
  /**
   * The dictionary, for pinyin or Jyutping under Chinese lines. Loaded on the
   * first Chinese line; left out, lines have no readings.
   */
  dictionary?: () => Promise<Dictionary>;
}

const MB = 1048576;
/** How long the clear button waits for its second tap. */
export const CLEAR_CONFIRM_MS = 3000;
/** How long a copy button shows that it worked (or did not). */
const COPIED_MS = 1500;

function megabytes(bytes: number): string {
  return String(Math.round(bytes / MB));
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

/** What a transcript line needs to show readings under its Chinese. */
interface RowReadings {
  words: (text: string, kind: ReadingKind) => ReadingWord[];
  toneColours: boolean;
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
  onRetry,
  onChinese,
  canChinese,
  castReady,
  onStopReading,
  convert,
  onLookup,
  readings,
}: {
  row: Row;
  showTimings: boolean;
  /** True if a stored voice can read this line's output aloud. */
  canRead: boolean;
  /** Set while this line is being read. */
  reading: Reading['phase'] | null;
  onRead: (row: Row) => void;
  onRetry: (row: Row) => void;
  onChinese: (row: Row, speed: number, sid?: number) => void;
  canChinese: boolean;
  castReady: boolean;
  onStopReading: () => void;
  /** Simplified → traditional for heard Chinese, when the learner reads traditional. */
  convert: ((text: string) => string) | null;
  /** A tap on Chinese text: look up the word under it. */
  onLookup: (event: ReactMouseEvent<HTMLLIElement>) => void;
  /** Pinyin or Jyutping for Chinese lines; null when off or not loaded yet. */
  readings: RowReadings | null;
}): JSX.Element {
  const t = useMessages();
  const { utterance, textLang, toChinese, large, translation } = row;
  const text = convert && textLang.startsWith('zh') ? convert(row.text) : row.text;
  const outputLang = toChinese === null ? 'en' : targetLang(toChinese);
  const copyable = translatedText(row);
  const heardKind: ReadingKind = utterance?.lang === 'yue' ? 'jyutping' : 'pinyin';
  const readingsOf = (chinese: string, kind: ReadingKind): JSX.Element | null =>
    readings && (
      <ReadingLine
        words={readings.words(chinese, kind)}
        kind={kind}
        toneColours={readings.toneColours}
        label={t.readingsLabel}
      />
    );
  const sourceReadings = textLang.startsWith('zh') ? readingsOf(text, heardKind) : null;
  const outputReadings =
    toChinese !== null && translation.status === 'done'
      ? readingsOf(translation.text, toChinese === 'cantonese' ? 'jyutping' : 'pinyin')
      : null;
  return (
    <li onClick={onLookup}>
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
          {outputReadings}
          <span className="source" lang={textLang}>
            {text}
          </span>
          {sourceReadings}
        </>
      ) : (
        <>
          <span className="text" lang={textLang}>
            {text}
          </span>
          {sourceReadings}
          <TranslationLine translation={translation} lang={outputLang} />
          {outputReadings}
        </>
      )}
      {translation.status === 'done' ? (
        <Phrase
          chinese={toChinese ? translation.text : text}
          english={toChinese ? text : translation.text}
          cantonese={toChinese === 'cantonese' || utterance?.lang === 'yue'}
          castReady={castReady}
          written={toChinese === 'cantonese'}
          readings={readings}
          play={
            canChinese
              ? (speed, sid) => {
                  onChinese(row, speed, sid);
                }
              : null
          }
        />
      ) : (
        translation.status !== 'pending' &&
        translation.status !== 'none' && (
          <button
            type="button"
            className="turn-retry"
            onClick={() => {
              onRetry(row);
            }}
          >
            {t.retry}
          </button>
        )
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
 * The value of `load`, called once when it is first given; null until it
 * resolves, and if it fails (lines then have no readings).
 */
function useLazy<T>(load: (() => Promise<T>) | undefined): T | null {
  const [value, setValue] = useState<T | null>(null);
  const startedRef = useRef(false);
  useEffect(() => {
    if (!load || startedRef.current) {
      return;
    }
    startedRef.current = true;
    load().then(setValue, () => undefined);
  }, [load]);
  return value;
}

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
    const han = typed.match(/\p{Script=Han}/gu)?.length ?? 0;
    const latin = typed.match(/[a-z]/gi)?.length ?? 0;
    const language =
      !han && !latin
        ? typingLanguage(locale)
        : han > latin || (han === latin && /^[^a-z]*\p{Script=Han}/iu.test(typed))
          ? 'zh'
          : 'en';
    return { language, lang: language === 'en' ? 'en' : locale === 'en' ? 'zh-Hans' : locale };
  }, [locale, typed]);
  const [myEnglishChoice, setMyEnglishChoice] = useState(() => readMyEnglish(safeLocalStorage()));
  const track = useSettings((settings) => settings.track);
  /** Where spoken English goes: the choice, or the learning track by default. */
  const myEnglish = resolveMyEnglish(myEnglishChoice, track);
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
  const turns = useRef(new Turns());
  const turnTarget = useRef<typeof myEnglish | null>(null);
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
  const [jaw, setJaw] = useState<Track | null>(null);
  const speech = useSpeechOutput(deps.speech, {
    onOutputStart: flushForOutput,
    onAudio: (_key, samples, sampleRate) => {
      setJaw(jawTrack({ kind: 'audio', samples, sampleRate, startedAt: performance.now() }, ''));
    },
  });
  const { speak, playAudio, isOutputActive, unlock: unlockAudio } = speech;
  const playLocalLine = useCallback(
    (key: number, file: string, speed: number, live: () => void) => {
      playAudio(
        key,
        async () => {
          const response = await fetch(file);
          if (!response.ok) throw new Error('Missing voice recording');
          const sampleRate = 24000;
          const samples = await decodeAudio(await response.arrayBuffer(), sampleRate);
          if (!samples.length) throw new Error('Empty recording');
          return { samples: timeStretch(samples, sampleRate, speed), sampleRate };
        },
        live,
      );
    },
    [playAudio],
  );
  const readAsMo = useCallback(
    (key: number, text: string, language: SpokenLanguage, speed = 1) => {
      if (language !== 'mandarin') {
        speak(key, text, language, speed);
        return;
      }
      const [pace, pitch] = deliveryFor('mo');
      const live = () => {
        speak(key, text, language, speed * pace, pitch, speakerId('mo'));
      };
      const file = moRecording(text);
      if (!file) {
        live();
        return;
      }
      playLocalLine(key, file, speed, live);
    },
    [speak, playLocalLine],
  );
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
        readAsMo(row.id, output.text, output.language);
      }
    },
    [readAsMo],
  );

  const readChinese = useCallback(
    (row: Row, speed: number, sid?: number) => {
      if (row.translation.status !== 'done') return;
      unlockAudio();
      if (sid !== undefined) {
        speak(row.id, row.toChinese ? row.translation.text : row.text, 'mandarin', speed, 1, sid);
        return;
      }
      readAsMo(
        row.id,
        row.toChinese ? row.translation.text : row.text,
        row.toChinese ?? (row.utterance?.lang === 'yue' ? 'cantonese' : 'mandarin'),
        speed,
      );
    },
    [readAsMo, unlockAudio, speak],
  );

  // Tap-to-learn: a tap on Chinese in a line opens the word sheet, in the
  // script the learner reads.
  const traditional = useSettings((settings) => settings.script === 'traditional');
  const convert = useHongKong(traditional);
  const [lookup, setLookup] = useState<LookupRequest | null>(null);

  // Readings under Chinese lines, for an English speaker learning Chinese. The
  // dictionary loads with the first Chinese line, not before.
  const romanisation = useSettings((settings) => settings.romanisation);
  const toneColours = useSettings((settings) => settings.toneColours);
  const wantsReadings =
    deps.dictionary !== undefined &&
    typingLanguage(locale) === 'en' &&
    romanisation !== 'never' &&
    state.rows.some((row) => row.textLang.startsWith('zh') || row.toChinese !== null);
  const dictionary = useLazy(wantsReadings ? deps.dictionary : undefined);
  const rowReadings = useMemo<RowReadings | null>(
    () =>
      dictionary && romanisation !== 'never' && typingLanguage(locale) === 'en'
        ? {
            words: (text, kind) => readingWords(text, dictionary, kind),
            toneColours,
          }
        : null,
    [dictionary, romanisation, locale, toneColours],
  );
  const onLookup = useCallback((event: ReactMouseEvent<HTMLLIElement>): void => {
    const element = chineseTarget(event.target, event.currentTarget);
    if (!element) {
      return;
    }
    const text = element.textContent;
    if (!/\p{Script=Han}/u.test(text)) {
      return;
    }
    setLookup({ text, offset: textOffsetAt(element, event.clientX, event.clientY) });
  }, []);
  const { stop: stopSpeech, reading: speechReading } = speech;
  const lookupVoice = useMemo<VoiceApi>(
    () => ({
      canSpeak: (language) => voiceFor(language) !== null,
      // The translator reads with its own voice, already loaded.
      hasRecording: () => false,
      castReady: speech.voices.some((v) => v.voice.id === 'zh-cast' && v.status.state === 'stored'),
      speak: (text, language, rate, _end, _start, _reading, pitch, sid, recording) => {
        unlockAudio();
        const live = () => {
          speak(LOOKUP_KEY, text, language, rate, pitch, sid);
        };
        if (typeof recording === 'string') playLocalLine(LOOKUP_KEY, recording, rate ?? 1, live);
        else live();
      },
      stop: stopSpeech,
      speaking: speechReading?.key === LOOKUP_KEY,
    }),
    [speech.voices, voiceFor, unlockAudio, speak, playLocalLine, stopSpeech, speechReading],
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
    turns.current.clear();
    turnTarget.current = null;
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
        turns.current.update(null);
      }
      const id = nextIdRef.current++;
      const plan = planRow(utterance, typed?.language ?? 'en', {
        owner: typingLanguage(localeRef.current),
        myEnglish: (utterance && turnTarget.current) || myEnglishRef.current,
        myChinese: myChineseRef.current,
        readsIn:
          ((utterance && turnTarget.current) || myEnglishRef.current) === 'cantonese'
            ? 'cantonese'
            : 'mandarin',
      });
      if (utterance) turnTarget.current = null;
      const { toChinese, large } = plan;
      const textLang = utterance ? (utterance.lang === 'en' ? 'en' : 'zh') : (typed?.lang ?? 'en');
      const translation: Translation = !plan.translate
        ? { status: 'none' }
        : mtReadyRef.current || mtBusyRef.current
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
      turns.current.add({
        id,
        text,
        lang: utterance?.lang ?? typed?.language ?? 'en',
        target: toChinese,
      });
    },
    [],
  );

  const showPartial = useCallback((text: string, lang: LanguageCode): void => {
    const valid = lang === 'en' || needsTranslation(lang);
    dispatch({ type: 'partial', text: valid ? text : '', lang });
    if (!text || !valid) {
      turns.current.update(null);
      turnTarget.current = null;
      return;
    }
    turnTarget.current ??= myEnglishRef.current;
    const target = turnTarget.current;
    turns.current.update(
      lang === 'en' && target === 'off'
        ? null
        : {
            id: nextIdRef.current++,
            text,
            lang,
            target: lang === 'en' && target !== 'off' ? target : null,
          },
    );
  }, []);

  const startMtWorker = useCallback((): void => {
    mtRef.current?.terminate();
    mtReadyRef.current = false;
    mtBusyRef.current = true;
    const mt = deps.createMtWorker();
    mtRef.current = mt;
    mt.onmessage = (event): void => {
      if (mtRef.current !== mt) return;
      const raw = parseMtResponse(event.data);
      if (!raw) return;
      const message = turns.current.receive(raw, (text) => {
        dispatch({ type: 'partialTranslation', text });
      });
      if (!message) return;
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
          turns.current.ready((request) => {
            mt.postMessage(request);
          });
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
            readAsMo(message.id, message.text, language);
          }
          break;
        }
        case 'skipped':
          autoReadRef.current.delete(message.id);
          dispatch({ type: 'translation', id: message.id, translation: { status: 'skipped' } });
          break;
        case 'error':
          if (message.id === undefined) {
            turns.current.reset();
            autoReadRef.current.clear();
            mtReadyRef.current = false;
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
      if (mtRef.current !== mt) return;
      turns.current.reset();
      autoReadRef.current.clear();
      mtReadyRef.current = false;
      mtBusyRef.current = false;
      const text = textRef.current;
      dispatch({
        type: 'mtFailed',
        message: text.translationError(event.message || text.translationWorkerCrashed),
      });
    };
    mt.postMessage({ type: 'init', baseUrl: deps.mtBaseUrl });
  }, [deps, readAsMo]);

  const retryRow = useCallback(
    (row: Row) => {
      if (!mtReadyRef.current && !mtBusyRef.current) startMtWorker();
      dispatch({ type: 'translation', id: row.id, translation: { status: 'pending' } });
      turns.current.add({
        id: row.id,
        text: row.text,
        lang: row.utterance?.lang ?? (row.toChinese ? 'en' : 'zh'),
        target: row.toChinese,
      });
    },
    [startMtWorker],
  );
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
        case 'flushed':
          showPartial('', 'unknown');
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

  const changeMyEnglish = useCallback((next: MyEnglishChoice): void => {
    setMyEnglishChoice(next);
    saveMyEnglish(safeLocalStorage(), next);
  }, []);

  // Takes effect from the next line; a Chinese target loads its model now.
  useEffect(() => {
    myEnglishRef.current = myEnglish;
    if (myEnglish !== 'off' && mtReadyRef.current) {
      mtRef.current?.postMessage({ type: 'prepare', direction: 'en-zh' });
    }
  }, [myEnglish]);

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

  /** Where spoken English goes, shown under the typing box; opens the settings. */
  const englishRoute =
    typingBox.language !== 'en'
      ? null
      : chineseOnly
        ? t.englishRouteBlocked
        : myEnglish === 'off'
          ? t.englishRouteOff
          : t.englishRoute(myEnglish === 'cantonese' ? t.cantoneseName : t.mandarinName);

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
      <div className="pair-bar">
        <span>{locale === 'en' ? 'English ↔' : locale === 'zh-Hans' ? '英语 ↔' : '英語 ↔'}</span>
        <select
          aria-label={t.sectionTranslation}
          value={myEnglish}
          onChange={(event) => {
            changeMyEnglish(event.target.value === 'cantonese' ? 'cantonese' : 'mandarin');
            if (chineseOnly && !busy) changeChineseOnly(false);
          }}
        >
          {myEnglish === 'off' && <option value="off">{t.myEnglishOff}</option>}
          <option value="mandarin">{t.mandarinName} · 中文</option>
          <option value="cantonese">{t.cantoneseName} · 粵語</option>
        </select>
        {chineseOnly && <span>{t.chineseOnly}</span>}
        {deps.speech && (
          <a
            className="mo-translator"
            href={import.meta.env.BASE_URL + 'talk/free'}
            aria-label={locale === 'en' ? 'Chat with Mo' : '和小墨聊天'}
            title={locale === 'en' ? 'Chat with Mo' : '和小墨聊天'}
          >
            <Mo
              track={speech.reading?.phase === 'playing' ? jaw : null}
              listening={state.speaking}
            />
          </a>
        )}
      </div>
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
              {convert && state.partial.lang !== 'en'
                ? convert(state.partial.text)
                : state.partial.text}
            </span>
            {state.partial.translation !== null && (
              <span className="english" lang={state.partial.lang === 'en' ? 'zh' : 'en'}>
                {state.partial.translation}
              </span>
            )}
          </div>
        )}
        <ol
          className="transcript"
          aria-live="polite"
          aria-relevant="additions text"
          aria-label={t.transcript}
          ref={transcriptRef}
        >
          {state.rows.map((row) => (
            <TranscriptRow
              key={row.id}
              row={row}
              showTimings={showTimings}
              canRead={canRead(row)}
              reading={speech.reading?.key === row.id ? speech.reading.phase : null}
              onRead={readRow}
              onRetry={retryRow}
              castReady={speech.voices.some(
                (v) => v.voice.id === 'zh-cast' && v.status.state === 'stored',
              )}
              canChinese={
                voiceFor(
                  row.toChinese ?? (row.utterance?.lang === 'yue' ? 'cantonese' : 'mandarin'),
                ) !== null
              }
              onChinese={readChinese}
              onStopReading={speech.stop}
              convert={convert}
              onLookup={onLookup}
              readings={rowReadings}
            />
          ))}
        </ol>
        {state.trimmed && <p className="empty">{t.trimmed(String(MAX_ROWS))}</p>}
      </main>

      <footer className="dock" data-setup={showSetup || undefined}>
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
            placeholder={
              locale === 'en'
                ? 'Type or paste English or Chinese'
                : locale === 'zh-Hant'
                  ? '輸入或貼上中文或英文'
                  : '输入或粘贴中文或英文'
            }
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
        {(listening || englishRoute !== null) && (
          <div className="dock-status">
            {listening && (
              <p className={state.speaking ? 'dock-hint live speaking' : 'dock-hint live'}>
                <span className="dot" aria-hidden="true" />
                {t.duration(listeningSec)} · {state.speaking ? t.hearingSpeech : t.waitingForSpeech}
              </p>
            )}
            {englishRoute !== null && (
              <button
                type="button"
                className="route-chip"
                data-repeated={(!chineseOnly && myEnglish !== 'off') || undefined}
                aria-haspopup="dialog"
                onClick={() => {
                  setSettingsOpen(true);
                }}
              >
                {englishRoute}
              </button>
            )}
          </div>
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
                {myEnglishChoice === 'track' && (
                  <span className="setting-detail">{t.myEnglishTrackDetail}</span>
                )}
                {myEnglish === 'cantonese' && (
                  <span className="setting-detail">{t.cantoneseHint}</span>
                )}
              </span>
              <select
                aria-labelledby={myEnglishLabelId}
                value={myEnglishChoice}
                onChange={(event) => {
                  const value = event.target.value;
                  changeMyEnglish(
                    value === 'mandarin' || value === 'cantonese' || value === 'off'
                      ? value
                      : 'track',
                  );
                }}
              >
                <option value="track">
                  {t.myEnglishTrack(track === 'cantonese' ? t.cantoneseName : t.mandarinName)}
                </option>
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
            <VoiceSettings speech={speech} myEnglish={myEnglish} owner={typingLanguage(locale)} />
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
      {lookup && (
        <Suspense fallback={null}>
          <TranslatorLookup request={lookup} voice={lookupVoice} />
        </Suspense>
      )}
    </div>
  );
}
