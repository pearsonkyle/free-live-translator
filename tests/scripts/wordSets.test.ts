import { describe, expect, it } from 'vitest';
// @ts-expect-error The build script is plain JavaScript without types.
import { apart, readingKey } from '../../scripts/build-word-sets.mjs';

interface Entry {
  word: string;
  pinyin: string;
}

const typedApart = apart as (words: Entry[], count: number) => Entry[];
const typedKey = readingKey as (word: string, pinyin: string) => string;

/** The sets main() would cut from the words, in order. */
function cut(words: Entry[], count: number): string[][] {
  return Array.from({ length: count }, (_, set) =>
    words
      .slice(
        Math.round((set * words.length) / count),
        Math.round(((set + 1) * words.length) / count),
      )
      .map((entry) => `${entry.word} ${entry.pinyin}`),
  );
}

describe('word sets', () => {
  it('tells readings apart, in any case and spacing', () => {
    expect(typedKey('只', 'zhi3')).not.toBe(typedKey('只', 'zhi1'));
    expect(typedKey('汉语', 'Han4  yu3')).toBe(typedKey('汉语', 'han4 yu3'));
    expect(typedKey('女', 'nü3')).toBe(typedKey('女', 'nu:3'));
  });

  it('never puts two readings of one word in the same set', () => {
    const words: Entry[] = [
      { word: '还', pinyin: 'hai2' },
      { word: '还', pinyin: 'huan2' },
      { word: '好', pinyin: 'hao3' },
      { word: '地', pinyin: 'de5' },
      { word: '地', pinyin: 'di4' },
      { word: '人', pinyin: 'ren2' },
    ];
    const sets = cut(typedApart([...words], 2), 2);
    for (const set of sets) {
      const chars = set.map((entry) => entry.split(' ')[0]);
      expect(new Set(chars).size).toBe(chars.length);
    }
    expect(sets.flat().sort()).toEqual(
      words.map((entry) => `${entry.word} ${entry.pinyin}`).sort(),
    );
  });

  it('moves a repeat in the last set back to the one before', () => {
    const words: Entry[] = [
      { word: '好', pinyin: 'hao3' },
      { word: '人', pinyin: 'ren2' },
      { word: '干', pinyin: 'gan1' },
      { word: '干', pinyin: 'gan4' },
    ];
    expect(cut(typedApart([...words], 2), 2)).toEqual([
      ['干 gan4', '人 ren2'],
      ['干 gan1', '好 hao3'],
    ]);
  });
});
