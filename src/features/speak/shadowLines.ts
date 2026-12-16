import type { Course, Example, LessonLang } from '../../content/course';
import { speechChars, type CharResult } from '../../engines/align/align';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment } from '../../engines/dictionary/segment';
import { unitsFor, type LearnTrack } from '../../engines/lesson/course';
import type { ReadingKind } from '../words/reading';

/** Lines to shadow: the graded stories and the example sentences of each unit. */

export interface ShadowGroup {
  id: string;
  title: string;
  zh: string;
  lines: Example[];
}

/** Long enough to be worth saying, short enough to say in one go. */
const MIN_CHARS = 2;
const MAX_CHARS = 24;

const sayable = (line: Example): boolean => {
  const count = speechChars(line.zh).length;
  return count >= MIN_CHARS && count <= MAX_CHARS;
};

function unique(lines: Example[]): Example[] {
  const seen = new Set<string>();
  return lines.filter((line) => {
    if (seen.has(line.zh)) {
      return false;
    }
    seen.add(line.zh);
    return true;
  });
}

export function shadowGroups(course: Course, lang: LessonLang, track: LearnTrack): ShadowGroup[] {
  const stories = course.stories.map((story) => {
    const native = story.lang === lang;
    const lines = native
      ? story.lines
      : story.lines.map((line) => ({ zh: line.alternate, en: line.en }));
    return {
      id: `story:${story.id}`,
      title: story.title,
      zh: native ? story.zh : story.alternateTitle,
      lines: unique(lines.filter(sayable)),
    };
  });
  const units = unitsFor(course, track).map((unit) => {
    const lines = unit.lessons
      .filter((lesson) => lesson.lang === lang)
      .flatMap((lesson) => [
        ...(lesson.grammar?.examples ?? []),
        ...lesson.notes.flatMap((note) => note.examples),
      ]);
    return {
      id: `unit:${unit.id}`,
      title: `${unit.label} · ${unit.title}`,
      zh: unit.zh,
      lines: unique(lines.filter(sayable)),
    };
  });
  return [...units, ...stories].filter((group) => group.lines.length > 0);
}

const syllablesOf = (reading: string): string[] =>
  reading
    .trim()
    .split(/\s+/)
    .filter((syllable) => syllable !== '');

/**
 * The sound of each character of a line, in the order `speechChars` gives
 * them, read as words in context (so 行 in 银行 is háng). Null where the
 * dictionary does not know, or when the line has digits that are spoken as
 * other characters.
 */
export function lineSounds(
  text: string,
  dictionary: Dictionary,
  kind: ReadingKind,
): (string | null)[] {
  const wanted = speechChars(text);
  const sounds: (string | null)[] = [];
  for (const token of segment(text, dictionary)) {
    if (!token.han) {
      continue;
    }
    const chars = Array.from(token.text);
    const reading = token.entry ? syllablesOf(token.entry[kind]) : [];
    chars.forEach((_, i) => {
      sounds.push(reading.length === chars.length ? (reading[i] ?? null) : null);
    });
  }
  return sounds.length === wanted.length ? sounds : wanted.map(() => null);
}

/** The usual sound of a single character, in either script. */
export function soundOf(
  dictionary: Dictionary,
  kind: ReadingKind,
): (char: string) => string | null {
  return (char) => {
    for (const entry of dictionary.lookup(char)) {
      const reading = syllablesOf(entry[kind]);
      if (reading.length === 1 && reading[0]) {
        return reading[0];
      }
    }
    return null;
  };
}

export interface MarkedChar {
  /** As shown (in the learner's script). */
  shown: string;
  result: CharResult | null;
}

const HAN = /\p{Script=Han}/u;

/**
 * The line as shown, each Chinese character paired with its result.
 * `shown` is the line converted to the learner's script, character for
 * character; when the conversion changed its length, the line is shown as
 * written.
 */
export function markLine(text: string, shown: string, chars: readonly CharResult[]): MarkedChar[] {
  const written = Array.from(text);
  const display = Array.from(shown);
  const same = display.length === written.length;
  let next = 0;
  return written.map((char, i) => {
    const result = chars[next];
    const matched = HAN.test(char) && result?.char === char ? result : null;
    if (matched) {
      next += 1;
    }
    return { shown: same ? (display[i] ?? char) : char, result: matched };
  });
}
