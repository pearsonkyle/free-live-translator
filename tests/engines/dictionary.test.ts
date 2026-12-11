import { describe, expect, it } from 'vitest';
import { parseWords } from '../../src/engines/dictionary/parse';
import { search } from '../../src/engines/dictionary/search';
import { segment, sentences } from '../../src/engines/dictionary/segment';
import { fixtureDictionary, WORDS_TSV } from './fixtures';

const words = (text: string): string[] =>
  segment(text, fixtureDictionary()).map((token) => token.text);

describe('word files', () => {
  it('reads every field', () => {
    const entries = parseWords(WORDS_TSV);
    const bank = entries.find((entry) => entry.simplified === '银行');
    expect(bank).toEqual({
      simplified: '银行',
      traditional: '銀行',
      pinyin: 'yin2 hang2',
      jyutping: 'ngan4 hong4',
      frequency: 7684,
      hsk: 2,
      definitions: ['bank'],
    });
    expect(entries.find((entry) => entry.simplified === '我')?.traditional).toBe('我');
  });

  it('skips comments and broken lines', () => {
    expect(parseWords('# header\n\nbad line\n好\t\thao3\thou2\t1\t1\tgood')).toHaveLength(1);
  });
});

describe('dictionary', () => {
  it('finds words in either script, usual reading first', () => {
    const dictionary = fixtureDictionary();
    expect(dictionary.first('銀行')?.simplified).toBe('银行');
    expect(dictionary.lookup('行').map((entry) => entry.pinyin)).toEqual(['xing2', 'hang2']);
    expect(dictionary.has('火星')).toBe(false);
    expect(dictionary.maxLength).toBe(3);
  });
});

describe('segment', () => {
  it('chooses the most likely words', () => {
    expect(words('我们在银行工作')).toEqual(['我们', '在', '银行', '工作']);
    expect(words('我們在銀行工作')).toEqual(['我們', '在', '銀行', '工作']);
    expect(words('你好')).toEqual(['你好']);
    expect(words('工作日')).toEqual(['工作日']);
  });

  it('keeps unknown characters and other text as their own pieces', () => {
    const tokens = segment('我喜欢 coffee，你呢？', fixtureDictionary());
    expect(tokens.map((token) => [token.text, token.han, token.entry !== null])).toEqual([
      ['我', true, true],
      ['喜', true, false],
      ['欢', true, false],
      [' coffee，', false, false],
      ['你', true, true],
      ['呢', true, false],
      ['？', false, false],
    ]);
    expect(tokens.map((token) => token.start)).toEqual([0, 1, 2, 3, 11, 12, 13]);
  });

  it('splits text into sentences for reading aloud', () => {
    expect(sentences('你好！我们在银行工作。他呢？\n好')).toEqual([
      { text: '你好！', start: 0 },
      { text: '我们在银行工作。', start: 3 },
      { text: '他呢？', start: 11 },
      { text: '好', start: 15 },
    ]);
  });
});

describe('search', () => {
  const dictionary = fixtureDictionary();
  const found = (query: string): string[] =>
    search(dictionary, query).map((result) => `${result.entry.simplified}:${result.match}`);

  it('finds words by characters', () => {
    expect(found('工作').slice(0, 2)).toEqual(['工作:word', '工作日:prefix']);
    expect(found('茶')).toContain('饮茶:contains');
    expect(found('飲')).toEqual(['饮茶:prefix']);
  });

  it('finds words by pinyin, with or without tones', () => {
    expect(found('gongzuo')[0]).toBe('工作:pinyin');
    expect(found('gōngzuò')[0]).toBe('工作:pinyin');
    expect(found('hang2')).toEqual(['行:pinyin']);
    expect(found('xing2')).toEqual(['行:pinyin']);
  });

  it('finds words by meaning, closest first', () => {
    expect(found('bank')[0]).toBe('银行:meaning');
    expect(found('tea')).toEqual(expect.arrayContaining(['茶:meaning', '饮茶:meaning']));
    expect(found('tea')[0]).toBe('茶:meaning');
    expect(found('')).toEqual([]);
  });
});
