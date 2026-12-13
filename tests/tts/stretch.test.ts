import { describe, expect, it } from 'vitest';
import { timeStretch } from '../../src/tts/stretch';

const RATE = 22050;

function tone(hz: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(RATE * seconds));
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE);
  }
  return out;
}

/** Upward zero crossings per second, over the middle of the clip. */
function pitch(samples: Float32Array): number {
  const from = Math.round(samples.length * 0.2);
  const to = Math.round(samples.length * 0.8);
  let crossings = 0;
  for (let i = from + 1; i < to; i++) {
    if ((samples[i - 1] ?? 0) < 0 && (samples[i] ?? 0) >= 0) {
      crossings += 1;
    }
  }
  return crossings / ((to - from) / RATE);
}

function loudness(samples: Float32Array): number {
  const from = Math.round(samples.length * 0.2);
  const to = Math.round(samples.length * 0.8);
  let sum = 0;
  for (let i = from; i < to; i++) {
    sum += (samples[i] ?? 0) ** 2;
  }
  return Math.sqrt(sum / (to - from));
}

describe('timeStretch', () => {
  it('leaves normal speed alone', () => {
    const clip = tone(220, 0.5);
    expect(timeStretch(clip, RATE, 1)).toBe(clip);
    expect(timeStretch(new Float32Array(0), RATE, 0.5)).toHaveLength(0);
  });

  it('makes the clip longer or shorter by exactly the speed', () => {
    const clip = tone(220, 1);
    expect(timeStretch(clip, RATE, 0.5)).toHaveLength(RATE * 2);
    expect(timeStretch(clip, RATE, 0.75)).toHaveLength(Math.round(RATE / 0.75));
    expect(timeStretch(clip, RATE, 1.25)).toHaveLength(Math.round(RATE / 1.25));
    expect(timeStretch(clip, RATE, 2)).toHaveLength(RATE / 2);
  });

  it('keeps the pitch and the loudness', () => {
    const clip = tone(220, 1);
    for (const speed of [0.5, 0.75, 1.25, 2]) {
      const out = timeStretch(clip, RATE, speed);
      expect(pitch(out)).toBeGreaterThan(220 * 0.98);
      expect(pitch(out)).toBeLessThan(220 * 1.02);
      expect(loudness(out)).toBeGreaterThan(loudness(clip) * 0.9);
      expect(loudness(out)).toBeLessThan(loudness(clip) * 1.1);
    }
  });

  it('copes with clips shorter than a frame', () => {
    expect(timeStretch(Float32Array.of(0.1, 0.2, 0.3), RATE, 0.5)).toHaveLength(6);
  });
});
