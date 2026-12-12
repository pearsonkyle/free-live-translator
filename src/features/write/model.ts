import type { StrokeData } from '../../content/store';
import { fromHanziWriter, type Point } from '../../engines/writing/geometry';
import type { Rating } from '../../engines/srs/srs';
import type { WritingScore } from '../../engines/writing/score';

/** A character to write: its stroke outlines (Hanzi Writer SVG paths) and skeletons in pad space. */
export interface CharModel {
  char: string;
  outlines: readonly string[];
  medians: readonly Point[][];
}

export function charModel(char: string, data: StrokeData): CharModel {
  return {
    char,
    outlines: data.strokes,
    medians: data.medians.map((median) => fromHanziWriter(median)),
  };
}

/** SVG transform from Hanzi Writer's 1024 units (y up, top at 900) to the 0–1 pad (y down). */
export const OUTLINE_TRANSFORM = `matrix(${String(1 / 1024)} 0 0 ${String(-1 / 1024)} 0 ${String(900 / 1024)})`;

export type PadMode = 'trace' | 'guided' | 'free';
export const PAD_MODES: readonly PadMode[] = ['trace', 'guided', 'free'];

export interface PadResult {
  mode: PadMode;
  score: WritingScore;
  strokes: Point[][];
  /** Guided mode: strokes tried again, and hints shown. */
  misses: number;
  hints: number;
  /** The review rating this attempt suggests. */
  rating: Rating;
}

/**
 * The rating an attempt suggests. Guided writing counts misses and hints;
 * tracing over the model is easier than writing from memory, so it tops out
 * at Good.
 */
export function suggestedRating(
  mode: PadMode,
  score: WritingScore,
  misses: number,
  hints: number,
): Rating {
  if (mode === 'guided') {
    if (hints === 0 && misses === 0) {
      return score.rating;
    }
    if (hints === 0 && misses <= 2) {
      return Math.min(3, score.rating) as Rating;
    }
    return hints <= 1 && misses <= 5 ? 2 : 1;
  }
  return mode === 'trace' ? (Math.min(3, score.rating) as Rating) : score.rating;
}

/** The rating for a word from its characters' ratings: their mean, rounded down. */
export function wordRating(ratings: readonly Rating[]): Rating {
  if (ratings.length === 0) {
    return 1;
  }
  const mean = ratings.reduce<number>((sum, rating) => sum + rating, 0) / ratings.length;
  return Math.max(1, Math.min(4, Math.floor(mean + 0.001))) as Rating;
}

/** A stroke as an SVG polyline's points. */
export function polylinePoints(stroke: readonly Point[]): string {
  return stroke.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).join(' ');
}
