import { describe, expect, it } from 'vitest';
import {
  fixCharacterJyutping,
  pickJyutping,
  tonesFit,
  // @ts-expect-error The build script is plain JavaScript without types.
} from '../../scripts/jyutping-readings.mjs';

interface Entry {
  traditional: string;
  pinyin: string;
  jyutping: string;
  frequency: number;
}

const fix = fixCharacterJyutping as (
  entries: Entry[],
  candidates: (c: string) => string[],
) => number;
const pick = pickJyutping as (pinyin: string, votes: Map<string, number>) => string | null;
const fits = tonesFit as (pinyin: string, jyutping: string) => boolean;

describe('Jyutping for each reading of a character', () => {
  it('matches Mandarin and Cantonese tones loosely, and lets checked syllables fit any', () => {
    expect(fits('zhong1', 'zung1')).toBe(true);
    expect(fits('zhong4', 'zung3')).toBe(true);
    expect(fits('zhong4', 'zung1')).toBe(false);
    expect(fits('hang2', 'hong4')).toBe(true);
    expect(fits('zhang3', 'zoeng2')).toBe(true);
    expect(fits('le4', 'lok6')).toBe(true);
    expect(fits('de2', 'dak1')).toBe(true);
    expect(fits('le5', 'liu5')).toBe(true);
  });

  it('takes the most common reading, unless a fitting one has a fair share', () => {
    expect(
      pick(
        'xing2',
        new Map([
          ['hang4', 939],
          ['haang4', 411],
        ]),
      ),
    ).toBe('hang4');
    // 数 shǔ: sou3 is commoner in the words, but sou2 fits the third tone.
    expect(
      pick(
        'shu3',
        new Map([
          ['sou3', 85],
          ['sou2', 37],
        ]),
      ),
    ).toBe('sou2');
    expect(
      pick(
        'shu3',
        new Map([
          ['sou3', 85],
          ['sou2', 5],
        ]),
      ),
    ).toBe('sou3');
    expect(pick('zhong1', new Map())).toBeNull();
  });

  it('gives 中 zhòng the zung3 of 中奖 and 看中, and leaves 中 zhōng as it was', () => {
    const entries: Entry[] = [
      { traditional: '中', pinyin: 'zhong1', jyutping: 'zung1', frequency: 243191 },
      { traditional: '中', pinyin: 'zhong4', jyutping: 'zung1', frequency: 243191 },
      { traditional: '中國', pinyin: 'Zhong1 guo2', jyutping: 'zung1 gwok3', frequency: 200000 },
      { traditional: '中獎', pinyin: 'zhong4 jiang3', jyutping: 'zung3 zoeng2', frequency: 900 },
      { traditional: '看中', pinyin: 'kan4 zhong4', jyutping: 'hon3 zung3', frequency: 1200 },
    ];
    expect(fix(entries, () => ['zung1', 'zung3'])).toBe(1);
    expect(entries.map((e) => e.jyutping)).toEqual([
      'zung1',
      'zung3',
      'zung1 gwok3',
      'zung3 zoeng2',
      'hon3 zung3',
    ]);
  });

  it('falls back to a candidate whose tone fits when no word uses the reading', () => {
    const entries: Entry[] = [
      { traditional: '好', pinyin: 'hao4', jyutping: 'hou2', frequency: 92543 },
    ];
    fix(entries, () => ['hou2', 'hou3']);
    expect(entries[0]?.jyutping).toBe('hou3');
  });
});
