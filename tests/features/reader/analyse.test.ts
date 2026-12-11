import { describe, expect, it } from 'vitest';
import { paragraphsOf, suggestWords } from '../../../src/features/reader/analyse';
import { fixtureDictionary } from '../../engines/fixtures';

describe('reader analysis', () => {
  it('numbers sentences across paragraphs', () => {
    const paragraphs = paragraphsOf('我们在银行工作。你好！\n\n喝咖啡吗？');
    expect(paragraphs.map((paragraph) => paragraph.sentences)).toEqual([
      [
        { index: 0, text: '我们在银行工作。' },
        { index: 1, text: '你好！' },
      ],
      [{ index: 2, text: '喝咖啡吗？' }],
    ]);
  });

  it('suggests unsaved words, early HSK and repeated first, and counts them', () => {
    const dictionary = fixtureDictionary();
    const text = '我们在银行工作。我们喝咖啡。我们喝茶。';
    const result = suggestWords(text, dictionary, (word) => word === '工作');
    const words = result.suggestions.map((item) => item.entry.simplified);
    expect(words).not.toContain('工作');
    expect(words[0]).toBe('我们');
    expect(result.suggestions.find((item) => item.entry.simplified === '喝')?.count).toBe(2);
    expect(result.distinct).toBe(7);
    expect(result.unknown).toBe(6);
  });
});
