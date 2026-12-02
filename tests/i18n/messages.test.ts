import { describe, expect, it } from 'vitest';
import { LOCALES } from '../../src/i18n/locale';
import { MESSAGES, type Messages } from '../../src/i18n/messages';

/** Every text in a message set, with sample values for the ones that take them. */
function allTexts(messages: Messages): string[] {
  const texts: string[] = [];
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      texts.push(value);
    } else if (typeof value === 'function') {
      const fn = value as (...args: unknown[]) => unknown;
      visit(fn('1', '2', '3'));
      visit(fn('1', '2', true));
      visit(fn('1', '2', false));
      visit(fn(75));
      visit(fn(5));
    } else if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(visit);
    }
  };
  visit(messages);
  return texts;
}

function shape(value: unknown): unknown {
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  }
  return typeof value;
}

// Characters written differently in the two scripts, common in this interface.
const SIMPLIFIED_ONLY = /[这们说语载时实译动设备显录频复记启听试较简体线离网络应报]/;
const TRADITIONAL_ONLY = /[這們說語載時實譯動設備顯錄頻複記啟聽試較簡體線離網絡應報]/;

describe('interface text', () => {
  it('has the same entries in every language', () => {
    const english = shape(MESSAGES.en);
    for (const locale of LOCALES) {
      expect(shape(MESSAGES[locale])).toEqual(english);
    }
  });

  it('has no empty text', () => {
    for (const locale of LOCALES) {
      for (const text of allTexts(MESSAGES[locale])) {
        expect(text.trim()).not.toBe('');
      }
    }
  });

  it('keeps each Chinese script consistent', () => {
    for (const text of allTexts(MESSAGES['zh-Hans'])) {
      expect(text).not.toMatch(TRADITIONAL_ONLY);
    }
    for (const text of allTexts(MESSAGES['zh-Hant'])) {
      expect(text).not.toMatch(SIMPLIFIED_ONLY);
    }
  });

  it('translates every visible label away from English', () => {
    const english = allTexts(MESSAGES.en);
    for (const locale of ['zh-Hans', 'zh-Hant'] as const) {
      const chinese = allTexts(MESSAGES[locale]);
      const same = chinese.filter((text, i) => text === english[i] && /[a-z]{4,}/i.test(text));
      expect(same).toEqual([]);
    }
  });

  it('formats durations in each language', () => {
    expect(MESSAGES.en.duration(75)).toBe('1 min 15 s');
    expect(MESSAGES['zh-Hans'].duration(75)).toBe('1 分 15 秒');
    expect(MESSAGES['zh-Hant'].duration(5)).toBe('5 秒');
  });
});
