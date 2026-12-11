import type { LanguageCode } from '../../asr/language';
import { RTF_GATE, realTimeFactor, type TimingSummary } from '../../asr/metrics';
import type { UtteranceMessage } from '../../asr/types';

export interface TranslationStats {
  done: number;
  skipped: number;
  failed: number;
  meanMs: number;
}

/**
 * Running totals for a session. Fixed size however long the session runs, so
 * the transcript itself can be trimmed without losing the numbers.
 */
export interface SessionStats {
  utterances: number;
  audioSec: number;
  decodeMs: number;
  worstRtf: number;
  languages: Partial<Record<LanguageCode, number>>;
  translated: number;
  translateMs: number;
  skipped: number;
  failed: number;
}

export const EMPTY_STATS: SessionStats = {
  utterances: 0,
  audioSec: 0,
  decodeMs: 0,
  worstRtf: 0,
  languages: {},
  translated: 0,
  translateMs: 0,
  skipped: 0,
  failed: 0,
};

export function addUtterance(stats: SessionStats, utterance: UtteranceMessage): SessionStats {
  return {
    ...stats,
    utterances: stats.utterances + 1,
    audioSec: stats.audioSec + utterance.durationSec,
    decodeMs: stats.decodeMs + utterance.decodeMs,
    worstRtf: Math.max(stats.worstRtf, realTimeFactor(utterance.decodeMs, utterance.durationSec)),
    languages: {
      ...stats.languages,
      [utterance.lang]: (stats.languages[utterance.lang] ?? 0) + 1,
    },
  };
}

export type TranslationOutcome = { status: 'done'; ms: number } | { status: string };

export function addTranslation(stats: SessionStats, outcome: TranslationOutcome): SessionStats {
  if (outcome.status === 'done' && 'ms' in outcome) {
    return {
      ...stats,
      translated: stats.translated + 1,
      translateMs: stats.translateMs + outcome.ms,
    };
  }
  if (outcome.status === 'skipped') {
    return { ...stats, skipped: stats.skipped + 1 };
  }
  if (outcome.status === 'failed') {
    return { ...stats, failed: stats.failed + 1 };
  }
  return stats;
}

export function timingSummary(stats: SessionStats): TimingSummary {
  const meanRtf = realTimeFactor(stats.decodeMs, stats.audioSec);
  return {
    count: stats.utterances,
    audioSec: stats.audioSec,
    meanRtf,
    worstRtf: stats.worstRtf,
    passesGate: meanRtf <= RTF_GATE,
  };
}

export function translationStats(stats: SessionStats): TranslationStats {
  return {
    done: stats.translated,
    skipped: stats.skipped,
    failed: stats.failed,
    meanMs: stats.translated > 0 ? stats.translateMs / stats.translated : 0,
  };
}
