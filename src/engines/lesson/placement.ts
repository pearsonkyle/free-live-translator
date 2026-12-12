import type { LearnTrack } from './course';
import { shuffled } from './random';

/**
 * The placement test: word meanings in bands of rising difficulty. A band is
 * passed with PASS of PER_BAND right; the test stops at the first band missed,
 * or as soon as a band can no longer be passed.
 */

export const PER_BAND = 5;
export const PASS = 4;
const OPTIONS = 4;

export interface PlacementWord {
  /** The card key (Simplified). */
  key: string;
  /** As shown: Hong Kong characters for Cantonese. */
  written: string;
  gloss: string;
}

export interface PlacementQuestion {
  band: number;
  word: PlacementWord;
  /** Glosses, the answer among them. */
  options: string[];
}

const UNHELPFUL =
  /^(surname|variant of|old variant|see |also written|abbr\.|used in|cl:|\(|[a-z]+\d)/i;

/** A short, plain gloss from dictionary definitions, or null when none would make a fair question. */
export function plainGloss(definitions: readonly string[]): string | null {
  for (const definition of definitions) {
    const text = definition.replace(/\s*\([^)]*\)/g, '').trim();
    if (text !== '' && text.length <= 32 && !UNHELPFUL.test(definition)) {
      return text;
    }
  }
  return null;
}

/** PER_BAND questions for each band, each with distinct glosses drawn from the same band. */
export function placementQuestions(
  bands: readonly (readonly PlacementWord[])[],
  seed: string,
): PlacementQuestion[][] {
  return bands.map((band, b) => {
    const pool = shuffled(band, `${seed}:${String(b)}`);
    const asked: PlacementWord[] = [];
    const glosses = new Set<string>();
    for (const word of pool) {
      if (asked.length === PER_BAND) {
        break;
      }
      if (!glosses.has(word.gloss)) {
        glosses.add(word.gloss);
        asked.push(word);
      }
    }
    return asked.map((word, i) => {
      const wrong: string[] = [];
      for (const other of shuffled(pool, `${seed}:${String(b)}:${String(i)}`)) {
        if (wrong.length === OPTIONS - 1) {
          break;
        }
        if (other.gloss !== word.gloss && !wrong.includes(other.gloss)) {
          wrong.push(other.gloss);
        }
      }
      return {
        band: b,
        word,
        options: shuffled([word.gloss, ...wrong], `${seed}:${word.key}`),
      };
    });
  });
}

export interface PlacementState {
  band: number;
  /** Question in the band, from 0. */
  at: number;
  right: number;
  /** Bands passed. */
  passed: number;
  /** Keys answered right. */
  known: string[];
  asked: number;
  done: boolean;
}

export function startPlacement(
  questions: readonly (readonly PlacementQuestion[])[],
): PlacementState {
  const done = (questions[0]?.length ?? 0) === 0;
  return { band: 0, at: 0, right: 0, passed: 0, known: [], asked: 0, done };
}

export function currentQuestion(
  state: PlacementState,
  questions: readonly (readonly PlacementQuestion[])[],
): PlacementQuestion | null {
  return state.done ? null : (questions[state.band]?.[state.at] ?? null);
}

/** `answer` is the gloss picked, or null for "I don't know". */
export function answerPlacement(
  state: PlacementState,
  questions: readonly (readonly PlacementQuestion[])[],
  answer: string | null,
): PlacementState {
  const question = currentQuestion(state, questions);
  if (!question) {
    return state;
  }
  const isRight = answer === question.word.gloss;
  const band = questions[state.band] ?? [];
  const next: PlacementState = {
    ...state,
    at: state.at + 1,
    right: state.right + (isRight ? 1 : 0),
    known: isRight ? [...state.known, question.word.key] : state.known,
    asked: state.asked + 1,
  };
  const need = Math.min(PASS, band.length);
  if (next.right >= need && next.at >= band.length) {
    const passed = next.passed + 1;
    const more = (questions[state.band + 1]?.length ?? 0) > 0;
    return { ...next, band: state.band + 1, at: 0, right: 0, passed, done: !more };
  }
  // Stop early once the band can no longer be passed.
  if (next.right + (band.length - next.at) < need || next.at >= band.length) {
    return { ...next, done: true };
  }
  return next;
}

export type PlacementLevel = 'beginner' | 'some' | 'most';

export function placementLevel(passed: number): PlacementLevel {
  if (passed >= 2) {
    return 'most';
  }
  return passed === 1 ? 'some' : 'beginner';
}

/** The unit to start from for a result. */
export function placementStart(level: PlacementLevel, track: LearnTrack): string {
  if (level === 'beginner') {
    return 'f1';
  }
  if (track === 'cantonese') {
    return 'yue-u1';
  }
  return level === 'most' ? 'hsk1-u4' : 'hsk1-u1';
}
