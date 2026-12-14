import { describe, expect, it } from 'vitest';
import { generator } from '../../src/engines/lesson/random';
import { dtw, resampleValues } from '../../src/engines/pitch/dtw';
import { findSyllables, voicedRuns } from '../../src/engines/pitch/syllables';
import {
  chartContours,
  checkTones,
  estimateRange,
  rankTones,
  spokenTones,
  spokenWordTones,
  TONE_SHAPES,
  toScale,
  type ToneSystem,
  type VoiceRange,
} from '../../src/engines/pitch/tones';
import { pitchTrack, SAMPLE_RATE } from '../../src/engines/pitch/track';
import { yin } from '../../src/engines/pitch/yin';
import { FEMALE, join, MALE, silence, syllable, toneSyllable } from './synthVoice';

describe('YIN', () => {
  it('finds the pitch of steady voices within 2 %', () => {
    for (const hz of [80, 110, 150, 220, 330, 440]) {
      const frame = syllable(() => hz, 0.2, hz).subarray(1600, 2240);
      const estimate = yin(frame, SAMPLE_RATE);
      expect(estimate, String(hz)).not.toBeNull();
      expect(Math.abs((estimate?.hz ?? 0) - hz) / hz, String(hz)).toBeLessThan(0.02);
      expect(estimate?.clarity).toBeGreaterThan(0.8);
    }
  });

  it('finds no pitch in noise or silence', () => {
    const noise = generator(7);
    const frame = Float32Array.from({ length: 640 }, () => noise() - 0.5);
    expect(yin(frame, SAMPLE_RATE)).toBeNull();
    expect(yin(new Float32Array(640), SAMPLE_RATE)).toBeNull();
  });
});

describe('pitch tracks', () => {
  it('follows a rising voice', () => {
    const frames = pitchTrack(syllable((t) => 150 + 100 * t, 0.5));
    const voiced = frames.filter((frame) => frame.hz !== null);
    expect(voiced.length).toBeGreaterThan(35);
    for (const frame of voiced.slice(3, -3)) {
      const expected = 150 + 100 * (frame.time / 0.5);
      expect(Math.abs((frame.hz ?? 0) - expected) / expected).toBeLessThan(0.04);
    }
  });

  it('marks silence as unvoiced and finds syllables between pauses', () => {
    const audio = join(
      silence(0.1),
      syllable(() => 150),
      silence(0.12),
      syllable(() => 180),
      silence(0.1),
    );
    const frames = pitchTrack(audio);
    expect(frames[2]?.hz).toBeNull();
    expect(voicedRuns(frames)).toHaveLength(2);
  });

  it('splits one voiced run into the syllables asked for, at the quietest point', () => {
    const quietMiddle = join(
      syllable(() => 150, 0.3, 1, 0.3),
      syllable(() => 150, 0.03, 2, 0.04),
      syllable(() => 200, 0.3, 3, 0.3),
    );
    const frames = pitchTrack(quietMiddle);
    expect(voicedRuns(frames)).toHaveLength(1);
    const spans = findSyllables(frames, 2);
    expect(spans).toHaveLength(2);
    const middle = 0.315 / 0.01;
    expect(Math.abs((spans[0]?.end ?? 0) - middle)).toBeLessThan(6);
  });

  it('merges a stray blip into the syllables asked for', () => {
    const audio = join(
      syllable(() => 150),
      silence(0.1),
      syllable(() => 150, 0.07),
      silence(0.1),
      syllable(() => 170),
    );
    const frames = pitchTrack(audio);
    expect(findSyllables(frames, 2)).toHaveLength(2);
  });
});

describe('dynamic time warping', () => {
  it('forgives stretching in time but not a different shape', () => {
    const rise = resampleValues([1, 5], 20);
    const lateRise = [...resampleValues([1, 1], 6), ...resampleValues([1, 5], 14)];
    expect(dtw(rise, rise)).toBe(0);
    expect(dtw(rise, lateRise)).toBeLessThan(dtw(rise, resampleValues([5, 1], 20)) / 3);
  });
});

describe('tones', () => {
  const systems: [ToneSystem, VoiceRange][] = [
    ['mandarin', MALE],
    ['mandarin', FEMALE],
    ['cantonese', MALE],
    ['cantonese', FEMALE],
  ];

  it.each(systems)('recognises every %s tone sung in its range (%o)', (system, range) => {
    for (const [tone, shape] of Object.entries(TONE_SHAPES[system])) {
      const frames = pitchTrack(
        join(silence(0.05), toneSyllable(shape, range, Number(tone)), silence(0.05)),
      );
      const result = checkTones(frames, [Number(tone)], system, range);
      expect(result.syllables[0]?.heard, `${system} tone ${tone}`).toBe(Number(tone));
      expect(result.score).toBe(1);
    }
  });

  it('recognises the ways people really say Mandarin tones', () => {
    // A lower first tone, a dip before the second, the textbook 214 third, a shorter fall.
    const variants: [number, number[]][] = [
      [1, [4, 4]],
      [2, [3, 2.5, 5]],
      [2, [2, 4]],
      [3, [2, 1, 4]],
      [3, [2, 1, 1]],
      [4, [5, 3]],
      [4, [4, 1]],
    ];
    for (const range of [MALE, FEMALE]) {
      for (const [tone, shape] of variants) {
        const frames = pitchTrack(toneSyllable(shape, range, tone));
        const result = checkTones(frames, [tone], 'mandarin', range);
        expect(result.syllables[0]?.right, `${String(tone)} as ${shape.join('')}`).toBe(true);
      }
    }
  });

  it('tells Mandarin tones apart by shape without a range', () => {
    for (const range of [MALE, FEMALE]) {
      for (const [tone, shape] of Object.entries(TONE_SHAPES.mandarin)) {
        const frames = pitchTrack(toneSyllable(shape, range, Number(tone)));
        const result = checkTones(frames, [Number(tone)], 'mandarin', null);
        expect(result.guessed).toBe(true);
        expect(result.syllables[0]?.heard, `tone ${tone}`).toBe(Number(tone));
      }
    }
  });

  it('marks a wrong tone', () => {
    const frames = pitchTrack(toneSyllable(TONE_SHAPES.mandarin[4] ?? [], MALE));
    const result = checkTones(frames, [2], 'mandarin', MALE);
    expect(result.syllables[0]?.heard).toBe(4);
    expect(result.syllables[0]?.right).toBe(false);
    expect(result.score).toBe(0);
  });

  it('checks tone pairs, with third-tone sandhi', () => {
    expect(spokenTones([3, 3])).toEqual([2, 3]);
    expect(spokenTones([3, 3, 3])).toEqual([2, 2, 3]);
    expect(spokenTones([3, 4])).toEqual([3, 4]);
    // 不 and 一 change with the tone after them.
    expect(spokenWordTones('不是', [4, 4])).toEqual([2, 4]);
    expect(spokenWordTones('不好', [4, 3])).toEqual([4, 3]);
    expect(spokenWordTones('一个', [1, 4])).toEqual([2, 4]);
    expect(spokenWordTones('一起', [1, 3])).toEqual([4, 3]);
    expect(spokenWordTones('第一', [4, 1])).toEqual([4, 1]);
    expect(spokenWordTones('一月', [1, 4])).toEqual([1, 4]);
    expect(spokenWordTones('十一月', [2, 1, 4])).toEqual([2, 1, 4]);
    expect(spokenWordTones('统一', [3, 1])).toEqual([3, 1]);
    expect(spokenWordTones('你好', [3, 3])).toEqual([2, 3]);
    const nihao = join(
      silence(0.05),
      toneSyllable(TONE_SHAPES.mandarin[2] ?? [], MALE, 1),
      silence(0.06),
      toneSyllable(TONE_SHAPES.mandarin[3] ?? [], MALE, 2),
      silence(0.05),
    );
    const result = checkTones(pitchTrack(nihao), spokenTones([3, 3]), 'mandarin', MALE);
    expect(result.syllables.map((s) => s.heard)).toEqual([2, 3]);
    expect(result.score).toBe(1);
  });

  it('accepts a low, flat third tone before another syllable', () => {
    const halfThird = toneSyllable([2, 1, 1], MALE);
    const contour = Array.from(pitchTrack(halfThird), (frame) => frame.hz)
      .filter((hz): hz is number => hz !== null)
      .map((hz) => toScale(hz, MALE));
    expect(rankTones(contour, 'mandarin', { beforeAnother: true })[0]?.tone).toBe(3);
  });

  it('says nothing about a syllable it cannot hear', () => {
    const result = checkTones(pitchTrack(silence(0.5)), [1, 4], 'mandarin', MALE);
    expect(result.syllables.map((s) => s.heard)).toEqual([null, null]);
    expect(result.score).toBe(0);
    expect(checkTones(pitchTrack(silence(0.5)), [5], 'mandarin', MALE).score).toBe(1);
  });

  it('measures a voice range from the four tones', () => {
    const audio = join(
      ...[1, 2, 3, 4].flatMap((tone) => [
        toneSyllable(TONE_SHAPES.mandarin[tone] ?? [], MALE, tone),
        silence(0.08),
      ]),
    );
    const hz = pitchTrack(audio).flatMap((frame) => (frame.hz === null ? [] : [frame.hz]));
    const range = estimateRange(hz);
    expect(range).not.toBeNull();
    const semitones = (a: number, b: number) => Math.abs(12 * Math.log2(a / b));
    expect(semitones(range?.low ?? 0, MALE.low)).toBeLessThan(2);
    expect(semitones(range?.high ?? 0, MALE.high)).toBeLessThan(2);
    // A monotone voice still gets a usable range.
    const flat = estimateRange(Array.from({ length: 40 }, () => 120));
    expect(semitones(flat?.high ?? 0, flat?.low ?? 1)).toBeCloseTo(6);
    expect(estimateRange([120])).toBeNull();
  });
});

describe('drawing the voice over the tones', () => {
  const syllable = (expected: number, contour: number[]) => ({
    expected,
    heard: expected,
    ranked: [],
    contour,
    span: { start: 0, end: 1 },
    right: true,
  });

  it('moves a voice with a guessed range onto the tones, keeping its steps', () => {
    const result = {
      syllables: [syllable(1, [3.3, 3.3]), syllable(4, [3.3, 1.3])],
      range: null,
      guessed: true,
      score: 1,
    };
    const [first, second] = chartContours(result, 'mandarin');
    // Tone 1 averages 5 and tone 4 averages 3: together 4; the voice averages 2.8.
    expect(first?.[0]).toBeCloseTo(4.5);
    expect(second?.[1]).toBeCloseTo(2.5);
    expect((first?.[0] ?? 0) - (second?.[1] ?? 0)).toBeCloseTo(2);
  });

  it('draws a measured voice where it is', () => {
    const result = {
      syllables: [syllable(1, [3.3, 3.3])],
      range: { low: 100, high: 200 },
      guessed: false,
      score: 0,
    };
    expect(chartContours(result, 'mandarin')).toEqual([[3.3, 3.3]]);
  });
});
