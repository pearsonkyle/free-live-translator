import { describe, expect, it } from 'vitest';
import {
  chineseLang,
  displayPinyin,
  hanChars,
  otherForm,
  readingKind,
  readingsFor,
  writtenForm,
} from '../../../src/features/words/reading';
import { fixtureDictionary } from '../../engines/fixtures';

const dictionary = fixtureDictionary();
const entry = (word: string) => {
  const found = dictionary.first(word);
  if (!found) {
    throw new Error(`no ${word} in the fixture`);
  }
  return found;
};

describe('readings', () => {
  it('pairs each character with its marked, tone-numbered syllable', () => {
    expect(readingsFor('工作', entry('工作'), 'pinyin')).toEqual([
      { text: '工', reading: 'gōng', tone: 1 },
      { text: '作', reading: 'zuò', tone: 4 },
    ]);
    expect(readingsFor('工作', entry('工作'), 'jyutping')).toEqual([
      { text: '工', reading: 'gung1', tone: 1 },
      { text: '作', reading: 'zok3', tone: 3 },
    ]);
  });

  it('gives the neutral tone no colour', () => {
    expect(readingsFor('我们', entry('我们'), 'pinyin')[1]).toEqual({
      text: '们',
      reading: 'men',
      tone: 0,
    });
  });

  it('keeps the whole word together when characters and syllables do not line up', () => {
    expect(readingsFor('工作x', entry('工作'), 'pinyin')).toEqual([
      { text: '工作x', reading: 'gōng zuò', tone: 0 },
    ]);
    expect(readingsFor('猫', null, 'pinyin')).toEqual([{ text: '猫', reading: '', tone: 0 }]);
  });

  it('marks pinyin for display, ü included', () => {
    expect(displayPinyin('gong1 zuo4')).toBe('gōng zuò');
    expect(displayPinyin('nu:3')).toBe('nǚ');
    expect(displayPinyin('Zhong1 guo2')).toBe('Zhōng guó');
  });
});

describe('scripts and languages', () => {
  it('writes words in the chosen script and names the other form', () => {
    expect(writtenForm(entry('银行'), 'traditional')).toBe('銀行');
    expect(writtenForm(entry('银行'), 'simplified')).toBe('银行');
    expect(otherForm(entry('银行'), 'simplified')).toBe('銀行');
    expect(otherForm(entry('银行'), 'traditional')).toBe('银行');
    expect(otherForm(entry('工作'), 'simplified')).toBe('');
  });

  it('tags Chinese by track and script', () => {
    expect(chineseLang({ track: 'mandarin', script: 'simplified' })).toBe('zh-Hans');
    expect(chineseLang({ track: 'both', script: 'traditional' })).toBe('zh-Hant');
    expect(chineseLang({ track: 'cantonese', script: 'simplified' })).toBe('zh-HK');
    expect(readingKind('cantonese')).toBe('jyutping');
    expect(readingKind('both')).toBe('pinyin');
  });

  it('lists the Chinese characters of a word once each', () => {
    expect(hanChars('谢谢 OK')).toEqual(['谢']);
    expect(hanChars('卡拉OK')).toEqual(['卡', '拉']);
  });
});
