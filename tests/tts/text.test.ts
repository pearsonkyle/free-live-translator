import { describe, expect, it } from 'vitest';
import { prepareForSpeech } from '../../src/tts/text';

describe('prepareForSpeech', () => {
  it('turns English punctuation in Chinese into Chinese pauses', () => {
    // This exact output of the English to Chinese model crashed the Mandarin voice.
    expect(prepareForSpeech('喂,火車站在哪裏?', 'cantonese')).toBe('喂，火車站在哪裏？');
    expect(prepareForSpeech('你好;再见!', 'mandarin')).toBe('你好，再见！');
  });

  it('keeps the meaning of decimals and times', () => {
    expect(prepareForSpeech('价格是3.5元。', 'mandarin')).toBe('价格是3点5元。');
    expect(prepareForSpeech('现在是9:30。', 'mandarin')).toBe('现在是9点30。');
  });

  it('drops quotes and symbols, and turns brackets into pauses', () => {
    expect(prepareForSpeech('他说:"好"', 'mandarin')).toBe('他说，好');
    expect(prepareForSpeech('（你好）吗?', 'mandarin')).toBe('你好，吗？');
    expect(prepareForSpeech('《红楼梦》100%', 'mandarin')).toBe('红楼梦，100');
  });

  it('collapses repeated pauses and leaves none at the start', () => {
    expect(prepareForSpeech('，，你好!!!...', 'mandarin')).toBe('你好！');
    expect(prepareForSpeech('  ', 'mandarin')).toBe('');
  });

  it('leaves English alone apart from spaces at the ends', () => {
    expect(prepareForSpeech('  It costs $3.50 (about 25 RMB). ', 'en')).toBe(
      'It costs $3.50 (about 25 RMB).',
    );
  });
});
