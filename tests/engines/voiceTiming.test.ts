import { describe, expect, it } from 'vitest';
import {
  envelope,
  estimatedDuration,
  evenSpans,
  spansFromEnvelope,
  syllableSpans,
} from '../../src/engines/voice/timing';

/** A small repeatable random source for the test signals. */
function seededRandom(seed: number): () => number {
  let state = seed * 2654435761 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function bursts(count: number, sampleRate = 16000) {
  const burst = 0.18;
  const gap = 0.06;
  const lead = 0.1;
  const starts: number[] = [];
  const total = lead * 2 + count * burst + (count - 1) * gap;
  const samples = new Float32Array(Math.round(total * sampleRate));
  const random = seededRandom(count);
  for (let i = 0; i < count; i++) {
    const start = lead + i * (burst + gap);
    starts.push(start);
    const amplitude = 0.3 + random() * 0.5;
    for (
      let n = Math.round(start * sampleRate);
      n < Math.round((start + burst) * sampleRate);
      n++
    ) {
      samples[n] = amplitude * Math.sin((2 * Math.PI * 180 * n) / sampleRate);
    }
  }
  // A little room noise everywhere, so the gaps are dips, not silence.
  for (let n = 0; n < samples.length; n++) {
    samples[n] = (samples[n] ?? 0) + (random() - 0.5) * 0.01;
  }
  return { samples, sampleRate, starts };
}

describe('syllable timing', () => {
  it('finds N syllable onsets in N bursts, each within 30 ms', () => {
    for (let count = 1; count <= 7; count++) {
      const { samples, sampleRate, starts } = bursts(count);
      const spans = syllableSpans(samples, sampleRate, count);
      expect(spans).toHaveLength(count);
      spans.forEach((span, i) => {
        expect(
          Math.abs(span.start - (starts[i] ?? 0)),
          `count ${String(count)}, syllable ${String(i)}`,
        ).toBeLessThan(0.03);
        expect(span.end).toBeGreaterThan(span.start);
      });
    }
  });

  it('splits smooth speech evenly when there are fewer dips than syllables', () => {
    const { samples, sampleRate } = bursts(2);
    const spans = syllableSpans(samples, sampleRate, 5);
    expect(spans).toHaveLength(5);
    for (let i = 1; i < spans.length; i++) {
      expect(spans[i]?.start).toBeGreaterThanOrEqual(spans[i - 1]?.start ?? 0);
    }
  });

  it('handles silence, nothing to say and system voices', () => {
    const silent = envelope(new Float32Array(1600), 16000);
    expect(spansFromEnvelope(silent, 3)).toHaveLength(3);
    expect(spansFromEnvelope(silent, 0)).toEqual([]);
    expect(evenSpans(4, 0, 1)[3]).toEqual({ start: 0.75, end: 1 });
    expect(estimatedDuration(5, 1)).toBeCloseTo(1.1);
    expect(estimatedDuration(5, 0.5)).toBeCloseTo(2.2);
  });
});
