import type { CourseWord, Exercise, LessonLang } from '../../content/course';
import { jyutpingVariants, pinyinVariants } from './answers';
import { wordId, type WordRef } from './course';
import { generator, scrambled, shuffled } from './random';
import { markedSyllables } from '../romanise/pinyin';

/**
 * Turns an exercise into what the screen shows: the answers to pick from,
 * shuffled the same way every time for the same lesson and question.
 */

export interface Option {
  id: string;
  /** Shown text: a meaning, characters, a reading or a tone number. */
  label: string;
  /** True when the label is Chinese characters. */
  zh: boolean;
}

export interface PickQuestion {
  kind: 'pick';
  options: Option[];
  answer: string;
}

export interface MatchQuestion {
  kind: 'match';
  left: Option[];
  right: Option[];
  /** left id → right id */
  pairs: Record<string, string>;
}

export interface OrderQuestion {
  kind: 'order';
  tiles: Option[];
  /** Tile labels in the right order. */
  answer: string[];
}

export interface TypeQuestion {
  kind: 'type';
  expected: string;
  system: 'pinyin' | 'jyutping';
}

export interface SpeakQuestion {
  kind: 'speak';
  word: string;
  /** The word's reading, CEDICT or Jyutping style: "gong1 zuo4". */
  reading: string;
  system: 'pinyin' | 'jyutping';
}

export type Question = PickQuestion | MatchQuestion | OrderQuestion | TypeQuestion | SpeakQuestion;

export interface QuestionContext {
  index: ReadonlyMap<string, WordRef>;
  lang: LessonLang;
  /** Words to draw wrong answers from, nearest first: this lesson, its unit, then the course. */
  pool: readonly CourseWord[];
  seed: string;
  /** Characters shaped like a character, most alike first, when the look-alikes index is loaded. */
  shapes?: ((char: string) => readonly string[]) | undefined;
}

/**
 * The word as the lesson teaches it: the pool comes first, so a word a later
 * level teaches again with a new sense (等 "to wait", then "etc.") is asked
 * with the sense of the lesson at hand.
 */
export function lookupWord(context: QuestionContext, word: string): CourseWord | null {
  return (
    context.pool.find((each) => each.word === word) ??
    context.index.get(wordId(context.lang, word))?.word ??
    null
  );
}

/** The reading the lesson's language uses, CEDICT or Jyutping style. */
export function readingOf(word: CourseWord, lang: LessonLang): string {
  return (lang === 'zh-HK' ? word.jyutping : word.pinyin) ?? '';
}

/** A reading for display: marked pinyin, or Jyutping as is. */
export function shownReading(reading: string, lang: LessonLang): string {
  return lang === 'zh-HK' ? reading : markedSyllables(reading).join(' ');
}

function option(label: string, zh: boolean): Option {
  return { id: label, label, zh };
}

/** Up to `count` different values from the pool, skipping any in `avoid`, nearest first. */
function distinct(values: readonly string[], avoid: ReadonlySet<string>, count: number): string[] {
  const out: string[] = [];
  const seen = new Set(avoid);
  for (const value of values) {
    if (out.length >= count) {
      break;
    }
    if (!seen.has(value)) {
      seen.add(value);
      out.push(value);
    }
  }
  return out;
}

/** Nearby words first, but in a varied order within the nearest few. */
function nearby<T>(items: readonly T[], seed: string, keep = 8): T[] {
  return [...shuffled(items.slice(0, keep), seed), ...items.slice(keep)];
}

function pick(answer: string, wrong: readonly string[], zh: boolean, seed: string): PickQuestion {
  const options = shuffled([answer, ...wrong], seed).map((label) => option(label, zh));
  return { kind: 'pick', options, answer };
}

/** Words of the same length that share a character look most alike; then the same length. */
function lookAlikes(target: string, pool: readonly CourseWord[], seed: string): string[] {
  const length = Array.from(target).length;
  const chars = new Set(Array.from(target));
  const words = nearby(
    pool.map((word) => word.word).filter((word) => word !== target),
    seed,
    12,
  );
  const score = (word: string): number =>
    (Array.from(word).length === length ? 2 : 0) +
    (Array.from(word).some((ch) => chars.has(ch)) ? 1 : 0);
  return [...words].sort((a, b) => score(b) - score(a));
}

/** A reading to compare: "Ta1 " → "ta1". */
function soundOf(reading: string): string {
  return reading.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * For a single character: the course's characters that look like it, most
 * alike first (己 for 已, 人 for 入). Only course words, so every choice is
 * one the learner meets, and never a variant of the same character. When the
 * question is heard, not read, characters that sound just the same, tone and
 * all, are left out (她 for 他; 马 stays for 妈).
 */
function shapeAlikes(target: string, context: QuestionContext, heard: boolean): string[] {
  if (!context.shapes || Array.from(target).length !== 1) {
    return [];
  }
  const inCourse = new Map(context.pool.map((word) => [word.word, word]));
  const self = lookupWord(context, target);
  const sound = self ? soundOf(readingOf(self, context.lang)) : '';
  return context.shapes(target).filter((char) => {
    const word = inCourse.get(char);
    if (char === target || !word) {
      return false;
    }
    return !heard || sound === '' || soundOf(readingOf(word, context.lang)) !== sound;
  });
}

export function buildQuestion(exercise: Exercise, context: QuestionContext): Question {
  const seed = `${context.seed}:${exercise.type}`;
  switch (exercise.type) {
    case 'meaning': {
      const word = lookupWord(context, exercise.word);
      const gloss = word?.gloss ?? exercise.word;
      const wrong = distinct(
        nearby(
          context.pool.map((other) => other.gloss),
          seed,
        ),
        new Set([gloss]),
        3,
      );
      return pick(gloss, wrong, false, seed);
    }
    case 'hanzi':
    case 'listen': {
      const wrong = distinct(
        [
          ...(exercise.distractors ?? []),
          ...shapeAlikes(exercise.word, context, exercise.type === 'listen'),
          ...lookAlikes(exercise.word, context.pool, seed),
        ],
        new Set([exercise.word]),
        3,
      );
      return pick(exercise.word, wrong, true, seed);
    }
    case 'reading': {
      const word = lookupWord(context, exercise.word);
      const reading = word ? readingOf(word, context.lang) : '';
      const answer = shownReading(reading, context.lang);
      const random = generator(seed);
      const wrong =
        context.lang === 'zh-HK'
          ? jyutpingVariants(reading, 3, random)
          : pinyinVariants(reading, 3, random);
      return pick(answer, wrong, false, seed);
    }
    case 'tone': {
      const tone = /([1-6])$/.exec(exercise.syllable)?.[1] ?? '5';
      const tones =
        context.lang === 'zh-HK' ? ['1', '2', '3', '4', '5', '6'] : ['1', '2', '3', '4'];
      return { kind: 'pick', options: tones.map((t) => option(t, false)), answer: tone };
    }
    case 'fill':
      return pick(
        exercise.answer,
        exercise.choices.filter((choice) => choice !== exercise.answer),
        true,
        seed,
      );
    case 'choice':
      return pick(
        exercise.answer,
        exercise.choices.filter((choice) => choice !== exercise.answer),
        /\p{Script=Han}/u.test(exercise.choices.join('')),
        seed,
      );
    case 'match': {
      const words = exercise.words.map((word) => ({
        word,
        gloss: lookupWord(context, word)?.gloss ?? word,
      }));
      const pairs: Record<string, string> = {};
      for (const { word, gloss } of words) {
        pairs[word] = `${word}=${gloss}`;
      }
      return {
        kind: 'match',
        left: shuffled(words, `${seed}:left`).map(({ word }) => option(word, true)),
        right: shuffled(words, `${seed}:right`).map(({ word, gloss }) => ({
          id: `${word}=${gloss}`,
          label: gloss,
          zh: false,
        })),
        pairs,
      };
    }
    case 'order':
      return {
        kind: 'order',
        tiles: scrambled(
          exercise.tiles.map((tile, i) => ({ id: `${String(i)}:${tile}`, label: tile, zh: true })),
          seed,
        ),
        answer: exercise.tiles,
      };
    case 'speak': {
      const word = lookupWord(context, exercise.word);
      return {
        kind: 'speak',
        word: exercise.word,
        reading: word ? readingOf(word, context.lang) : '',
        system: context.lang === 'zh-HK' ? 'jyutping' : 'pinyin',
      };
    }
    case 'type': {
      const word = lookupWord(context, exercise.word);
      return {
        kind: 'type',
        expected: word ? readingOf(word, context.lang) : '',
        system: context.lang === 'zh-HK' ? 'jyutping' : 'pinyin',
      };
    }
  }
}
