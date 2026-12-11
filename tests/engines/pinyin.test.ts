import { describe, expect, it } from 'vitest';
import { jyutpingSyllables, jyutpingTone } from '../../src/engines/romanise/jyutping';
import {
  looksLikePinyin,
  markedSyllables,
  markedWord,
  markSyllable,
  parseSyllable,
  searchKey,
  toneOf,
} from '../../src/engines/romanise/pinyin';

describe('pinyin', () => {
  it('reads CC-CEDICT syllables', () => {
    expect(parseSyllable('zhong1')).toEqual({ base: 'zhong', tone: 1 });
    expect(parseSyllable('nu:3')).toEqual({ base: 'nü', tone: 3 });
    expect(parseSyllable('lv4')).toEqual({ base: 'lü', tone: 4 });
    expect(parseSyllable('men5')).toEqual({ base: 'men', tone: 5 });
    expect(parseSyllable('de')).toEqual({ base: 'de', tone: 5 });
  });

  it('puts the tone mark on the right vowel', () => {
    expect(markSyllable('hao3')).toBe('hǎo');
    expect(markSyllable('gou3')).toBe('gǒu');
    expect(markSyllable('xie4')).toBe('xiè');
    expect(markSyllable('gui4')).toBe('guì');
    expect(markSyllable('liu2')).toBe('liú');
    expect(markSyllable('nu:3')).toBe('nǚ');
    expect(markSyllable('lu:e4')).toBe('lüè');
    expect(markSyllable('er2')).toBe('ér');
    expect(markSyllable('Zhong1')).toBe('Zhōng');
    expect(markSyllable('An1')).toBe('Ān');
    expect(markSyllable('men5')).toBe('men');
    expect(markSyllable('r5')).toBe('r');
  });

  it('writes whole words', () => {
    expect(markedSyllables('gong1 zuo4')).toEqual(['gōng', 'zuò']);
    expect(markedWord('Zhong1 guo2')).toBe('Zhōngguó');
    expect(markedSyllables('A A zhi4')).toEqual(['A', 'A', 'zhì']);
    expect(toneOf('ma3')).toBe(3);
  });

  it('makes one search key from any way of typing pinyin', () => {
    expect(searchKey('Zhōng guó')).toBe('zhongguo');
    expect(searchKey('zhong1guo2')).toBe('zhongguo');
    expect(searchKey("xi'an")).toBe('xian');
    expect(searchKey('nǚ')).toBe('nv');
    expect(searchKey('nu:3')).toBe('nv');
    expect(looksLikePinyin('gong1 zuo4')).toBe(true);
    expect(looksLikePinyin('gōngzuò')).toBe(true);
    expect(looksLikePinyin('work!')).toBe(false);
  });
});

describe('jyutping', () => {
  it('reads tones', () => {
    expect(jyutpingTone('gung1')).toBe(1);
    expect(jyutpingTone('zok3')).toBe(3);
    expect(jyutpingTone('x')).toBeNull();
    expect(jyutpingSyllables(' gung1  zok3 ')).toEqual(['gung1', 'zok3']);
  });
});
