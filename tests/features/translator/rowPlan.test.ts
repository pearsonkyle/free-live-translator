import { describe, expect, it } from 'vitest';
import type { UtteranceMessage } from '../../../src/asr/types';
import { planRow, type RowContext } from '../../../src/features/translator/rowPlan';

function heard(lang: UtteranceMessage['lang']): UtteranceMessage {
  return { type: 'utterance', text: 'x', lang, startSec: 0, durationSec: 1, decodeMs: 1, rtf: 0.1 };
}

const ENGLISH_OWNER: RowContext = {
  owner: 'en',
  myEnglish: 'off',
  myChinese: false,
  readsIn: 'mandarin',
};
const CHINESE_OWNER: RowContext = { ...ENGLISH_OWNER, owner: 'zh' };

describe('planRow', () => {
  it('for an English speaker: heard Chinese is read in English, typed English is shown in Chinese', () => {
    expect(planRow(heard('zh'), 'en', ENGLISH_OWNER)).toEqual({
      translate: true,
      toChinese: null,
      large: false,
    });
    expect(planRow(heard('yue'), 'en', ENGLISH_OWNER).large).toBe(false);
    expect(planRow(null, 'en', ENGLISH_OWNER)).toEqual({
      translate: true,
      toChinese: 'mandarin',
      large: true,
    });
    expect(planRow(heard('en'), 'en', ENGLISH_OWNER).translate).toBe(false);
    expect(planRow(heard('en'), 'en', { ...ENGLISH_OWNER, myEnglish: 'cantonese' })).toEqual({
      translate: true,
      toChinese: 'cantonese',
      large: true,
    });
  });

  it('for a Chinese speaker: heard English is read in Chinese, own Chinese is shown in English', () => {
    expect(planRow(heard('en'), 'zh', { ...CHINESE_OWNER, readsIn: 'cantonese' })).toEqual({
      translate: true,
      toChinese: 'cantonese',
      large: false,
    });
    expect(planRow(null, 'zh', CHINESE_OWNER)).toEqual({
      translate: true,
      toChinese: null,
      large: true,
    });
    expect(planRow(heard('zh'), 'zh', CHINESE_OWNER).large).toBe(false);
    expect(planRow(heard('yue'), 'zh', { ...CHINESE_OWNER, myChinese: true })).toEqual({
      translate: true,
      toChinese: null,
      large: true,
    });
    // "Translate my English" belongs to the English interface only.
    expect(planRow(heard('en'), 'zh', { ...CHINESE_OWNER, myEnglish: 'mandarin' }).large).toBe(
      false,
    );
  });

  it('leaves other languages untranslated', () => {
    expect(planRow(heard('ja'), 'en', ENGLISH_OWNER).translate).toBe(false);
    expect(planRow(heard('ko'), 'zh', CHINESE_OWNER).translate).toBe(false);
  });
});
