import { describe, expect, it } from 'vitest';
import pictures from '../../content/pictures.json';
import type { Exercise, LessonLang } from '../../src/content/course';
import { exerciseWords, lessonPlaces, wordId, wordPool } from '../../src/engines/lesson/course';
import { buildQuestion, readingOf } from '../../src/engines/lesson/questions';
import { COURSE, MISSING_UNITS, WORD_SETS, WORDS } from '../../src/features/learn/courseData';

const HAN = /\p{Script=Han}/u;
const places = lessonPlaces(COURSE.units);

/** Exercises that must name a word the course teaches. */
const NEEDS_WORD: readonly Exercise['type'][] = ['meaning', 'reading', 'type', 'match'];

function checkExercise(exercise: Exercise, lang: LessonLang, where: string): void {
  for (const word of exercise.type === 'match' ? exercise.words : []) {
    expect(WORDS.has(wordId(lang, word)), `${where}: match word ${word}`).toBe(true);
  }
  if ('word' in exercise && NEEDS_WORD.includes(exercise.type)) {
    expect(
      WORDS.has(wordId(lang, exercise.word)),
      `${where}: ${exercise.type} ${exercise.word}`,
    ).toBe(true);
  }
  if (exercise.type === 'reading' || exercise.type === 'type') {
    const word = WORDS.get(wordId(lang, exercise.word))?.word;
    expect(word && readingOf(word, lang), `${where}: reading of ${exercise.word}`).toBeTruthy();
  }
  if (exercise.type === 'fill' || exercise.type === 'choice') {
    expect(exercise.choices, `${where}: answer among choices`).toContain(exercise.answer);
    expect(new Set(exercise.choices).size, `${where}: distinct choices`).toBe(
      exercise.choices.length,
    );
  }
  if (exercise.type === 'tone') {
    expect(exercise.syllable, `${where}: tone`).toMatch(
      lang === 'zh-HK' ? /[a-z]+[1-6]$/ : /[a-zü]+[1-4]$/,
    );
  }
  if (exercise.type === 'hanzi' || exercise.type === 'listen') {
    expect(exercise.distractors ?? [], `${where}: distractors`).not.toContain(exercise.word);
  }
}

describe('the course', () => {
  it('has every unit order.json lists, and a unit for every word set', () => {
    expect(MISSING_UNITS).toEqual([]);
    const units = new Set(COURSE.units.map((unit) => unit.id));
    expect(WORD_SETS.filter((set) => !units.has(set.unit)).map((set) => set.id)).toEqual([]);
  });

  it('teaches a Mandarin word once a level, in a unit or in a word set', () => {
    // Another reading is another word: 只 zhī (the measure word), 只 zhǐ (only).
    const key = (word: { word: string; pinyin?: string | undefined }, level: string): string =>
      `${word.word}|${(word.pinyin ?? '').toLowerCase()}@${level}`;
    const inSets = WORD_SETS.flatMap((set) =>
      set.words.map((word) => key(word, String(set.level))),
    );
    expect(new Set(inSets).size).toBe(inSets.length);
    const setIds = new Set(WORD_SETS.map((set) => set.id));
    const inUnits = new Set(
      places
        .filter(
          ({ unit, lesson }) =>
            lesson.lang === 'zh-Hans' && !setIds.has(lesson.id) && unit.level !== 'foundations',
        )
        .flatMap(({ unit, lesson }) => lesson.words.map((word) => key(word, unit.level.slice(3)))),
    );
    expect(inSets.filter((word) => inUnits.has(word))).toEqual([]);
  });

  it('has unique ids', () => {
    const ids = [
      ...COURSE.units.map((unit) => unit.id),
      ...places.map((place) => place.lesson.id),
      ...COURSE.stories.map((story) => story.id),
      ...COURSE.tests.map((test) => test.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('links lessons to stories and tests to units', () => {
    const stories = new Set(COURSE.stories.map((story) => story.id));
    for (const { lesson } of places) {
      if (lesson.story) {
        expect(stories.has(lesson.story), lesson.id).toBe(true);
      }
    }
    for (const test of COURSE.tests) {
      expect(
        COURSE.units.some((unit) => unit.id === test.after),
        test.id,
      ).toBe(true);
    }
  });

  it('writes Mandarin words with pinyin and Cantonese words with Jyutping, a syllable a character', () => {
    for (const { word, lang } of WORDS.values()) {
      const reading = readingOf(word, lang);
      const chars = Array.from(word.word).filter((ch) => HAN.test(ch));
      expect(reading.split(' ').length, `${word.word} ${reading}`).toBe(chars.length);
      if (lang === 'zh-HK') {
        expect(word.jyutping, word.word).toMatch(/^([a-z]+[1-6] ?)+$/);
      } else {
        expect(word.pinyin, word.word).toMatch(/^([A-Za-zü:]+[1-5] ?)+$/);
      }
    }
  });

  it('only practises words and answers that exist', () => {
    for (const { lesson } of places) {
      lesson.exercises.forEach((exercise, i) => {
        checkExercise(exercise, lesson.lang, `${lesson.id} #${String(i + 1)}`);
      });
    }
    for (const test of COURSE.tests) {
      for (const section of test.sections) {
        section.items.forEach((exercise, i) => {
          checkExercise(exercise, test.lang, `${test.id} ${section.id} #${String(i + 1)}`);
          for (const word of exerciseWords(exercise).slice(0, 1)) {
            if (exercise.type !== 'order' && exercise.type !== 'fill') {
              expect(WORDS.has(wordId(test.lang, word)), `${test.id}: ${word}`).toBe(true);
            }
          }
        });
      }
    }
  });

  it('builds every question with distinct answers, one of them right', () => {
    for (const { unit, lesson } of places) {
      const pool = wordPool(COURSE, lesson.lang, lesson.words, unit);
      lesson.exercises.forEach((exercise, i) => {
        const where = `${lesson.id} #${String(i + 1)}`;
        const question = buildQuestion(exercise, {
          index: WORDS,
          lang: lesson.lang,
          pool,
          seed: where,
        });
        if (question.kind === 'pick') {
          const labels = question.options.map((option) => option.label);
          expect(new Set(labels).size, `${where}: distinct`).toBe(labels.length);
          expect(labels, where).toContain(question.answer);
          expect(labels.length, `${where}: enough answers`).toBeGreaterThanOrEqual(
            exercise.type === 'choice' || exercise.type === 'fill' ? 2 : 3,
          );
        } else if (question.kind === 'match') {
          const glosses = question.right.map((option) => option.label);
          expect(new Set(glosses).size, `${where}: distinct meanings`).toBe(glosses.length);
        } else if (question.kind === 'type') {
          expect(question.expected, where).not.toBe('');
        }
      });
    }
  });

  it('gives each story a picture and answerable questions', () => {
    const words: Record<string, string> = pictures.pictures;
    for (const story of COURSE.stories) {
      expect(words[story.picture], story.id).toBeDefined();
      for (const question of story.questions) {
        expect(question.choices, story.id).toContain(question.answer);
      }
    }
  });
});
