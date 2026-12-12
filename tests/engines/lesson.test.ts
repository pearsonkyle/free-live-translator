import { describe, expect, it } from 'vitest';
import type { Course, LevelTest, Unit } from '../../src/content/course';
import { Dictionary } from '../../src/engines/dictionary/dictionary';
import { OverlayDictionary } from '../../src/engines/dictionary/overlay';
import {
  checkJyutping,
  checkPinyin,
  jyutpingVariants,
  pinyinVariants,
  typedTones,
} from '../../src/engines/lesson/answers';
import {
  cardKey,
  findLesson,
  indexWords,
  nextLesson,
  unitProgress,
  unitsFor,
  wordPool,
} from '../../src/engines/lesson/course';
import {
  answerPlacement,
  currentQuestion,
  PER_BAND,
  placementLevel,
  placementQuestions,
  placementStart,
  plainGloss,
  startPlacement,
  type PlacementWord,
} from '../../src/engines/lesson/placement';
import { buildQuestion } from '../../src/engines/lesson/questions';
import { generator, hashSeed, scrambled, shuffled } from '../../src/engines/lesson/random';
import {
  advance,
  answer,
  current,
  finished,
  lessonXp,
  playable,
  progress,
  score,
  startRun,
  wordRatings,
} from '../../src/engines/lesson/run';
import { testItems, testResult } from '../../src/engines/lesson/test';
import { personaDefaults, personaStart } from '../../src/features/learn/persona';
import { COURSE, WORDS } from '../../src/features/learn/courseData';
import { fixtureDictionary } from './fixtures';

describe('seeded shuffles', () => {
  it('are repeatable and keep every item', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(shuffled(items, 'x')).toEqual(shuffled(items, 'x'));
    expect([...shuffled(items, 'x')].sort()).toEqual(items);
    expect(hashSeed('x')).toBe(hashSeed('x'));
    expect(hashSeed('x')).not.toBe(hashSeed('y'));
    const random = generator(1);
    for (let i = 0; i < 100; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('scramble never leaves the original order', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      expect(scrambled(['我', '是'], seed)).toEqual(['是', '我']);
      expect(scrambled(['我', '是', '学生'], seed)).not.toEqual(['我', '是', '学生']);
    }
    expect(scrambled(['一'], 1)).toEqual(['一']);
  });
});

describe('typed answers', () => {
  it('reads tones from numbers or marks', () => {
    expect(typedTones('gong1zuo4')).toEqual([1, 4]);
    expect(typedTones('gōngzuò')).toEqual([1, 4]);
    expect(typedTones('mama')).toEqual([]);
  });

  it('checks pinyin letters first, then tones', () => {
    expect(checkPinyin('gong1zuo4', 'gong1 zuo4')).toBe('right');
    expect(checkPinyin('gōng zuò', 'gong1 zuo4')).toBe('right');
    expect(checkPinyin('gongzuo', 'gong1 zuo4')).toBe('toneless');
    expect(checkPinyin('gong2zuo4', 'gong1 zuo4')).toBe('tones');
    expect(checkPinyin('kafei', 'gong1 zuo4')).toBe('wrong');
    expect(checkPinyin('', 'gong1 zuo4')).toBe('wrong');
    // The neutral tone is not typed.
    expect(checkPinyin('ma1ma', 'ma1 ma5')).toBe('right');
  });

  it('checks Jyutping the same way', () => {
    expect(checkJyutping('m4 goi1', 'm4 goi1')).toBe('right');
    expect(checkJyutping('m4goi1', 'm4 goi1')).toBe('right');
    expect(checkJyutping('m goi', 'm4 goi1')).toBe('toneless');
    expect(checkJyutping('m4 goi2', 'm4 goi1')).toBe('tones');
    expect(checkJyutping('do ze', 'm4 goi1')).toBe('wrong');
  });

  it('makes other readings with the same syllables', () => {
    const pinyin = pinyinVariants('gong1 zuo4', 3, generator(3));
    expect(pinyin).toHaveLength(3);
    expect(new Set(pinyin).size).toBe(3);
    expect(pinyin).not.toContain('gōng zuò');
    for (const variant of pinyin) {
      expect(variant.normalize('NFD').replace(/\p{M}/gu, '')).toBe('gong zuo');
    }
    const jyutping = jyutpingVariants('si5', 3, generator(3));
    expect(jyutping).toHaveLength(3);
    expect(jyutping).not.toContain('si5');
    expect(jyutping.every((variant) => /^si[1-6]$/.test(variant))).toBe(true);
  });
});

describe('lesson runs', () => {
  it('brings a first miss back once at the end', () => {
    let run = startRun(3);
    expect(current(run)).toBe(0);
    run = advance(answer(run, 'wrong'));
    expect(run.order).toEqual([0, 1, 2, 0]);
    run = advance(answer(run, 'right'));
    run = advance(answer(run, 'hinted'));
    expect(progress(run)).toBe(0.75);
    expect(current(run)).toBe(0);
    // The retry does not change the first outcome, and a second miss does not queue again.
    run = advance(answer(run, 'wrong'));
    expect(finished(run)).toBe(true);
    expect(run.first).toEqual(['wrong', 'right', 'hinted']);
    expect(score(run.first)).toBe(50);
    expect(lessonXp(run.first)).toBe(12);
  });

  it('does not retry in tests', () => {
    const run = advance(answer(startRun(2), 'wrong', false));
    expect(run.order).toEqual([0, 1]);
  });

  it('rates each word by its worst first try', () => {
    const ratings = wordRatings(
      [['你好'], ['你好', '我'], []],
      ['right', 'hinted', 'wrong'],
      ['你好', '我', '是'],
    );
    expect(Object.fromEntries(ratings)).toEqual({ 你好: 2, 我: 2, 是: 3 });
  });

  it('leaves listening out without a voice', () => {
    const lesson = findLesson(COURSE, 'hsk1-u1-l1')?.lesson;
    const exercises = lesson?.exercises ?? [];
    expect(playable(exercises, true)).toHaveLength(exercises.length);
    expect(playable(exercises, false).some((exercise) => exercise.type === 'listen')).toBe(false);
  });
});

describe('the course', () => {
  const unit = (id: string, lessons: string[]): Unit => ({
    id,
    label: id,
    title: id,
    zh: '课',
    level: 'hsk1',
    tracks: ['mandarin'],
    summary: '',
    lessons: lessons.map((lesson) => ({
      id: lesson,
      title: lesson,
      why: '',
      lang: 'zh-Hans',
      words: [{ word: lesson, gloss: lesson }],
      notes: [],
      exercises: [],
    })),
  });
  const units = [unit('a', ['a1', 'a2']), unit('b', ['b1', 'b2'])];

  it('finds the next lesson from the starting unit, then any left before it', () => {
    expect(nextLesson(units, new Set())?.lesson.id).toBe('a1');
    expect(nextLesson(units, new Set(['a1']))?.lesson.id).toBe('a2');
    expect(nextLesson(units, new Set(), 'b')?.lesson.id).toBe('b1');
    expect(nextLesson(units, new Set(['b1', 'b2']), 'b')?.lesson.id).toBe('a1');
    expect(nextLesson(units, new Set(['a1', 'a2', 'b1', 'b2']))).toBeNull();
    expect(nextLesson(units, new Set(), 'no-such-unit')?.lesson.id).toBe('a1');
  });

  it('counts lessons done in a unit', () => {
    expect(unitProgress(units[0] as Unit, new Set(['a2', 'b1']))).toEqual({ done: 1, total: 2 });
  });

  it('keeps each track to its own units', () => {
    const mandarin = unitsFor(COURSE, 'mandarin').map((u) => u.id);
    const cantonese = unitsFor(COURSE, 'cantonese').map((u) => u.id);
    expect(mandarin).toContain('hsk1-u4');
    expect(mandarin).not.toContain('yue-u1');
    expect(cantonese).toContain('yue-u1');
    expect(cantonese).not.toContain('hsk1-u1');
    expect(cantonese).toContain('f1');
    expect(unitsFor(COURSE, 'both')).toHaveLength(COURSE.units.length);
  });

  it('draws wrong answers from the lesson first, then its unit, then the course', () => {
    const place = findLesson(COURSE, 'hsk1-u4-l1');
    if (!place) {
      throw new Error('no lesson');
    }
    const pool = wordPool(COURSE, 'zh-Hans', place.lesson.words, place.unit);
    expect(pool.slice(0, place.lesson.words.length)).toEqual(place.lesson.words);
    expect(new Set(pool.map((word) => word.word)).size).toBe(pool.length);
    const cantonese = new Set(
      [...WORDS.values()].filter((ref) => ref.lang === 'zh-HK').map((ref) => ref.word),
    );
    expect(pool.some((word) => cantonese.has(word) && !word.pinyin)).toBe(false);
  });

  it('indexes words by language, keyed by Simplified for cards', () => {
    const course: Course = { gloss: 'en', units, stories: [], tests: [] };
    expect([...indexWords(course).keys()]).toEqual([
      'zh-Hans|a1',
      'zh-Hans|a2',
      'zh-Hans|b1',
      'zh-Hans|b2',
    ]);
    expect(cardKey({ word: '飲茶', simplified: '饮茶', gloss: 'yum cha' })).toBe('饮茶');
    expect(cardKey({ word: '你好', gloss: 'hello' })).toBe('你好');
  });

  it('builds questions whose answer is among the options', () => {
    const place = findLesson(COURSE, 'hsk1-u1-l1');
    if (!place) {
      throw new Error('no lesson');
    }
    const pool = wordPool(COURSE, 'zh-Hans', place.lesson.words, place.unit);
    for (const [i, exercise] of place.lesson.exercises.entries()) {
      const context = { index: WORDS, lang: place.lesson.lang, pool, seed: `t#${String(i)}` };
      const question = buildQuestion(exercise, context);
      expect(buildQuestion(exercise, context)).toEqual(question);
      if (question.kind === 'pick') {
        expect(question.options.map((option) => option.id)).toContain(question.answer);
      } else if (question.kind === 'order') {
        expect([...question.tiles.map((tile) => tile.label)].sort()).toEqual(
          [...question.answer].sort(),
        );
        expect(question.tiles.map((tile) => tile.label)).not.toEqual(question.answer);
      } else if (question.kind === 'match') {
        expect(Object.keys(question.pairs)).toHaveLength(question.left.length);
      } else if (question.kind === 'speak') {
        expect(question.reading).not.toBe('');
      } else {
        expect(question.expected).not.toBe('');
      }
    }
  });
});

describe('look-alike wrong answers', () => {
  const shapes: Record<string, string> = { 他: '她也氿', 妈: '吗马好', 好: '妈她' };
  const context = (seed: string) => ({
    index: WORDS,
    lang: 'zh-Hans' as const,
    pool: COURSE.units
      .flatMap((unit) => unit.lessons)
      .filter((lesson) => lesson.lang === 'zh-Hans')
      .flatMap((lesson) => lesson.words),
    seed,
    shapes: (char: string) => Array.from(shapes[char] ?? ''),
  });

  it('puts course characters of nearly the same shape first', () => {
    const question = buildQuestion({ type: 'hanzi', word: '妈' }, context('a'));
    if (question.kind !== 'pick') {
      throw new Error('not a pick question');
    }
    expect(question.options.map((option) => option.id).sort()).toEqual(['吗', '好', '妈', '马']);
  });

  it('leaves out characters that sound just the same when the question is heard', () => {
    const read = buildQuestion({ type: 'hanzi', word: '他' }, context('b'));
    const heard = buildQuestion({ type: 'listen', word: '他' }, context('b'));
    if (read.kind !== 'pick' || heard.kind !== 'pick') {
      throw new Error('not pick questions');
    }
    expect(read.options.map((option) => option.id)).toContain('她');
    expect(heard.options.map((option) => option.id)).not.toContain('她');
    // Not a course word: never offered, even though it looks alike.
    expect(read.options.map((option) => option.id)).not.toContain('氿');
  });

  it('keeps the old wrong answers for words of more than one character', () => {
    const plain = buildQuestion(
      { type: 'hanzi', word: '你好' },
      { ...context('c'), shapes: undefined },
    );
    expect(buildQuestion({ type: 'hanzi', word: '你好' }, context('c'))).toEqual(plain);
  });
});

describe('the overlay dictionary', () => {
  it('puts course words first and falls back to the base', () => {
    const base = fixtureDictionary();
    const overlay = new OverlayDictionary(base, [
      {
        simplified: '唔该',
        traditional: '唔該',
        pinyin: '',
        jyutping: 'm4 goi1',
        frequency: 1_000_000,
        hsk: 0,
        definitions: ['thank you (for a service)'],
      },
    ]);
    expect(overlay.first('唔該')?.jyutping).toBe('m4 goi1');
    expect(overlay.first('工作')).toEqual(base.first('工作'));
    expect(overlay.has('唔该')).toBe(true);
    expect(overlay.has('工作')).toBe(true);
    expect(overlay.has('不存在')).toBe(false);
    expect(overlay.maxLength).toBeGreaterThanOrEqual(base.maxLength);
    expect(new Dictionary().has('工作')).toBe(false);
  });
});

describe('the placement test', () => {
  const band = (prefix: string): PlacementWord[] =>
    Array.from({ length: 8 }, (_, i) => ({
      key: `${prefix}${String(i)}`,
      written: `${prefix}${String(i)}`,
      gloss: `${prefix} meaning ${String(i)}`,
    }));
  const questions = placementQuestions([band('a'), band('b'), band('c')], 'seed');

  it('picks plain glosses', () => {
    expect(plainGloss(['surname Wang', 'king (old)', 'to rule'])).toBe('king');
    expect(plainGloss(['variant of 着', 'CL:个'])).toBeNull();
    expect(plainGloss(['a very long definition that would make the question unfair'])).toBeNull();
  });

  it('asks a few words of each band, the answer among four distinct meanings', () => {
    expect(questions.map((b) => b.length)).toEqual([PER_BAND, PER_BAND, PER_BAND]);
    for (const question of questions.flat()) {
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(question.options).toContain(question.word.gloss);
    }
  });

  it('moves up a band when it is passed and stops at the first band missed', () => {
    let state = startPlacement(questions);
    for (let i = 0; i < PER_BAND; i += 1) {
      state = answerPlacement(
        state,
        questions,
        currentQuestion(state, questions)?.word.gloss ?? null,
      );
    }
    expect(state).toMatchObject({ band: 1, at: 0, passed: 1, done: false });
    // Two "don't know"s in a row leave the band out of reach.
    state = answerPlacement(state, questions, null);
    expect(state.done).toBe(false);
    state = answerPlacement(state, questions, null);
    expect(state.done).toBe(true);
    expect(state.known).toHaveLength(PER_BAND);
    expect(placementLevel(state.passed)).toBe('some');
  });

  it('places by bands passed', () => {
    expect(placementLevel(0)).toBe('beginner');
    expect(placementLevel(3)).toBe('most');
    expect(placementStart('beginner', 'mandarin')).toBe('f1');
    expect(placementStart('some', 'mandarin')).toBe('hsk1-u1');
    expect(placementStart('most', 'both')).toBe('hsk1-u4');
    expect(placementStart('most', 'cantonese')).toBe('yue-u1');
    expect(startPlacement([[]]).done).toBe(true);
  });
});

describe('readiness tests', () => {
  const test = COURSE.tests[0] as LevelTest;

  it('leaves listening out without a voice', () => {
    const all = testItems(test, true);
    const silent = testItems(test, false);
    expect(all.exercises.length).toBe(
      test.sections.reduce((sum, section) => sum + section.items.length, 0),
    );
    expect(silent.sectionOf).not.toContain('listening');
    expect(silent.exercises.length).toBeLessThan(all.exercises.length);
  });

  it('scores each part and passes at the line', () => {
    const { sectionOf } = testItems(test, false);
    const allRight = testResult(
      test,
      sectionOf,
      sectionOf.map(() => 'right'),
    );
    expect(allRight.passed).toBe(true);
    expect(allRight.sections.map((section) => section.id)).toEqual(['reading', 'characters']);
    const half = testResult(
      test,
      sectionOf,
      sectionOf.map((_, i) => (i % 2 === 0 ? 'right' : 'wrong')),
    );
    expect(half.passed).toBe(false);
    expect(half.sections.reduce((sum, section) => sum + section.total, 0)).toBe(sectionOf.length);
  });
});

describe('personas', () => {
  it('set reading defaults and a starting unit', () => {
    expect(personaDefaults('ear')).toEqual({ romanisation: 'always', faceListen: true });
    expect(personaDefaults('eye')).toEqual({
      romanisation: 'tap',
      faceRecall: true,
      faceWrite: true,
    });
    expect(personaStart('heritage', 'mandarin')).toBe('f4');
    expect(personaStart('traveller', 'cantonese')).toBe('yue-u1');
    expect(personaStart('traveller', 'both')).toBe('hsk1-u1');
    expect(personaStart('eye', 'mandarin')).toBeNull();
    expect(personaStart(null, 'mandarin')).toBeNull();
  });
});
