import { describe, expect, it } from 'vitest';
import { collapseRepeats } from '../../src/lib/repetition';
import { maxNewTokens } from '../../src/mt/offline';

describe('collapseRepeats', () => {
  it('collapses a character the translator repeated to its maximum length', () => {
    const runaway = Array.from({ length: 80 }, () => '嗨').join(' ');
    expect(collapseRepeats(runaway)).toBe('嗨');
    expect(collapseRepeats('嗨嗨嗨嗨嗨嗨嗨嗨')).toBe('嗨');
  });

  it('collapses a repeated phrase and keeps what follows it', () => {
    expect(collapseRepeats('你好，你好，你好，你好，很高兴认识你。')).toBe('你好，很高兴认识你。');
    expect(collapseRepeats('Thank you. Thank you. Thank you. Thank you.')).toBe('Thank you.');
    expect(collapseRepeats('I said I want to go I want to go I want to go home')).toBe(
      'I said I want to go home',
    );
  });

  it('ignores case when comparing words', () => {
    expect(collapseRepeats('Hi hi hi hi hi hi')).toBe('Hi');
  });

  it('leaves ordinary text alone', () => {
    for (const text of [
      '',
      'Hi',
      '嗨',
      '谢谢谢谢',
      '哈哈哈',
      '哈哈哈哈哈',
      'no no no no',
      'no no no',
      '慢慢来',
      'It costs 1000 dollars.',
      '我们一起去吃饭，好不好？',
      'Thank you, thank you.',
      'one two one two',
    ]) {
      expect(collapseRepeats(text)).toBe(text);
    }
  });

  it('keeps leading text and trailing punctuation', () => {
    expect(collapseRepeats('他说 好 好 好 好 好 好。')).toBe('他说 好。');
  });
});

describe('maxNewTokens', () => {
  it('scales with the input so short text cannot run on', () => {
    expect(maxNewTokens('Hi')).toBeLessThanOrEqual(24);
    expect(maxNewTokens('Hi')).toBeGreaterThanOrEqual(8);
  });

  it('leaves room for a full sentence', () => {
    const sentence = 'Could you tell me where the nearest train station is, please?';
    expect(maxNewTokens(sentence)).toBeGreaterThanOrEqual(64);
    expect(maxNewTokens('请问最近的地铁站在哪里？')).toBeGreaterThanOrEqual(30);
  });

  it('never exceeds the overall cap', () => {
    expect(maxNewTokens('a'.repeat(5000))).toBe(256);
  });
});
