import { describe, expect, it } from 'vitest';
import {
  barSyllables,
  liveBars,
  madeUpBars,
  readingOf,
  WAVE_BARS,
  waveLine,
} from '../../../src/features/talk/waveLine';

/** Syllable-like bursts of a tone, with quiet gaps between. */
function bursts(count: number, sampleRate = 16000): Float32Array {
  const burst = 0.2;
  const gap = 0.08;
  const samples = new Float32Array(Math.round((0.2 + count * (burst + gap)) * sampleRate));
  for (let i = 0; i < count; i++) {
    const start = Math.round((0.1 + i * (burst + gap)) * sampleRate);
    for (let n = start; n < start + burst * sampleRate; n++) {
      samples[n] = 0.5 * Math.sin((2 * Math.PI * 200 * n) / sampleRate);
    }
  }
  return samples;
}

describe('the voice waveform', () => {
  it('reads pinyin and Jyutping with their tones', () => {
    expect(readingOf('xiang3', 'pinyin')).toEqual({ reading: 'xiǎng', tone: 3 });
    expect(readingOf('me5', 'pinyin')).toEqual({ reading: 'me', tone: 5 });
    expect(readingOf('ngo5', 'jyutping')).toEqual({ reading: 'ngo5', tone: 5 });
    expect(readingOf(null, 'pinyin')).toEqual({ reading: '', tone: 0 });
  });

  it('times syllables from our own voice’s audio, and gives each bar to one', () => {
    const samples = bursts(3);
    const line = waveLine(['ni3', 'hao3', 'ma5'], 'pinyin', {
      kind: 'audio',
      samples,
      sampleRate: 16000,
      startedAt: 1000,
    });
    expect(line.bars).toHaveLength(WAVE_BARS);
    expect(line.duration).toBeCloseTo(samples.length / 16000);
    expect(line.startedAt).toBe(1000);
    expect(line.syllables.map((syllable) => syllable.reading)).toEqual(['nǐ', 'hǎo', 'ma']);
    // Syllables come in order and each one is near its burst.
    line.syllables.forEach((syllable, i) => {
      expect(Math.abs(syllable.start - (0.1 + i * 0.28))).toBeLessThan(0.04);
      expect(syllable.end).toBeGreaterThan(syllable.start);
    });
    const owners = barSyllables(line);
    expect(owners).toHaveLength(WAVE_BARS);
    expect(new Set(owners.filter((owner) => owner >= 0))).toEqual(new Set([0, 1, 2]));
    // Loud bars are tall and quiet ones short, but never zero.
    expect(Math.max(...line.bars)).toBeCloseTo(1);
    expect(Math.min(...line.bars)).toBeGreaterThan(0);
  });

  it('makes up a calm shape for a system voice, the same each time', () => {
    const line = waveLine(['wo3', 'he1', 'cha2'], 'pinyin', {
      kind: 'system',
      rate: 1,
      startedAt: 0,
    });
    expect(line.syllables[0]?.start).toBeCloseTo(0.05);
    expect(line.syllables[2]?.end).toBeCloseTo(line.duration - 0.05);
    expect(line.bars).toEqual(
      madeUpBars(
        line.syllables.map(({ start, end }) => ({ start, end })),
        line.duration,
        WAVE_BARS,
      ),
    );
    expect(line.bars.every((value) => value > 0 && value <= 1)).toBe(true);
  });

  it('follows the microphone, newest on the right', () => {
    const bars = liveBars([0, 0.05, 0.2]);
    expect(bars).toHaveLength(WAVE_BARS);
    expect(bars.at(-1)).toBe(1);
    expect(bars.at(-3)).toBeCloseTo(0.04);
    expect(bars[0]).toBeCloseTo(0.04);
    expect(liveBars(new Array<number>(200).fill(0.1))).toHaveLength(WAVE_BARS);
  });
});
