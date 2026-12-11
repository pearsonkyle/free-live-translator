import { describe, expect, it } from 'vitest';
import { SHELL_MESSAGES, type ShellMessages } from '../../src/app/shellMessages';
import { LOCALES } from '../../src/i18n/locale';

function allTexts(messages: ShellMessages): string[] {
  const texts: string[] = [];
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      texts.push(value);
    } else if (typeof value === 'function') {
      const fn = value as (...args: unknown[]) => unknown;
      visit(fn('1', '2'));
      visit(fn(1));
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

// Characters written differently in the two scripts.
const SIMPLIFIED_ONLY =
  /[这们说语载时实译动设备显录频复记启听试较简体线离网络应报学习练课页单题择设个对过还关处为后长东区图档数据开]/;
const TRADITIONAL_ONLY =
  /[這們說語載時實譯動設備顯錄頻複記啟聽試較簡體線離網絡應報學習練課頁單題擇設個對過還關處為後長東區圖檔數據開]/;

describe('shell text', () => {
  it('has the same entries in every language', () => {
    const english = shape(SHELL_MESSAGES.en);
    for (const locale of LOCALES) {
      expect(shape(SHELL_MESSAGES[locale])).toEqual(english);
    }
  });

  it('has no empty text', () => {
    for (const locale of LOCALES) {
      for (const text of allTexts(SHELL_MESSAGES[locale])) {
        expect(text.trim()).not.toBe('');
      }
    }
  });

  it('keeps each Chinese script consistent', () => {
    for (const text of allTexts(SHELL_MESSAGES['zh-Hans'])) {
      expect(text).not.toMatch(TRADITIONAL_ONLY);
    }
    for (const text of allTexts(SHELL_MESSAGES['zh-Hant'])) {
      expect(text).not.toMatch(SIMPLIFIED_ONLY);
    }
  });

  it('translates every visible label away from English', () => {
    const english = allTexts(SHELL_MESSAGES.en);
    for (const locale of ['zh-Hans', 'zh-Hant'] as const) {
      const chinese = allTexts(SHELL_MESSAGES[locale]);
      const same = chinese.filter((text, i) => text === english[i] && /[a-z]{4,}/i.test(text));
      expect(same).toEqual([]);
    }
  });
});
