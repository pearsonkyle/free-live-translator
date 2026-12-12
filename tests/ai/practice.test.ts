import { describe, expect, it } from 'vitest';
import { GUIDE, guideFor } from '../../src/ai/guide';
import { buildPractice, practiceWords, shuffle } from '../../src/ai/practice';
import { PAGES } from '../../src/ai/toolspec';
import { runTool, type ToolContext } from '../../src/ai/tools';
import { LearnDatabase } from '../../src/data/db';
import { fixtureDictionary } from '../engines/fixtures';

const dictionary = fixtureDictionary();
const POOL = ['你', '好', '我', '茶', '喝', '中国', '工作'];

describe('buildPractice', () => {
  it('fills every reading, meaning and option from the dictionary', () => {
    const built = buildPractice(
      { kind: 'quiz', words: ['咖啡', '茶', '呵呵'] },
      dictionary,
      [],
      POOL,
    );
    expect(built.ok).toBe(true);
    if (!built.ok || built.practice.kind !== 'quiz') {
      return;
    }
    expect(built.leftOut).toEqual(['呵呵']);
    const [coffee] = built.practice.items;
    expect(coffee?.word).toMatchObject({ word: '咖啡', pinyin: 'kāfēi', meaning: 'coffee' });
    expect(coffee?.choices).toHaveLength(4);
    expect(coffee?.choices).toContain('coffee');
    expect(new Set(coffee?.choices).size).toBe(4);
  });

  it('uses the learner’s words when the model names none', () => {
    const built = buildPractice({ kind: 'tones' }, dictionary, ['中国', '你好'], POOL);
    expect(built.ok && built.practice.kind === 'tones' && built.practice.items).toEqual([
      {
        word: '中国',
        pinyin: 'Zhōngguó',
        meaning: 'China',
        syllables: ['Zhōng', 'guó'],
        tones: [1, 2],
      },
      { word: '你好', pinyin: 'nǐhǎo', meaning: 'hello', syllables: ['nǐ', 'hǎo'], tones: [3, 3] },
    ]);
  });

  it('splits a sentence into words and shuffles them, never in order', () => {
    const built = buildPractice(
      { kind: 'order', sentence: '我们喝茶。', translation: 'We drink tea.' },
      dictionary,
      [],
      POOL,
    );
    expect(built.ok).toBe(true);
    if (!built.ok || built.practice.kind !== 'order') {
      return;
    }
    expect(built.practice.tokens).toEqual(['我们', '喝', '茶']);
    expect(built.practice.shuffled).not.toEqual(built.practice.tokens);
    expect([...built.practice.shuffled].sort()).toEqual([...built.practice.tokens].sort());
    expect(built.practice.translation).toBe('We drink tea.');
    expect(practiceWords(built.practice).map((word) => word.word)).toEqual(['我们', '喝', '茶']);
  });

  it('refuses a sentence with made-up words, or too short', () => {
    expect(buildPractice({ kind: 'order', sentence: '我喝呵' }, dictionary, [], POOL)).toEqual({
      ok: false,
      problem: 'These are not words: 呵.',
    });
    expect(buildPractice({ kind: 'order', sentence: '茶' }, dictionary, [], POOL).ok).toBe(false);
    expect(buildPractice({ kind: 'match', words: ['茶'] }, dictionary, [], POOL).ok).toBe(false);
    const topped = buildPractice(
      { kind: 'match', words: ['茶', '茶', '茶'] },
      dictionary,
      ['茶', '咖啡', '你好', '我'],
      POOL,
    );
    expect(
      topped.ok && topped.practice.kind === 'match'
        ? topped.practice.items.map((item) => item.word)
        : [],
    ).toEqual(['茶', '咖啡', '你好', '我']);
    expect(buildPractice({ kind: 'quiz', words: ['呵'] }, dictionary, [], POOL).ok).toBe(false);
  });

  it('shuffles the same way every time', () => {
    expect(shuffle([1, 2, 3, 4, 5], 'x')).toEqual(shuffle([1, 2, 3, 4, 5], 'x'));
  });
});

describe('app guide', () => {
  it('covers every page the helper can open', () => {
    expect(new Set(GUIDE.map((entry) => entry.page))).toEqual(new Set(Object.keys(PAGES)));
  });

  it('finds the page for a question', () => {
    expect(guideFor('how do I practise handwriting?')[0]?.page).toBe('write');
    expect(guideFor('back up my progress to another device')[0]?.page).toBe('backup');
    // "phone" is a whole word, not part of "microphone" (the translator's keyword).
    expect(guideFor('move my progress to my phone')[0]?.page).toBe('backup');
    expect(guideFor('how do I use the microphone')[0]?.page).toBe('translate');
    expect(guideFor(undefined)).toHaveLength(GUIDE.length);
  });
});

describe('practice and guide tools', () => {
  const ctx: ToolContext = {
    database: new LearnDatabase(`ai-practice-${String(Math.random())}`),
    dictionary: () => Promise.resolve(dictionary),
    settings: () => ({ track: 'mandarin', script: 'simplified' }),
    now: () => 0,
    navigate: () => undefined,
    source: 'assistant',
  };

  it('shows an exercise as an action and tells the model what happened', async () => {
    const outcome = await runTool('make_practice', '{"kind":"match","words":["茶","咖啡"]}', ctx);
    expect(outcome.summary).toMatch(
      /^Showed the learner the exercise “Match the words” \(2 questions\)/,
    );
    expect(outcome.action).toMatchObject({ kind: 'practice', practice: { kind: 'match' } });
  });

  it('answers questions about the app from the guide', async () => {
    const outcome = await runTool('app_guide', '{"topic":"stroke order"}', ctx);
    expect(outcome.summary).toMatch(/the write page/);
  });

  it('passes a playground page through only as an action', async () => {
    const outcome = await runTool(
      'make_playground',
      JSON.stringify({ title: 'Tone game', html: '<button onclick="x()">Play</button>' }),
      ctx,
    );
    expect(outcome.action).toEqual({
      kind: 'playground',
      title: 'Tone game',
      html: '<button onclick="x()">Play</button>',
    });
  });
});
