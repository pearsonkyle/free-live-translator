import { describe, expect, it } from 'vitest';
// @ts-expect-error The build script is plain JavaScript without types.
import { hidden, newWords } from '../../scripts/course-files.mjs';

type Known = (word: string) => boolean;
const typedHidden = hidden as (sentence: string, isKnown: Known, later: Set<string>) => string[];
const typedNew = newWords as (sentence: string, isKnown: Known, isWord: Known) => string[];

const knowing =
  (...words: string[]): Known =>
  (word) =>
    words.includes(word);

describe('the one-new-word check', () => {
  it('counts the fewest new words, reading known words whole', () => {
    const isKnown = knowing('我', '是', '老师', '学生');
    expect(typedNew('我是老师。', isKnown, () => true)).toEqual([]);
    expect(typedNew('我是医生。', isKnown, (word) => word === '医生')).toEqual(['医生']);
  });

  it('finds a course word read as known characters: 大家 is not 大 + 家', () => {
    const later = new Set(['大家', '关系', '天上', '吃饭']);
    expect(typedHidden('大家都说好。', knowing('大', '家', '都', '说', '好'), later)).toEqual([
      '大家',
    ]);
    // Inside a known word, across two known words, or plainly its parts: not new.
    expect(typedHidden('没关系。', knowing('没关系', '没', '关', '系'), later)).toEqual([]);
    expect(typedHidden('我明天上午去。', knowing('我', '明天', '上午', '去'), later)).toEqual([]);
    expect(typedHidden('我们吃饭吧。', knowing('我们', '吃', '饭', '吧'), later)).toEqual([]);
  });
});
