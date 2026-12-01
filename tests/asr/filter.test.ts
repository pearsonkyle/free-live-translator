import { describe, expect, it } from 'vitest';
import { isNoiseUtterance, parseEventTag } from '../../src/asr/filter';

describe('parseEventTag', () => {
  it.each([
    ['<|Speech|>', 'speech'],
    ['<|BGM|>', 'bgm'],
    ['<|Applause|>', 'applause'],
    ['<|Laughter|>', 'laughter'],
    [' <|cough|> ', 'cough'],
  ])('parses %s', (raw, expected) => {
    expect(parseEventTag(raw)).toBe(expected);
  });

  it.each(['', '<|Whatever|>', 3, null, undefined])('returns unknown for %s', (raw) => {
    expect(parseEventTag(raw)).toBe('unknown');
  });
});

describe('isNoiseUtterance', () => {
  const speech = { event: 'speech', durationSec: 2 } as const;

  it('keeps ordinary speech', () => {
    expect(isNoiseUtterance({ ...speech, text: '你好，很高兴认识你。' })).toBe(false);
    expect(isNoiseUtterance({ ...speech, text: 'Hello there.' })).toBe(false);
    expect(isNoiseUtterance({ ...speech, text: '好。', durationSec: 0.5 })).toBe(false);
  });

  it('keeps speech over background music', () => {
    expect(
      isNoiseUtterance({ event: 'bgm', durationSec: 4, text: '开放时间早上9点至下午5点。' }),
    ).toBe(false);
  });

  it('drops text with nothing but punctuation', () => {
    expect(isNoiseUtterance({ ...speech, text: '。' })).toBe(true);
    expect(isNoiseUtterance({ ...speech, text: ' ，… ' })).toBe(true);
    expect(isNoiseUtterance({ ...speech, text: '' })).toBe(true);
  });

  it('drops filler sounds on their own', () => {
    for (const text of ['嗯。', '啊', '呃，', '哦。', 'Uh.', 'Mm', 'hmm.', '嗯嗯。']) {
      expect(isNoiseUtterance({ ...speech, text }), text).toBe(true);
    }
  });

  it('keeps sentences that merely contain a filler', () => {
    expect(isNoiseUtterance({ ...speech, text: '嗯，我知道了。' })).toBe(false);
  });

  it('drops very short blips', () => {
    expect(isNoiseUtterance({ event: 'speech', durationSec: 0.2, text: '的' })).toBe(true);
  });

  it('drops short text tagged as a non-speech sound', () => {
    for (const event of ['applause', 'laughter', 'cough', 'sneeze', 'breath', 'cry'] as const) {
      expect(isNoiseUtterance({ event, durationSec: 1, text: '哈哈' }), event).toBe(true);
    }
  });

  it('drops music with only a word or two recognised, but keeps a sentence', () => {
    expect(isNoiseUtterance({ event: 'bgm', durationSec: 3, text: '啦' })).toBe(true);
    expect(isNoiseUtterance({ event: 'bgm', durationSec: 3, text: 'Yeah.' })).toBe(true);
    expect(isNoiseUtterance({ event: 'bgm', durationSec: 3, text: '你今天去哪里？' })).toBe(false);
  });

  it('keeps a real sentence even if tagged as laughter', () => {
    expect(isNoiseUtterance({ event: 'laughter', durationSec: 3, text: '你讲得好好笑啊。' })).toBe(
      false,
    );
  });
});
