import { describe, expect, it } from 'vitest';
import { languageLabel, parseLanguageTag } from '../../src/asr/language';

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
