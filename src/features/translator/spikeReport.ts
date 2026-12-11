import { LANGUAGE_CODES, languageLabel, type LanguageCode } from '../../asr/language';
import { RTF_GATE, type TimingSummary } from '../../asr/metrics';
import type { ReadyMessage } from '../../asr/types';
import type { MyEnglish } from '../../lib/preferences';
import type { MtReadyMessage } from '../../mt/types';
import type { TranslationStats } from './sessionStats';

export interface SpikeSnapshot {
  appVersion: string;
  userAgent: string;
  standalone: boolean;
  crossOriginIsolated: boolean;
  inputSampleRate: number | null;
  /** What the user's own spoken English is translated into. */
  myEnglish: MyEnglish;
  /** Recogniser told the speech is Chinese; labels come from the words. */
  chineseOnly: boolean;
  /** Live previews of unfinished speech are off. */
  batterySaver: boolean;
  ready: ReadyMessage | null;
  listeningSec: number;
  /** Whole-session timing totals, including lines no longer on screen. */
  summary: TimingSummary;
  languages: Partial<Record<LanguageCode, number>>;
  mt: MtReadyMessage | null;
  translations: TranslationStats;
  previousCrashSec: number | null;
  errors: readonly string[];
}

const MB = 1048576;

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  return sec >= 60
    ? `${String(Math.floor(sec / 60))} min ${String(sec % 60)} s`
    : `${String(sec)} s`;
}

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** Plain-text summary of a device test, for pasting back into the project. */
export function buildReport(s: SpikeSnapshot): string {
  const { summary } = s;
  const lines = [
    `Live Translator v${s.appVersion}: device report`,
    `Mode: ${s.standalone ? 'home screen (standalone)' : 'browser tab'}`,
    `Cross-origin isolated: ${s.crossOriginIsolated ? 'yes' : 'no'}`,
    `Mic sample rate: ${s.inputSampleRate === null ? 'n/a' : `${String(s.inputSampleRate)} Hz`}`,
    `Translate my English: ${s.myEnglish}`,
    `Chinese only: ${s.chineseOnly ? 'on' : 'off'}`,
    `Battery saver: ${s.batterySaver ? 'on' : 'off'}`,
    s.ready
      ? `Model load: ${seconds(s.ready.loadMs)} (download ${seconds(s.ready.downloadMs)}, init ${seconds(s.ready.initMs)}, from ${s.ready.fromCache ? 'cache' : 'network'})`
      : 'Model load: not loaded',
  ];
  if (s.ready) {
    lines.push(
      `Engine: sherpa-onnx ${s.ready.version} (single thread)`,
      `WASM heap: ${String(Math.round(s.ready.heapBytes / MB))} MB`,
      `Model files: ${String(Math.round(s.ready.modelBytes / MB))} MB`,
    );
  }
  lines.push(
    `Listening time: ${formatDuration(s.listeningSec)}`,
    `Utterances: ${String(summary.count)} (${summary.audioSec.toFixed(1)} s of speech)`,
    `Mean RTF: ${summary.meanRtf.toFixed(3)}`,
    `Worst RTF: ${summary.worstRtf.toFixed(3)}`,
    `Gate (mean RTF <= ${String(RTF_GATE)}): ${summary.count === 0 ? 'n/a' : summary.passesGate ? 'PASS' : 'FAIL'}`,
  );
  lines.push(
    s.mt
      ? `Translation model: ${seconds(s.mt.loadMs)} (from ${s.mt.fromCache ? 'cache' : 'network'}), ${String(Math.round(s.mt.modelBytes / MB))} MB`
      : 'Translation model: not loaded',
    `Translations: ${String(s.translations.done)} done, ${String(s.translations.skipped)} skipped, ${String(s.translations.failed)} failed, mean ${String(Math.round(s.translations.meanMs))} ms`,
  );
  for (const lang of LANGUAGE_CODES) {
    const count = s.languages[lang];
    if (count !== undefined) {
      lines.push(`${languageLabel(lang)}: ${String(count)}`);
    }
  }
  if (s.previousCrashSec !== null) {
    lines.push(`Previous session was killed after ${formatDuration(s.previousCrashSec)}`);
  }
  for (const error of s.errors) {
    lines.push(`Error: ${error}`);
  }
  lines.push(`UA: ${s.userAgent}`);
  return lines.join('\n');
}
