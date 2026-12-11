import type { Exercise } from '../../content/course';
import type { Rating } from '../srs/cards';
import { XP } from '../progress/streak';

/**
 * Going through a lesson's exercises. A missed exercise comes back once at
 * the end, so the lesson finishes with every answer seen right; the first
 * try is what counts for the score and for review.
 */

/** right: first try; hinted: nearly (tones left out, or a pair mixed up); wrong: missed. */
export type Outcome = 'right' | 'hinted' | 'wrong';

export interface Run {
  /** Exercise numbers in the order they are shown, retries added at the end. */
  order: readonly number[];
  /** Position in `order`. */
  at: number;
  /** The first outcome for each exercise. */
  first: readonly (Outcome | null)[];
}

export function startRun(count: number): Run {
  return {
    order: Array.from({ length: count }, (_, i) => i),
    at: 0,
    first: Array.from({ length: count }, () => null),
  };
}

export function current(run: Run): number | null {
  return run.order[run.at] ?? null;
}

/** Records an answer to the current exercise; a first miss comes back at the end unless `retry` is off (tests). */
export function answer(run: Run, outcome: Outcome, retry = true): Run {
  const exercise = current(run);
  if (exercise === null) {
    return run;
  }
  const first = [...run.first];
  const isFirst = first[exercise] === null;
  if (isFirst) {
    first[exercise] = outcome;
  }
  const order = retry && isFirst && outcome === 'wrong' ? [...run.order, exercise] : run.order;
  return { ...run, order, first };
}

export function advance(run: Run): Run {
  return { ...run, at: Math.min(run.at + 1, run.order.length) };
}

export function finished(run: Run): boolean {
  return run.at >= run.order.length;
}

/** 0–1 for the progress bar. */
export function progress(run: Run): number {
  return run.order.length === 0 ? 1 : run.at / run.order.length;
}

/** Score 0–100 from first tries: right counts fully, nearly right half. */
export function score(first: readonly (Outcome | null)[]): number {
  if (first.length === 0) {
    return 100;
  }
  const points = first.reduce(
    (sum, outcome) => sum + (outcome === 'right' ? 1 : outcome === 'hinted' ? 0.5 : 0),
    0,
  );
  return Math.round((100 * points) / first.length);
}

/** XP: 2 for each first-try answer, 10 for finishing. */
export function lessonXp(first: readonly (Outcome | null)[]): number {
  return first.filter((outcome) => outcome === 'right').length * XP.exercise + XP.lesson;
}

/**
 * A review grade for each word, from the worst first try of the exercises
 * that practised it: missed → Again, nearly → Hard, right → Good.
 */
export function wordRatings(
  wordsOf: readonly (readonly string[])[],
  first: readonly (Outcome | null)[],
  taught: readonly string[],
): Map<string, Rating> {
  const ratings = new Map<string, Rating>(taught.map((word) => [word, 3]));
  wordsOf.forEach((words, i) => {
    const outcome = first[i];
    const rating: Rating = outcome === 'wrong' ? 1 : outcome === 'hinted' ? 2 : 3;
    for (const word of words) {
      const was = ratings.get(word);
      if (was !== undefined && rating < was) {
        ratings.set(word, rating);
      }
    }
  });
  return ratings;
}

/** Exercises that can be shown now: listening needs a voice for the language. */
export function playable(exercises: readonly Exercise[], canListen: boolean): Exercise[] {
  return exercises.filter((exercise) => exercise.type !== 'listen' || canListen);
}
