import type { LanguageCode } from '../../asr/language';
import type { ReadyMessage, UtteranceMessage } from '../../asr/types';
import type { ChineseTarget } from '../../mt/target';
import type { MtReadyMessage } from '../../mt/types';
import { EMPTY_STATS, addTranslation, addUtterance, type SessionStats } from './sessionStats';

/**
 * The translator's state and the reducer that changes it, kept apart from the
 * component so that the screen code reads as layout and wiring.
 */

export type Status = 'idle' | 'loading' | 'ready' | 'starting' | 'listening';
export type MtStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** What the typing box takes: English to show in Chinese, or Chinese to show in English. */
export interface TypedText {
  language: 'en' | 'zh';
  /** The `lang` attribute for the typed words. */
  lang: string;
}

export type Translation =
  | { status: 'none' | 'pending' | 'skipped' | 'failed' | 'unavailable' }
  | { status: 'done'; text: string; ms: number };

export interface Row {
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

export interface State {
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
  partial: { text: string; lang: LanguageCode; translation: string | null } | null;
  /** Totals for the whole session, including rows already trimmed. */
  stats: SessionStats;
  /** True once old rows have been dropped from the screen. */
  trimmed: boolean;
  speaking: boolean;
  errors: string[];
  inputSampleRate: number | null;
}

export type Action =
  | { type: 'load' }
  | { type: 'progress'; stage: 'download' | 'init'; loaded: number; total: number }
  | { type: 'ready'; ready: ReadyMessage }
  | { type: 'mtProgress'; loaded: number; total: number }
  | { type: 'reverseProgress'; loaded: number; total: number }
  | { type: 'mtReady'; ready: MtReadyMessage }
  | { type: 'mtFailed'; message: string }
  | { type: 'partial'; text: string; lang: LanguageCode }
  | { type: 'partialTranslation'; text: string }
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

export const INITIAL: State = {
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

function withError(state: State, message: string): string[] {
  return [...state.errors, message].slice(-MAX_ERRORS);
}

export function reducer(state: State, action: Action): State {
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
        rows: state.rows.map((row) =>
          row.translation.status === 'pending'
            ? { ...row, translation: { status: 'failed' } }
            : row,
        ),
        mtProgress: null,
        reverseProgress: null,
        errors: withError(state, action.message),
      };
    case 'partial':
      return {
        ...state,
        partial:
          action.text === '' ? null : { text: action.text, lang: action.lang, translation: null },
      };
    case 'partialTranslation':
      return state.partial
        ? { ...state, partial: { ...state.partial, translation: action.text } }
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
      return { ...state, partial: null, rows: [], trimmed: false };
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
