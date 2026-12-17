import { describe, expect, it } from 'vitest';
import { Dictionary } from '../../src/engines/dictionary/dictionary';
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

  it('puts a word whose main sense matches before one that has it later', () => {
    const tsv = [
      '早\t\tzao3\tzou2\t14429\t1\tearly/morning/Good morning!/long ago',
      '早上好\t\tzao3 shang5 hao3\tzou2 soeng6 hou2\t3\t\tGood morning!',
      '大\t\tda4\tdaai6\t144099\t1\tbig; large; great/older (than another person)',
      '伟\t偉\twei3\twai5\t900\t\tbig/large/great',
      '为什么\t為什麼\twei4 shen2 me5\twai6 sam6 mo1\t20000\t1\twhy?',
      '何\t\the2\tho4\t5000\t\twhat/how/why/which',
    ].join('\n');
    const small = new Dictionary(parseWords(tsv));
    const first = (query: string): string | undefined => search(small, query)[0]?.entry.simplified;
    // A phrase: the set expression, even a rare one.
    expect(first('good morning')).toBe('早上好');
    // One word: "big; large; great" is one sense, and "why?" is "why".
    expect(first('big')).toBe('大');
    expect(first('why')).toBe('为什么');
  });
});

it('selects the sense of ambiguous characters without changing the standalone dictionary', () => {
  const dictionary = new Dictionary(
    parseWords(
      [
        '过\t過\tguo4\tgwo3\t1\t1\tto cross',
        '过\t過\tguo5\tgwo3\t1\t2\texperienced action marker',
        '只\t\tzhi3\tzi2\t1\t2\tonly',
        '只\t隻\tzhi1\tzek3\t1\t3\tclassifier',
        '得\t\tde2\tdak1\t1\t2\tobtain',
        '得\t\tde5\tdak1\t1\t2\tstructural particle',
      ].join('\n'),
    ),
  );
  expect(
    segment('去过，过桥，只买一只，跑得快，过得怎么样', dictionary).flatMap((t) =>
      t.entry ? [t.entry.pinyin] : [],
    ),
  ).toEqual(['guo5', 'guo4', 'zhi3', 'zhi1', 'de5', 'guo4', 'de5']);
  expect(dictionary.first('过')?.pinyin).toBe('guo4');
});
