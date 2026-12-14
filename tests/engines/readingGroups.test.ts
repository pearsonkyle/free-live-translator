import { describe, expect, it } from 'vitest';
import { Dictionary } from '../../src/engines/dictionary/dictionary';
import { parseWords } from '../../src/engines/dictionary/parse';
import { readingGroups } from '../../src/engines/dictionary/readings';

const TSV = [
  '# simplified\ttraditional\tpinyin\tjyutping\tfrequency\thsk\tdefinitions',
  '中\t\tzhong1\tzung1\t243191\t1\twithin; among; in/middle; center',
  '中\t\tZhong1\tzung1\t243191\t1\t(bound form) China; Chinese/surname Zhong',
  '中\t\tzhong4\tzung3\t243191\t\tto hit (a target)/to win (a prize or lottery)',
  '中国\t中國\tZhong1 guo2\tzung1 gwok3\t200000\t1\tChina',
  '中间\t中間\tzhong1 jian1\tzung1 gaan1\t30000\t1\tbetween; middle',
  '中奖\t中獎\tzhong4 jiang3\tzung3 zoeng2\t900\t\tto win a prize',
  '看中\t\tkan4 zhong4\thon3 zung3\t1200\t\tto have a preference for',
  '好\t\thao3\thou2\t92543\t1\tgood/well',
  '好\t\thao4\thou3\t92543\t4\tto be fond of',
  '爱好\t愛好\tai4 hao4\toi3 hou3\t5000\t2\tinterest; hobby',
].join('\n');

describe('reading groups', () => {
  const dictionary = new Dictionary(parseWords(TSV));

  it('gives each reading of 中 its own meanings, Jyutping and example word', () => {
    const groups = readingGroups('中', dictionary);
    expect(groups.map((g) => [g.pinyin, g.jyutping.join(' '), g.example?.simplified])).toEqual([
      ['zhong1', 'zung1', '中国'],
      ['zhong4', 'zung3', '看中'],
    ]);
    // A name and a reading that differ only in capitals are one reading; the name goes last.
    expect(groups[0]?.definitions).toEqual([
      'within; among; in',
      'middle; center',
      '(bound form) China; Chinese',
      'surname Zhong',
    ]);
    expect(groups[1]?.definitions).toEqual(['to hit (a target)', 'to win (a prize or lottery)']);
  });

  it('keeps the usual reading first even when another is in more words', () => {
    expect(readingGroups('好', dictionary).map((g) => g.pinyin)).toEqual(['hao3', 'hao4']);
  });

  it('is empty for a character the dictionary does not know', () => {
    expect(readingGroups('龘', dictionary)).toEqual([]);
  });
});
