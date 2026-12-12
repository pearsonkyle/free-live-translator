import type {
  Course,
  CourseWord,
  Exercise,
  Lesson,
  LessonLang,
  LevelTest,
  Story,
  Unit,
} from '../../content/course';
import type { WordEntry } from '../dictionary/types';

/** Finding things in the course, and where the learner is in it. */

export type LearnTrack = 'mandarin' | 'cantonese' | 'both';

export interface WordRef {
  word: CourseWord;
  lang: LessonLang;
  /** The lesson that teaches it, or null for a story's own words. */
  lessonId: string | null;
}

export function wordId(lang: LessonLang, word: string): string {
  return `${lang}|${word}`;
}

/** Every word the course teaches, by language and written form; the first lesson to teach it wins. */
export function indexWords(course: Course): Map<string, WordRef> {
  const index = new Map<string, WordRef>();
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      for (const word of lesson.words) {
        const id = wordId(lesson.lang, word.word);
        if (!index.has(id)) {
          index.set(id, { word, lang: lesson.lang, lessonId: lesson.id });
        }
      }
    }
  }
  for (const story of course.stories) {
    for (const word of story.words) {
      const id = wordId(story.lang, word.word);
      if (!index.has(id)) {
        index.set(id, { word, lang: story.lang, lessonId: null });
      }
    }
  }
  return index;
}

/** The key review cards use: always the Simplified form. */
export function cardKey(word: CourseWord): string {
  return word.simplified ?? word.word;
}

/** A dictionary entry for a course word, so the usual reading code can show it. */
export function entryOf(word: CourseWord): WordEntry {
  return {
    simplified: cardKey(word),
    traditional: word.traditional ?? word.word,
    pinyin: word.pinyin ?? '',
    jyutping: word.jyutping ?? '',
    // Course words win in segmentation over the base dictionary's split.
    frequency: 1_000_000,
    hsk: 0,
    definitions: [word.gloss],
  };
}

export function unitsFor(course: Course, track: LearnTrack): Unit[] {
  return course.units.filter((unit) => track === 'both' || unit.tracks.includes(track));
}

export interface LessonPlace {
  unit: Unit;
  lesson: Lesson;
  /** Position in the unit, from 0. */
  index: number;
}

export function lessonPlaces(units: readonly Unit[]): LessonPlace[] {
  return units.flatMap((unit) => unit.lessons.map((lesson, index) => ({ unit, lesson, index })));
}

export function findLesson(course: Course, id: string): LessonPlace | null {
  return lessonPlaces(course.units).find((place) => place.lesson.id === id) ?? null;
}

export function findStory(course: Course, id: string): Story | null {
  return course.stories.find((story) => story.id === id) ?? null;
}

export function findTest(course: Course, id: string): LevelTest | null {
  return course.tests.find((test) => test.id === id) ?? null;
}

/** Progress ids: one table holds lessons, stories and tests. */
export const progressId = {
  lesson: (id: string): string => `lesson:${id}`,
  story: (id: string): string => `story:${id}`,
  test: (id: string): string => `test:${id}`,
};

/**
 * The lesson to do next: the first not done from the starting unit on (the
 * placement test or persona can move the start), then any not done before it.
 */
export function nextLesson(
  units: readonly Unit[],
  done: ReadonlySet<string>,
  start: string | null = null,
): LessonPlace | null {
  const places = lessonPlaces(units);
  const from = Math.max(
    0,
    places.findIndex((place) => place.unit.id === start),
  );
  const open = (place: LessonPlace): boolean => !done.has(place.lesson.id);
  return places.slice(from).find(open) ?? places.slice(0, from).find(open) ?? null;
}

export function unitProgress(
  unit: Unit,
  done: ReadonlySet<string>,
): { done: number; total: number } {
  return {
    done: unit.lessons.filter((lesson) => done.has(lesson.id)).length,
    total: unit.lessons.length,
  };
}

/** The written forms an exercise practises; the caller keeps those the course teaches. */
export function exerciseWords(exercise: Exercise): string[] {
  switch (exercise.type) {
    case 'meaning':
    case 'hanzi':
    case 'reading':
    case 'listen':
    case 'type':
    case 'speak':
      return [exercise.word];
    case 'match':
      return exercise.words;
    case 'order':
      return exercise.tiles;
    case 'fill':
      return [exercise.answer];
    case 'tone':
    case 'choice':
      return [];
  }
}

/** The tests offered after a unit. */
export function testsAfter(course: Course, unitId: string): LevelTest[] {
  return course.tests.filter((test) => test.after === unitId);
}

/**
 * Words to draw wrong answers from, nearest first: the lesson's own, then its
 * unit's, then the rest of the course in the same language.
 */
export function wordPool(
  course: Course,
  lang: LessonLang,
  own: readonly CourseWord[],
  unit: Unit | null,
): CourseWord[] {
  const seen = new Set<string>();
  const out: CourseWord[] = [];
  const add = (words: readonly CourseWord[]): void => {
    for (const word of words) {
      if (!seen.has(word.word)) {
        seen.add(word.word);
        out.push(word);
      }
    }
  };
  add(own);
  const sameLang = (lesson: Lesson): boolean => lesson.lang === lang;
  for (const lesson of unit?.lessons.filter(sameLang) ?? []) {
    add(lesson.words);
  }
  for (const other of course.units) {
    for (const lesson of other.lessons.filter(sameLang)) {
      add(lesson.words);
    }
  }
  return out;
}
