import { describe, expect, it } from 'vitest';
import { convertWith, parseTable, toHongKong } from '../../src/mt/hant';

describe('Simplified to Hong Kong Traditional', () => {
  it('converts the model output sentences', () => {
    expect(toHongKong('你好，很高兴认识你。')).toBe('你好，很高興認識你。');
    expect(toHongKong('能把酱油递给我吗?')).toBe('能把醬油遞給我嗎?');
    expect(toHongKong('很晚了,我们该回家了')).toBe('很晚了,我們該回家了');
    expect(toHongKong('这盘菜叫什么?')).toBe('這盤菜叫什麼?');
  });

  it('picks the right character where one Simplified form has several', () => {
    expect(toHongKong('我的头发')).toBe('我的頭髮');
    expect(toHongKong('出发')).toBe('出發');
    expect(toHongKong('面条在后面')).toBe('麪條在後面'); // 麪 is the Hong Kong form of 麵;
    expect(toHongKong('皇后')).toBe('皇后');
  });

  it('uses Hong Kong character forms', () => {
    expect(toHongKong('说')).toBe('説');
    expect(toHongKong('为什么')).toBe('為什麼');
  });

  it('leaves English, digits and Traditional text alone', () => {
    expect(toHongKong('OK 123')).toBe('OK 123');
    expect(toHongKong('')).toBe('');
    expect(toHongKong('醬油')).toBe('醬油');
  });

  it('prefers the longest match', () => {
    const table = parseTable('a A|ab X|abc Y');
    expect(convertWith('abcab a', table)).toBe('YX A');
  });
});
