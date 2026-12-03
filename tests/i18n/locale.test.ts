import { describe, expect, it } from 'vitest';
import {
  detectLocale,
  isLocale,
  readLocale,
  saveLocale,
  typingLanguage,
} from '../../src/i18n/locale';

describe('detectLocale', () => {
  it('picks Traditional Chinese for Hong Kong, Macau, Taiwan and Cantonese', () => {
    for (const tag of ['zh-HK', 'zh-MO', 'zh-TW', 'zh-Hant', 'zh-Hant-HK', 'yue', 'yue-HK']) {
      expect(detectLocale([tag])).toBe('zh-Hant');
    }
  });

  it('picks Simplified Chinese for other Chinese settings', () => {
    for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans', 'zh-Hans-HK', 'yue-Hans']) {
      expect(detectLocale([tag])).toBe('zh-Hans');
    }
  });

  it('uses the first English or Chinese language in the list, else English', () => {
    expect(detectLocale(['fr-FR', 'zh-CN'])).toBe('zh-Hans');
    expect(detectLocale(['en-US', 'zh-HK'])).toBe('en');
    expect(detectLocale(['fr-FR'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });
});

describe('interface language preference', () => {
  it('is empty until chosen, then remembered', () => {
    localStorage.clear();
    expect(readLocale(localStorage)).toBeNull();
    saveLocale(localStorage, 'zh-Hant');
    expect(readLocale(localStorage)).toBe('zh-Hant');
    saveLocale(localStorage, 'en');
    expect(readLocale(localStorage)).toBe('en');
  });

  it('ignores unknown stored values and storage that throws or is missing', () => {
    localStorage.clear();
    localStorage.setItem('ui-language', '<script>');
    expect(readLocale(localStorage)).toBeNull();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readLocale(broken)).toBeNull();
    expect(() => {
      saveLocale(broken, 'zh-Hans');
    }).not.toThrow();
    expect(readLocale(null)).toBeNull();
  });

  it('accepts only known locales', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('zh-Hans')).toBe(true);
    expect(isLocale('zh-Hant')).toBe(true);
    expect(isLocale('zh')).toBe(false);
    expect(isLocale(3)).toBe(false);
  });
});

describe('typingLanguage', () => {
  it('takes English in the English interface and Chinese in either Chinese one', () => {
    expect(typingLanguage('en')).toBe('en');
    expect(typingLanguage('zh-Hans')).toBe('zh');
    expect(typingLanguage('zh-Hant')).toBe('zh');
  });
});
