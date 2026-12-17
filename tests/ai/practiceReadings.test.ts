import { it, expect } from 'vitest';
import { fixtureDictionary } from '../engines/fixtures';
import {
  practiceReading,
  cantonesePractice,
  courseJyutping,
} from '../../src/features/assistant/practicePrompt';

it('uses local word readings only when Mo omitted the pinyin line', () => {
  const dictionary = fixtureDictionary();
  const syllables = (text: string) =>
    practiceReading(text, dictionary).flatMap((w) => w.syllables.map((s) => s.text));
  expect(syllables('我喝茶。')).toEqual(['wǒ', 'hē', 'chá']);
  expect(syllables('银行')).toEqual(['yín', 'háng']);
  for (const text of [
    '小雪多大？\nXiǎoxuě duō dà?',
    '你好 hello',
    '你\u{20001}好',
    '!!!',
    '我有3本书',
  ])
    expect(syllables(text)).toEqual([]);
});
it('uses the requested language when the profile defaults to another track', () => {
  expect(cantonesePractice('Say it in Cantonese', 'mandarin')).toBe(true);
  expect(cantonesePractice('Say it in Mandarin', 'cantonese')).toBe(false);
  expect(cantonesePractice('請用粵語問我', 'mandarin')).toBe(true);
});

it('adds Jyutping only for exact course phrases without an existing reading', () => {
  expect(courseJyutping('唔該！')[0]?.syllables).toEqual([
    { text: 'm4', tone: 4 },
    { text: 'goi1', tone: 1 },
  ]);
  expect(courseJyutping('多謝')[0]?.syllables.map((s) => s.text)).toEqual(['do1', 'ze6']);
  expect(courseJyutping('唔該 (m4 goi1)')).toEqual([]);
  expect(courseJyutping('唔該你')).toEqual([]);
});
