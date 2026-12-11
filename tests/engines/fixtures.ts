import { CharTable, parseChars } from '../../src/engines/chars/chars';
import { Dictionary } from '../../src/engines/dictionary/dictionary';
import { parseWords } from '../../src/engines/dictionary/parse';

/** A few dozen words in the content build's format, enough to test with. */
export const WORDS_TSV = [
  '# simplified\ttraditional\tpinyin\tjyutping\tfrequency\thsk\tdefinitions',
  '我\t\two3\tngo5\t328372\t1\tI/me/my',
  '们\t們\tmen5\tmun4\t180000\t\tplural marker for pronouns',
  '我们\t我們\two3 men5\tngo5 mun4\t100000\t1\twe/us/ourselves/our',
  '在\t\tzai4\tzoi6\t300000\t1\tto exist/to be alive/(of sb or sth) to be (located) at/in',
  '银行\t銀行\tyin2 hang2\tngan4 hong4\t7684\t2\tbank',
  '银\t銀\tyin2\tngan4\t3000\t\tsilver',
  '行\t\txing2\thaang4\t22128\t1\tto walk/to go/capable',
  '行\t\thang2\thong4\t22128\t3\trow/line/commercial firm',
  '工作\t\tgong1 zuo4\tgung1 zok3\t66367\t1\tto work/job/work/task',
  '工\t\tgong1\tgung1\t9000\t\twork/worker',
  '作\t\tzuo4\tzok3\t20000\t\tto do/to make',
  '工作日\t\tgong1 zuo4 ri4\tgung1 zok3 jat6\t5000\t\tworkday',
  '日\t\tri4\tjat6\t40000\t2\tsun/day',
  '中国\t中國\tZhong1 guo2\tzung1 gwok3\t200000\t1\tChina',
  '中\t\tzhong1\tzung1\t100000\t\twithin/among/in/middle',
  '国\t國\tguo2\tgwok3\t80000\t\tcountry/nation',
  '好\t\thao3\thou2\t200000\t1\tgood/well/(after a personal pronoun) hello',
  '你\t\tni3\tnei5\t200000\t1\tyou (informal)',
  '你好\t\tni3 hao3\tnei5 hou2\t20000\t1\thello/hi',
  '女\t\tnu:3\tneoi5\t20000\t1\tfemale/woman',
  '子\t\tzi5\tzi2\t50000\t\t(noun suffix)',
  '她\t\tta1\ttaa1\t80000\t1\tshe',
  '妈\t媽\tma1\tmaa1\t10000\t\tma/mom',
  '咖啡\t\tka1 fei1\tgaa3 fe1\t3000\t2\tcoffee',
  '喝\t\the1\thot3\t15000\t1\tto drink',
  '茶\t\tcha2\tcaa4\t9000\t1\ttea/tea plant',
  '饮茶\t飲茶\tyin3 cha2\tjam2 caa4\t50\t\tto drink tea/to have dim sum',
].join('\n');

export function fixtureDictionary(): Dictionary {
  return new Dictionary(parseWords(WORDS_TSV));
}

export const CHARS_JSON = {
  fields: [],
  chars: {
    女: [
      'woman, girl; feminine',
      ['nǚ'],
      '',
      '女',
      'pictographic',
      'A woman kneeling',
      '',
      '',
      1,
      1,
      ['neoi5'],
      20000,
    ],
    子: [
      'son, child',
      ['zǐ'],
      '',
      '子',
      'pictographic',
      'A child in a wrapper',
      '',
      '',
      1,
      1,
      ['zi2'],
      50000,
    ],
    好: [
      'good, excellent',
      ['hǎo', 'hào'],
      '⿰女子',
      '女',
      'ideographic',
      'A woman with a son',
      '',
      '',
      1,
      1,
      ['hou2'],
      200000,
    ],
    她: [
      'she, her',
      ['tā'],
      '⿰女也',
      '女',
      'pictophonetic',
      '',
      '女',
      '也',
      1,
      1,
      ['taa1'],
      80000,
    ],
    也: ['also', ['yě'], '', '乙', '', '', '', '', 1, 1, ['jaa5'], 90000],
    妈: ['mother', ['mā'], '⿰女马', '女', 'pictophonetic', '', '女', '马', 1, 1, ['maa1'], 10000],
    马: ['horse', ['mǎ'], '', '马', 'pictographic', 'A horse', '', '', 1, 2, ['maa5'], 30000],
    工: [
      'labor, work',
      ['gōng'],
      '⿱一？',
      '工',
      'pictographic',
      "A carpenter's square",
      '',
      '',
      1,
      1,
      ['gung1'],
      9000,
    ],
  },
};

export function fixtureChars(): CharTable {
  return parseChars(CHARS_JSON);
}
