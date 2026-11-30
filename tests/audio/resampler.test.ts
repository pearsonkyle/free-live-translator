import { describe, expect, it } from 'vitest';
import { FrameChunker, StreamingResampler, TARGET_SAMPLE_RATE } from '../../src/audio/resampler';

function sine(freq: number, sampleRate: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(sampleRate * seconds));
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return out;
}

function rms(samples: Float32Array, skip = 0): number {
  let sum = 0;
  for (let i = skip; i < samples.length - skip; i++) {
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / Math.max(1, samples.length - 2 * skip));
}

function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

describe('StreamingResampler', () => {
  it('targets 16 kHz', () => {
    expect(TARGET_SAMPLE_RATE).toBe(16000);
  });

  it.each([48000, 44100, 16000])('produces ~1 s of 16 kHz audio from 1 s at %i Hz', (rate) => {
    const out = new StreamingResampler(rate).process(sine(440, rate, 1));
    expect(Math.abs(out.length - 16000)).toBeLessThanOrEqual(40);
  });

  it.each([48000, 44100])('keeps a 1 kHz tone at full level from %i Hz', (rate) => {
    const out = new StreamingResampler(rate).process(sine(1000, rate, 1));
    expect(rms(out, 200)).toBeCloseTo(Math.SQRT1_2, 1);
  });

  it('removes content above the new Nyquist limit (anti-aliasing)', () => {
    const out = new StreamingResampler(48000).process(sine(12000, 48000, 1));
    expect(rms(out, 200)).toBeLessThan(0.05);
  });

  it('gives the same output whether fed in one block or many small ones', () => {
    const input = sine(700, 44100, 0.5);
    const whole = new StreamingResampler(44100).process(input);
    const streamed = new StreamingResampler(44100);
    const parts: Float32Array[] = [];
    for (let i = 0; i < input.length; i += 128) {
      parts.push(streamed.process(input.subarray(i, i + 128)));
    }
    const joined = concat(parts);
    expect(joined.length).toBe(whole.length);
    for (let i = 0; i < whole.length; i++) {
      expect(joined[i]).toBeCloseTo(whole[i] ?? 0, 5);
    }
  });

  it('rejects invalid sample rates', () => {
    expect(() => new StreamingResampler(0)).toThrow();
    expect(() => new StreamingResampler(Number.NaN)).toThrow();
    expect(() => new StreamingResampler(8000)).toThrow();
  });
});

describe('FrameChunker', () => {
  it('emits fixed-size frames and keeps the remainder', () => {
    const chunker = new FrameChunker(1600);
    expect(chunker.push(new Float32Array(1000))).toHaveLength(0);
    const frames = chunker.push(new Float32Array(2300));
    expect(frames).toHaveLength(2);
    expect(frames.every((f) => f.length === 1600)).toBe(true);
    expect(chunker.pending).toBe(100);
  });

  it('preserves sample order across frames', () => {
    const chunker = new FrameChunker(4);
    const frames = chunker.push(Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(Array.from(frames[0] ?? [])).toEqual([1, 2, 3, 4]);
    expect(Array.from(frames[1] ?? [])).toEqual([5, 6, 7, 8]);
    expect(Array.from(chunker.flush())).toEqual([9]);
    expect(chunker.pending).toBe(0);
  });
});
