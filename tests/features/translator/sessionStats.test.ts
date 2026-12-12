import { describe, expect, it } from 'vitest';
import {
  EMPTY_STATS,
  addTranslation,
  addUtterance,
  timingSummary,
  translationStats,
} from '../../../src/features/translator/sessionStats';

const utterance = (lang: 'zh' | 'yue', durationSec: number, decodeMs: number) => ({
  type: 'utterance' as const,
  text: 'x',
  lang,
  startSec: 0,
  durationSec,
  decodeMs,
  rtf: decodeMs / 1000 / durationSec,
});

describe('session stats', () => {
  it('starts empty', () => {
    expect(timingSummary(EMPTY_STATS)).toMatchObject({ count: 0, audioSec: 0, meanRtf: 0 });
    expect(translationStats(EMPTY_STATS)).toEqual({ done: 0, skipped: 0, failed: 0, meanMs: 0 });
  });

  it('accumulates utterance timings and languages without keeping the utterances', () => {
    let stats = addUtterance(EMPTY_STATS, utterance('zh', 2, 400));
    stats = addUtterance(stats, utterance('yue', 4, 1200));
    const summary = timingSummary(stats);
    expect(summary.count).toBe(2);
    expect(summary.audioSec).toBe(6);
    expect(summary.meanRtf).toBeCloseTo(1.6 / 6);
    expect(summary.worstRtf).toBeCloseTo(0.3);
    expect(summary.passesGate).toBe(true);
    expect(stats.languages).toEqual({ zh: 1, yue: 1 });
    expect(EMPTY_STATS.languages).toEqual({});
  });

  it('accumulates translation outcomes', () => {
    let stats = addTranslation(EMPTY_STATS, { status: 'done', ms: 300 });
    stats = addTranslation(stats, { status: 'done', ms: 500 });
    stats = addTranslation(stats, { status: 'skipped' });
    stats = addTranslation(stats, { status: 'failed' });
    stats = addTranslation(stats, { status: 'pending' });
    expect(translationStats(stats)).toEqual({ done: 2, skipped: 1, failed: 1, meanMs: 400 });
  });
});
