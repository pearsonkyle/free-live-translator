import { it, expect } from 'vitest';
import { fileContentStore } from '../../mcp/fileContent';
import { practiceReading, cantonesePractice } from '../../src/features/assistant/practicePrompt';

it('uses local word readings only when Mo omitted the pinyin line', async () => {
  const dictionary = await fileContentStore('public/content').dictionary();
  const syllables = (text: string) =>
    practiceReading(text, dictionary).flatMap((w) => w.syllables.map((s) => s.text));
  expect(syllables('我买了明天的票。')).toEqual(['wǒ', 'mǎi', 'le', 'míng', 'tiān', 'de', 'piào']);
  expect(syllables('银行')).toEqual(['yín', 'háng']);
  for (const text of [
    '小雪多大？\nXiǎoxuě duō dà?',
    '你好 hello',
    '你\u{20001}好',
    '!!!',
    '我有3本书',
  ])
    expect(syllables(text)).toEqual([]);
}, 30000);
it('uses the requested language when the profile defaults to another track', () => {
  expect(cantonesePractice('Say it in Cantonese', 'mandarin')).toBe(true);
  expect(cantonesePractice('Say it in Mandarin', 'cantonese')).toBe(false);
  expect(cantonesePractice('請用粵語問我', 'mandarin')).toBe(true);
});
