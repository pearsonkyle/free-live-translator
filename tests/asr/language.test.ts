import { describe, expect, it } from 'vitest';
import { languageLabel, needsTranslation, parseLanguageTag } from '../../src/asr/language';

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
