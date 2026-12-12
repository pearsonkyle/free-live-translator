import { describe, expect, it } from 'vitest';
import { LEARN_MESSAGES } from '../../../src/features/learn/messages';
import { LOCALES } from '../../../src/i18n/locale';

function texts(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (typeof value === 'function') {
    const fn = value as (...args: unknown[]) => unknown;
    texts(fn(3, 7), out);
    texts(fn(1, 1), out);
    texts(fn('X', 'Y'), out);
  } else if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((inner) => texts(inner, out));
  }
  return out;
}

function shape(value: unknown): unknown {
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  }
  return typeof value;
}

const SIMPLIFIED_ONLY =
  /[这们说语载时实译动设备显录频复记启听试较简体线离网络应报学习练课页单题择个对过还关处为后长东区图档数据开词读释顺导码张续结库]/;
const TRADITIONAL_ONLY =
  /[這們說語載時實譯動設備顯錄頻複記啟聽試較簡體線離網絡應報學習練課頁單題擇個對過還關處為後長東區圖檔數據開詞讀釋順導碼張續結庫]/;

describe('learn text', () => {
  it('has the same entries in every language, none empty', () => {
    for (const locale of LOCALES) {
      expect(shape(LEARN_MESSAGES[locale])).toEqual(shape(LEARN_MESSAGES.en));
      for (const text of texts(LEARN_MESSAGES[locale])) {
        expect(text.trim()).not.toBe('');
      }
    }
  });

  it('keeps each Chinese script consistent', () => {
    for (const text of texts(LEARN_MESSAGES['zh-Hans'])) {
      expect(text).not.toMatch(TRADITIONAL_ONLY);
    }
    for (const text of texts(LEARN_MESSAGES['zh-Hant'])) {
      expect(text).not.toMatch(SIMPLIFIED_ONLY);
    }
  });

  it('counts in English', () => {
    expect(LEARN_MESSAGES.en.page.unitLessons(1, 3)).toBe('1 of 3 lessons');
    expect(LEARN_MESSAGES.en.lesson.score(80)).toBe('80% right on the first try');
    expect(LEARN_MESSAGES.en.story.doneDetail(2, 3)).toBe('2 of 3 questions right.');
  });
});
