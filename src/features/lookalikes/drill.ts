import { shuffled } from '../../engines/lesson/random';

/**
 * The look-alikes drill: a meaning, and characters of nearly the same shape
 * to pick from (己 已 巳 for "already"). Questions come from the character
 * asked for, then the curated groups that trip up most learners, then the
 * course's own characters and their nearest shapes.
 */

export interface DrillQuestion {
  answer: string;
  /** The answer and up to three look-alikes, shuffled. */
  options: string[];
  /** From the curated groups that most learners mix up. */
  curated: boolean;
}

export interface DrillSource {
  /** A character to start with, from its page. */
  focus?: string | undefined;
  /** Groups of characters often mixed up. */
  groups: readonly string[];
  /** Characters the learner meets, for groups made from their nearest shapes. */
  known: readonly string[];
  /** Characters shaped like one, most alike first. */
  shapes: (char: string) => readonly string[];
  /** A short meaning, or null when there is none to ask with. */
  gloss: (char: string) => string | null;
  seed: string;
  count?: number;
}

export const DRILL_LENGTH = 8;
const OPTIONS = 4;

/** Characters from `chars` with a meaning, and no two meaning the same, so each question has one answer. */
function askable(chars: readonly string[], gloss: DrillSource['gloss']): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const char of chars) {
    const meaning = gloss(char)?.trim().toLowerCase();
    if (!meaning || seen.has(meaning) || out.includes(char)) {
      continue;
    }
    seen.add(meaning);
    out.push(char);
  }
  return out;
}

export function drillQuestions(source: DrillSource): DrillQuestion[] {
  const count = source.count ?? DRILL_LENGTH;
  const group = (char: string): string[] =>
    askable([char, ...source.shapes(char)], source.gloss).slice(0, OPTIONS);
  const first: string[][] = [];
  const curatedGroups = new Set<string[]>();
  if (source.focus) {
    const own = group(source.focus);
    if (own.length >= 2) {
      // The character itself, then its nearest look-alike, so both are asked.
      first.push(own, [own[1] ?? source.focus, ...own.filter((char) => char !== own[1])]);
    }
  }
  // Any of a curated group can be the one asked for.
  const curated = shuffled(source.groups, `${source.seed}:groups`).map((chars) => {
    const members = shuffled(askable(Array.from(chars), source.gloss), `${source.seed}:${chars}`);
    curatedGroups.add(members);
    return members;
  });
  const fromKnown = shuffled(source.known, `${source.seed}:known`).map(group);
  const used = new Set<string>();
  const questions: DrillQuestion[] = [];
  for (const chars of [...first, ...curated, ...fromKnown]) {
    if (questions.length >= count) {
      break;
    }
    const answer = chars[0];
    if (chars.length < 2 || answer === undefined || used.has(answer)) {
      continue;
    }
    used.add(answer);
    const options = shuffled(chars.slice(0, OPTIONS), `${source.seed}:${answer}`);
    questions.push({ answer, options, curated: curatedGroups.has(chars) });
  }
  return questions;
}

/** The first meaning in a dictionary definition: "already; then" → "already". */
export function firstMeaning(definition: string): string | null {
  const meaning = definition.split(/[;,]/)[0]?.trim() ?? '';
  return meaning === '' ? null : meaning;
}
