import { describe, expect, it } from 'vitest';
import {
  looksCantonese,
  normaliseCantonese,
  prepareForTranslation,
  writtenChinese,
} from '../../src/mt/normalize';

describe('normaliseCantonese', () => {
  it.each([
    ['唔该，洗手间喺边度？', '请问洗手间在哪里？'],
    ['我哋听日朝早九点开会。', '我们明天早上九点开会。'],
    ['呢个几多钱？可唔可以平啲？', '这个多少钱？可不可以便宜点？'],
    ['佢已经喺路上，大概十分钟就到。', '他已经在路上，大概十分钟就到。'],
    ['你食咗饭未？要唔要一齐去食晏？', '你吃了饭了吗？要不要一起去吃午饭？'],
    ['呢份合约要你签名。', '这份合同要你签名。'],
    ['唔该帮我叫架的士去机场。', '请帮我叫辆出租车去机场。'],
    ['唔好意思，我迟到咗，塞车呀。', '不好意思，我迟到了，堵车啊。'],
    ['医生话你要休息多啲，饮多啲水。', '医生说你要多休息点，多喝点水。'],
    ['呢几个字都表达唔到我想讲嘅意思。', '这几个字都表达不到我想说的意思。'],
    ['我唔系好明你讲乜，可唔可以讲多次？', '我不是很明白你说什么，可不可以再说一次？'],
    ['我哋要喺星期五之前搞掂呢个项目。', '我们要在星期五之前完成这个项目。'],
    ['点解佢而家仲未返嚟？', '为什么他现在还没回来？'],
    ['我冇钱，你有冇？', '我没有钱，你有没有？'],
    ['唔该晒！', '谢谢！'],
    ['佢哋系边个？', '他们是谁？'],
    ['唔该俾杯水我。', '请给我杯水。'],
    ['我听日唔得闲，后日得唔得？', '我明天没空，后天行不行？'],
    ['我今日好攰，想早啲返屋企瞓觉。', '我今天很累，想早点回家睡觉。'],
    ['你叫咩名呀？', '你叫什么名字啊？'],
    ['你等阵，我而家即刻过嚟。', '你等一下，我现在即刻过来。'],
  ])('%s -> %s', (yue, zh) => {
    expect(normaliseCantonese(yue)).toBe(zh);
  });

  it.each(['关系', '联系', '系统', '食物', '食品', '饮料', '饮食', '银行', '未来', '电话', '说话'])(
    'leaves the shared word %s alone',
    (word) => {
      const sentence = `我哋讲下${word}嘅问题。`;
      expect(normaliseCantonese(sentence)).toBe(`我们说一下${word}的问题。`);
    },
  );

  it('does not change plain Mandarin', () => {
    const zh = '今天天气很好，我们出去走走吧。';
    expect(normaliseCantonese(zh)).toBe(zh);
  });

  it('is stable when applied twice', () => {
    const once = normaliseCantonese('佢哋唔系喺度食饭咩？');
    expect(normaliseCantonese(once)).toBe(once);
  });

  it('handles empty input', () => {
    expect(normaliseCantonese('')).toBe('');
  });
});

describe('looksCantonese', () => {
  it('spots Cantonese-only characters', () => {
    expect(looksCantonese('佢喺边度？')).toBe(true);
    expect(looksCantonese('他在哪里？')).toBe(false);
    expect(looksCantonese('他是数学系的学生。')).toBe(false);
  });
});

describe('prepareForTranslation', () => {
  it('normalises text tagged as Cantonese', () => {
    expect(prepareForTranslation('今日好热。', 'yue')).toBe('今天好热。');
  });

  it('normalises text that is visibly Cantonese whatever its tag', () => {
    expect(prepareForTranslation('佢喺边度？', 'zh')).toBe('他在哪里？');
    expect(prepareForTranslation('佢喺边度？', null)).toBe('他在哪里？');
  });

  it('leaves Mandarin untouched', () => {
    expect(prepareForTranslation('他是数学系的学生。', 'zh')).toBe('他是数学系的学生。');
    expect(prepareForTranslation('我今天去食堂。', null)).toBe('我今天去食堂。');
  });
});

it('uses a polite written greeting for a request while preserving phone greetings and numbers', () => {
  expect(writtenChinese('Hello, where is the train station?', '喂,火车站在哪里?')).toBe(
    '你好，火车站在哪里？',
  );
  expect(writtenChinese('Hello?', '喂?')).toBe('喂？');
  expect(writtenChinese('It costs 1,500.50 yuan.', '你好, 价格是1,500.50元.')).toBe(
    '你好，价格是1,500.50元。',
  );
});
