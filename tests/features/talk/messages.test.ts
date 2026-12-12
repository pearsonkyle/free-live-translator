import { describe, expect, it } from 'vitest';
import { SLOTS } from '../../../src/content/wardrobe';
import { TALK_MESSAGES } from '../../../src/features/talk/messages';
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
  /[这们说语载时实译动设备显录频复记启听试较简体线离网络应报学习练课页单题择个对过还关处为后长东区图档数据开词读释顺导码张续结库话帮换围镜头发领]/;
const TRADITIONAL_ONLY =
  /[這們說語載時實譯動設備顯錄頻複記啟聽試較簡體線離網絡應報學習練課頁單題擇個對過還關處為後長東區圖檔數據開詞讀釋順導碼張續結庫話幫換圍鏡頭髮領]/;

describe('Talk and buddy text', () => {
  it('has the same entries in every language, none empty', () => {
    for (const locale of LOCALES) {
      expect(shape(TALK_MESSAGES[locale])).toEqual(shape(TALK_MESSAGES.en));
      for (const text of texts(TALK_MESSAGES[locale])) {
        expect(text.trim()).not.toBe('');
      }
      expect(Object.keys(TALK_MESSAGES[locale].buddy.slots).sort()).toEqual([...SLOTS].sort());
    }
  });

  it('keeps each Chinese script consistent', () => {
    for (const text of texts(TALK_MESSAGES['zh-Hans'])) {
      expect(text).not.toMatch(TRADITIONAL_ONLY);
    }
    for (const text of texts(TALK_MESSAGES['zh-Hant'])) {
      expect(text).not.toMatch(SIMPLIFIED_ONLY);
    }
  });

  it('says plainly that the face and voice are computer-made', () => {
    expect(TALK_MESSAGES.en.talk.disclosure).toMatch(/computer-generated face and voice/);
    expect(TALK_MESSAGES.en.talk.disclosure).toMatch(/never leaves/);
    expect(TALK_MESSAGES.en.buddy.rules.talkCount(1)).toBe('Finish a conversation in Talk');
    expect(TALK_MESSAGES.en.buddy.rules.talkCount(3)).toBe('Finish 3 conversations in Talk');
  });
});
