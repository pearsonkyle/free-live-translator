import { dtw, resampleValues } from './dtw';
import { contourOf, findSyllables, type Span } from './syllables';
import type { PitchFrame } from './track';

/**
 * Tones from pitch. A syllable's pitch is put on the classic five-level
 * scale of the learner's own voice range (1 lowest, 5 highest), then
 * compared with each tone's shape by dynamic time warping. Mandarin tones
 * differ by shape; Cantonese level tones (55, 33, 22) differ by height too,
 * so height counts for more there.
 */

export type ToneSystem = 'mandarin' | 'cantonese';

/** The learner's comfortable speaking range, in Hz. */
export interface VoiceRange {
  low: number;
  high: number;
}

/**
 * Points along each tone, on the 1–5 scale (Chao tone letters). The third
 * tone is the 213 most speakers say on its own rather than the textbook 214.
 */
export const TONE_SHAPES: Record<ToneSystem, Readonly<Record<number, readonly number[]>>> = {
  mandarin: { 1: [5, 5], 2: [3, 5], 3: [2, 1, 1, 3], 4: [5, 1] },
  cantonese: { 1: [5, 5], 2: [2, 5], 3: [3, 3], 4: [2, 1], 5: [2, 3], 6: [2, 2] },
};

/** A third tone before another syllable is usually only the low part: 21. */
const HALF_THIRD = [2, 1, 1];

/** Values each contour is resampled to before comparing. */
export const CONTOUR_POINTS = 20;

/**
 * How much the height of a contour counts beside its shape, with the
 * learner's range and with one guessed from the recording (where height
 * means little).
 */
const HEIGHT_WEIGHT: Record<ToneSystem, { known: number; guessed: number }> = {
  mandarin: { known: 0.25, guessed: 0 },
  cantonese: { known: 0.9, guessed: 0.4 },
};

const semitones = (hz: number, base: number): number => 12 * Math.log2(hz / base);

/** Hz → the 1–5 scale of this range (below 1 or above 5 when outside it). */
export function toScale(hz: number, range: VoiceRange): number {
  const span = semitones(range.high, range.low);
  return 1 + (4 * semitones(hz, range.low)) / (span || 1);
}

function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] ?? 0;
}

/** Narrowest range accepted, in semitones: a calm voice still moves this much across the tones. */
const MIN_SPAN = 6;

/**
 * A range from pitch spoken across the tones (as when the learner says mā
 * má mǎ mà): the 5th to 95th percentile, at least six semitones wide.
 */
export function estimateRange(hz: readonly number[]): VoiceRange | null {
  if (hz.length < 10) {
    return null;
  }
  let low = percentile(hz, 0.05);
  let high = percentile(hz, 0.95);
  const span = semitones(high, low);
  if (span < MIN_SPAN) {
    const centre = Math.sqrt(low * high);
    low = centre * 2 ** (-MIN_SPAN / 24);
    high = centre * 2 ** (MIN_SPAN / 24);
  }
  return { low, high };
}

/**
 * A guess at the range when the learner has not set one: the voice's middle
 * pitch sits a little above the middle of a one-octave range.
 */
export function guessRange(hz: readonly number[]): VoiceRange | null {
  if (hz.length === 0) {
    return null;
  }
  const middle = percentile(hz, 0.5);
  return { low: middle * 2 ** (-7 / 12), high: middle * 2 ** (5 / 12) };
}

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

function distanceTo(contour: readonly number[], shape: readonly number[], height: number): number {
  const template = resampleValues(shape, CONTOUR_POINTS);
  const ownMean = mean(contour);
  const templateMean = mean(template);
  const shapeDistance = dtw(
    contour.map((value) => value - ownMean),
    template.map((value) => value - templateMean),
  );
  return shapeDistance + height * Math.abs(ownMean - templateMean);
}

export interface ToneGuess {
  tone: number;
  distance: number;
}

export interface RankOptions {
  /** The next syllable follows, so a half third tone is fine. */
  beforeAnother?: boolean;
  /** The range was guessed from the recording, so height counts for less. */
  guessed?: boolean;
}

/** Tones ranked by how well a contour (on the 1–5 scale) fits them, best first. */
export function rankTones(
  contour: readonly number[],
  system: ToneSystem,
  { beforeAnother = false, guessed = false }: RankOptions = {},
): ToneGuess[] {
  const points = resampleValues(contour, CONTOUR_POINTS);
  const height = HEIGHT_WEIGHT[system][guessed ? 'guessed' : 'known'];
  return Object.entries(TONE_SHAPES[system])
    .map(([tone, shape]) => {
      let distance = distanceTo(points, shape, height);
      if (system === 'mandarin' && tone === '3' && beforeAnother) {
        distance = Math.min(distance, distanceTo(points, HALF_THIRD, height));
      }
      return { tone: Number(tone), distance };
    })
    .sort((a, b) => a.distance - b.distance);
}

/** Third-tone sandhi: a third tone before another becomes a second (你好 ní hǎo). */
export function spokenTones(tones: readonly number[]): number[] {
  const out = [...tones];
  for (let i = out.length - 2; i >= 0; i -= 1) {
    if (out[i] === 3 && tones[i + 1] === 3) {
      out[i] = 2;
    }
  }
  return out;
}

/** The tones of a reading written with numbers; 5 (or none) is neutral. */
export function readingTones(reading: string): number[] {
  return reading
    .trim()
    .split(/\s+/)
    .filter((syllable) => syllable !== '')
    .map((syllable) => Number(/([1-6])$/.exec(syllable)?.[1] ?? '5'));
}

/**
 * The tones a Mandarin word is said with: third-tone sandhi, and 不 and 一,
 * which change with the tone after them (不是 bú shì, 一个 yí gè, 一起 yì qǐ).
 * 一 keeps its first tone at the end of a word, after 第 (第一) and in the
 * names of months (一月 yī yuè).
 */
export function spokenWordTones(word: string, tones: readonly number[]): number[] {
  const chars = Array.from(word);
  const out = spokenTones(tones);
  if (chars.length !== tones.length) {
    return out;
  }
  for (let i = 0; i < chars.length - 1; i += 1) {
    const next = tones[i + 1] ?? 0;
    if (chars[i] === '不' && tones[i] === 4 && next === 4) {
      out[i] = 2;
    } else if (
      chars[i] === '一' &&
      tones[i] === 1 &&
      chars[i - 1] !== '第' &&
      chars[i + 1] !== '月' &&
      next >= 1 &&
      next <= 4
    ) {
      out[i] = next === 4 ? 2 : 4;
    }
  }
  return out;
}

export interface SyllableResult {
  /** The tone asked for, as spoken (after sandhi); 0 or 5 is neutral and always passes. */
  expected: number;
  /** The best fitting tone, or null when no voice was found for this syllable. */
  heard: number | null;
  ranked: ToneGuess[];
  /** The pitch on the 1–5 scale, for drawing. */
  contour: number[];
  span: Span | null;
  right: boolean;
}

export interface ToneResult {
  syllables: SyllableResult[];
  /** The range used: the learner's, or one guessed from this recording. */
  range: VoiceRange | null;
  /** True when the range was guessed. */
  guessed: boolean;
  /** Share of syllables right, 0–1. */
  score: number;
}

const NEUTRAL = new Set([0, 5]);

/**
 * Checks the tones of a recording of `tones.length` syllables. A tone
 * counts as right when it fits best, or nearly as well as the best (within
 * `slack`): pitch tracking is noisy and a learner should not be told off by
 * a coin toss.
 */
export function checkTones(
  frames: readonly PitchFrame[],
  tones: readonly number[],
  system: ToneSystem,
  range: VoiceRange | null,
  slack = 0.12,
): ToneResult {
  const spans = findSyllables(frames, tones.length);
  const voiced = frames.flatMap((frame) => (frame.hz === null ? [] : [frame.hz]));
  const used = range ?? guessRange(voiced);
  const syllables = tones.map((expected, i): SyllableResult => {
    const span = spans.length === tones.length ? (spans[i] ?? null) : null;
    const hz = span ? contourOf(frames, span) : [];
    if (!span || hz.length < 3 || !used) {
      return { expected, heard: null, ranked: [], contour: [], span, right: NEUTRAL.has(expected) };
    }
    const contour = hz.map((value) => toScale(value, used));
    const ranked = rankTones(contour, system, {
      beforeAnother: i < tones.length - 1,
      guessed: range === null,
    });
    const best = ranked[0];
    const own = ranked.find((guess) => guess.tone === expected);
    const right =
      NEUTRAL.has(expected) ||
      (best !== undefined && own !== undefined && own.distance <= best.distance + slack);
    return { expected, heard: best?.tone ?? null, ranked, contour, span, right };
  });
  const score = syllables.filter((syllable) => syllable.right).length / Math.max(1, tones.length);
  return { syllables, range: used, guessed: range === null, score };
}

/**
 * The voice's contours for drawing over the tones. With a guessed range the
 * height of the voice is unknown, so the whole voice is moved up or down to
 * sit on the tones; its shapes and the steps between syllables stay as said.
 */
export function chartContours(result: ToneResult, system: ToneSystem): number[][] {
  const contours = result.syllables.map((syllable) => [...syllable.contour]);
  if (!result.guessed) {
    return contours;
  }
  const targets: number[] = [];
  const voices: number[] = [];
  for (const syllable of result.syllables) {
    const shape = TONE_SHAPES[system][syllable.expected];
    if (shape && syllable.contour.length > 0) {
      targets.push(mean(resampleValues(shape, CONTOUR_POINTS)));
      voices.push(mean(syllable.contour));
    }
  }
  if (targets.length === 0) {
    return contours;
  }
  const shift = mean(targets) - mean(voices);
  return contours.map((contour) => contour.map((value) => value + shift));
}
