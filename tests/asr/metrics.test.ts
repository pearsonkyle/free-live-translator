import { describe, expect, it } from 'vitest';
import { realTimeFactor, summarise } from '../../src/asr/metrics';

describe('realTimeFactor', () => {
  it('is decode time divided by audio time', () => {
    expect(realTimeFactor(500, 2)).toBeCloseTo(0.25);
  });

  it('is 0 for empty audio', () => {
    expect(realTimeFactor(500, 0)).toBe(0);
  });
});

describe('summarise', () => {
  it('returns zeros with no utterances', () => {
    expect(summarise([])).toEqual({
      count: 0,
      audioSec: 0,
      meanRtf: 0,
      worstRtf: 0,
      passesGate: true,
    });
  });

  it('weights the mean by audio length and tracks the worst case', () => {
    const s = summarise([
      { durationSec: 2, decodeMs: 400 },
      { durationSec: 8, decodeMs: 4800 },
    ]);
    expect(s.count).toBe(2);
    expect(s.audioSec).toBe(10);
    expect(s.meanRtf).toBeCloseTo(0.52);
    expect(s.worstRtf).toBeCloseTo(0.6);
    expect(s.passesGate).toBe(false);
  });

  it('passes the gate at RTF <= 0.5', () => {
    expect(summarise([{ durationSec: 4, decodeMs: 2000 }]).passesGate).toBe(true);
  });
});
