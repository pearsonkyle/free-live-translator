import { describe, expect, it } from 'vitest';
import {
  chineseVariety,
  hasKanaOrHangul,
  languageLabel,
  looksCantonese,
  needsTranslation,
  parseLanguageTag,
} from '../../src/asr/language';

describe('parseLanguageTag', () => {
  it.each([
    ['<|zh|>', 'zh'],
    ['<|yue|>', 'yue'],
    ['<|en|>', 'en'],
    ['<|ja|>', 'ja'],
    ['<|ko|>', 'ko'],
    ['zh', 'zh'],
    [' <|YUE|> ', 'yue'],
  ])('parses %s as %s', (raw, expected) => {
    expect(parseLanguageTag(raw)).toBe(expected);
  });

  it.each(['', '<|nospeech|>', '<|fr|>', 42, null, undefined, {}])(
    'returns unknown for %s',
    (raw) => {
      expect(parseLanguageTag(raw)).toBe('unknown');
    },
  );
});

describe('languageLabel', () => {
  it('names the languages the app cares about', () => {
    expect(languageLabel('zh')).toBe('Mandarin');
    expect(languageLabel('yue')).toBe('Cantonese');
    expect(languageLabel('en')).toBe('English');
    expect(languageLabel('unknown')).toBe('Unknown');
  });
});

describe('needsTranslation', () => {
  it('translates Chinese and passes everything else through', () => {
    expect(needsTranslation('zh')).toBe(true);
    expect(needsTranslation('yue')).toBe(true);
    expect(needsTranslation('en')).toBe(false);
    expect(needsTranslation('ja')).toBe(false);
    expect(needsTranslation('unknown')).toBe(false);
  });
});

describe('chineseVariety', () => {
  it.each([
    ['佢喺边度？', 'yue'],
    ['我哋去咗食饭。', 'yue'],
    ['呢个系咩嘢嚟㗎？', 'yue'],
    ['他在哪里？', 'zh'],
    ['我们去吃饭了。', 'zh'],
    ['他是数学系的学生。', 'zh'],
  ] as const)('reads %s as %s', (text, expected) => {
    expect(chineseVariety(text, 'zh')).toBe(expected);
    expect(chineseVariety(text, 'yue')).toBe(expected);
  });

  it('keeps the previous variety when the text shows neither', () => {
    expect(chineseVariety('好。', 'yue')).toBe('yue');
    expect(chineseVariety('好。', 'zh')).toBe('zh');
    expect(chineseVariety('OK', 'yue')).toBe('yue');
  });

  it('treats more Cantonese than Mandarin words as Cantonese', () => {
    expect(chineseVariety('佢话今日唔得闲，你明天再来吧。', 'zh')).toBe('yue');
  });
});

describe('looksCantonese', () => {
  it('spots characters only written Cantonese uses', () => {
    expect(looksCantonese('佢喺边度？')).toBe(true);
    expect(looksCantonese('他在哪里？')).toBe(false);
  });
});

describe('hasKanaOrHangul', () => {
  it('spots Japanese kana and Korean hangul but not Chinese characters', () => {
    expect(hasKanaOrHangul('ありがとう')).toBe(true);
    expect(hasKanaOrHangul('감사합니다')).toBe(true);
    expect(hasKanaOrHangul('他全回来了。')).toBe(false);
    expect(hasKanaOrHangul('See you.')).toBe(false);
  });
});
