import type { CourseWord, Exercise, Lesson, Unit, WordSet } from '../../content/course';

/**
 * Word sets as lessons. The units teach the words their topic needs; every
 * other HSK word of the level comes in a set of about ten, most common first,
 * after the lessons of a unit (scripts/build-word-sets.mjs makes the sets).
 * The exercises are made from the words alone, the same way every time, so a
 * set lesson works like any other: its words come one by one, then practice,
 * then review.
 */

const syllables = (word: CourseWord): number => (word.pinyin ?? '').split(' ').length;

/** Words whose meaning is not already on another word of the group, so a match has one answer a pair. */
function distinctMeanings(words: readonly CourseWord[]): CourseWord[] {
  const seen = new Set<string>();
  return words.filter((word) => {
    const key = word.gloss.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/**
 * For each half of the set: every word once, read (pick its meaning) or
 * recalled (pick its characters), in turn; then a match of the half and one
 * word by ear. To finish: a reading, typing pinyin, and saying a word aloud.
 */
export function setExercises(words: readonly CourseWord[]): Exercise[] {
  const cut = Math.ceil(words.length / 2);
  const halves = [words.slice(0, cut), words.slice(cut)].filter((half) => half.length > 0);
  const exercises: Exercise[] = [];
  halves.forEach((half, h) => {
    half.forEach((word, i) => {
      exercises.push(
        (i + h) % 2 === 0
          ? { type: 'meaning', word: word.word }
          : { type: 'hanzi', word: word.word },
      );
    });
    const match = distinctMeanings(half).slice(0, 5);
    if (match.length >= 3) {
      exercises.push({ type: 'match', words: match.map((word) => word.word) });
    }
    const heard = half[1] ?? half[0];
    if (heard) {
      exercises.push({ type: 'listen', word: heard.word });
    }
  });
  const last = halves[halves.length - 1] ?? [];
  const longer = (list: readonly CourseWord[]): CourseWord | undefined =>
    list.find((word) => syllables(word) >= 2) ?? list[0];
  const read = longer(last.slice(2)) ?? longer(last);
  const typed = [...(halves[0] ?? [])].sort((a, b) => syllables(a) - syllables(b))[0];
  const said = longer(halves[0]?.slice(2) ?? []) ?? words[0];
  if (read) {
    exercises.push({ type: 'reading', word: read.word });
  }
  if (typed) {
    exercises.push({ type: 'type', word: typed.word });
  }
  if (said) {
    exercises.push({ type: 'speak', word: said.word });
  }
  return exercises;
}

/** A set as a lesson; `number` counts the sets of its level from 1, so titles are unique: "HSK 2 words 17". */
export function setLesson(set: WordSet, number: number): Lesson {
  return {
    id: set.id,
    title: `HSK ${String(set.level)} words ${String(number)}`,
    why: `${String(set.words.length)} common HSK ${String(set.level)} words, most useful first: each with its reading, meaning and sound.`,
    lang: 'zh-Hans',
    words: set.words,
    notes: [],
    exercises: setExercises(set.words),
  };
}

/** The units with their word sets after their own lessons. Sets for a unit not in the course are left out. */
export function withWordSets(units: readonly Unit[], sets: readonly WordSet[]): Unit[] {
  const counted = new Map<number, number>();
  return units.map((unit) => {
    const own = sets.filter((set) => set.unit === unit.id);
    if (own.length === 0) {
      return unit;
    }
    const lessons = own.map((set) => {
      const number = (counted.get(set.level) ?? 0) + 1;
      counted.set(set.level, number);
      return setLesson(set, number);
    });
    return { ...unit, lessons: [...unit.lessons, ...lessons] };
  });
}
