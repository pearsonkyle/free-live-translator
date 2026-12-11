import { describe, expect, it } from 'vitest';
import {
  alignChars,
  compareSpeech,
  jyutpingParts,
  pinyinParts,
  soundDifference,
  speechChars,
} from '../../src/engines/align/align';
import { readSyllable } from '../../src/engines/romanise/pinyin';

const SOUNDS: Record<string, string> = {
  我: 'wǒ',
  想: 'xiǎng',
  喝: 'hē',
  咖: 'kā',
  啡: 'fēi',
  他: 'tā',
  她: 'tā',
  河: 'hé',
  可: 'kě',
  飞: 'fēi',
  非: 'fēi',
  向: 'xiàng',
  先: 'xiān',
  是: 'shì',
  四: 'sì',
  十: 'shí',
};
const soundOf = (char: string): string | null => SOUNDS[char] ?? null;

describe('aligning what was heard', () => {
  it('keeps only characters, and writes numbers in characters', () => {
    expect(speechChars('我想喝咖啡。')).toEqual(['我', '想', '喝', '咖', '啡']);
    expect(speechChars('3块，10块，25个')).toEqual(Array.from('三块十块二十五个'));
    expect(speechChars('Hi 你好!')).toEqual(['你', '好']);
  });

  it('finds right, changed, missing and extra characters', () => {
    const ops = alignChars(Array.from('我想喝咖啡'), Array.from('我向喝啊咖'));
    expect(ops.map((op) => op.kind)).toEqual([
      'correct',
      'substituted',
      'correct',
      'extra',
      'correct',
      'missing',
    ]);
    expect(alignChars([], Array.from('好'))).toEqual([{ kind: 'extra', heard: '好', at: 0 }]);
    expect(alignChars(Array.from('好'), [])).toEqual([{ kind: 'missing', target: '好', at: 0 }]);
  });
});

describe('sounds', () => {
  it('reads pinyin written either way', () => {
    expect(readSyllable('hǎo')).toEqual({ base: 'hao', tone: 3 });
    expect(readSyllable('hao3')).toEqual({ base: 'hao', tone: 3 });
    expect(readSyllable('lǜ')).toEqual({ base: 'lü', tone: 4 });
    expect(readSyllable('ma')).toEqual({ base: 'ma', tone: 5 });
  });

  it('splits pinyin into initial, final and tone', () => {
    expect(pinyinParts('zhōng')).toEqual({ initial: 'zh', final: 'ong', tone: 1 });
    expect(pinyinParts('you3')).toEqual({ initial: '', final: 'iu', tone: 3 });
    expect(pinyinParts('qù')).toEqual({ initial: 'q', final: 'ü', tone: 4 });
    expect(pinyinParts('ér')).toEqual({ initial: '', final: 'er', tone: 2 });
    expect(pinyinParts('3')).toBeNull();
  });

  it('splits Jyutping into initial, final and tone', () => {
    expect(jyutpingParts('gwong2')).toEqual({ initial: 'gw', final: 'ong', tone: 2 });
    expect(jyutpingParts('ng5')).toEqual({ initial: '', final: 'ng', tone: 5 });
    expect(jyutpingParts('ngo5')).toEqual({ initial: 'ng', final: 'o', tone: 5 });
    expect(jyutpingParts('aa3')).toEqual({ initial: '', final: 'aa', tone: 3 });
    expect(jyutpingParts('hou')).toBeNull();
  });

  it('says what differs', () => {
    const parts = (text: string) => pinyinParts(text) ?? { initial: '?', final: '?', tone: 0 };
    expect(soundDifference(parts('shì'), parts('sì'))).toBe('initial');
    expect(soundDifference(parts('xiǎng'), parts('xiàng'))).toBe('tone');
    expect(soundDifference(parts('xiǎng'), parts('xiān'))).toBe('final');
    expect(soundDifference(parts('hē'), parts('kě'))).toBe('initial');
    expect(soundDifference(parts('shì'), parts('kā'))).toBe('sound');
    expect(soundDifference(parts('tā'), parts('tā'))).toBeNull();
    // The neutral tone matches any tone.
    expect(soundDifference(parts('ma'), parts('mā'))).toBeNull();
  });
});

describe('comparing a line', () => {
  const options = {
    targetSounds: ['wǒ', 'xiǎng', 'hē', 'kā', 'fēi'],
    soundOf,
    system: 'pinyin' as const,
  };

  it('scores a line said right', () => {
    const result = compareSpeech('我想喝咖啡。', '我想喝咖啡', options);
    expect(result.score).toBe(1);
    expect(result.chars.every((char) => char.status === 'right')).toBe(true);
  });

  it('forgives the same sound written another way', () => {
    const result = compareSpeech('我想喝咖啡。', '我想喝咖非', options);
    expect(result.chars[4]).toEqual({ char: '啡', status: 'right', heard: '非', difference: null });
    expect(result.score).toBe(1);
  });

  it('names a tone, an initial and a missing word', () => {
    const result = compareSpeech('我想喝咖啡', '我向可', options);
    expect(result.chars.map((char) => char.difference)).toEqual([
      null,
      'tone',
      'initial',
      null,
      null,
    ]);
    expect(result.chars.map((char) => char.status)).toEqual([
      'right',
      'different',
      'different',
      'missing',
      'missing',
    ]);
    expect(result.score).toBeCloseTo(0.2);
  });

  it('lists what was added, and scores nothing for silence', () => {
    const result = compareSpeech('我想喝咖啡', '嗯我想喝咖啡', options);
    expect(result.extra).toEqual(['嗯']);
    expect(result.score).toBe(1);
    expect(compareSpeech('我想喝咖啡', '', options).score).toBe(0);
    expect(compareSpeech('', '好', options).score).toBe(0);
  });

  it('compares Cantonese by Jyutping', () => {
    const result = compareSpeech('唔該', '唔係', {
      targetSounds: ['m4', 'goi1'],
      soundOf: (char) => ({ 唔: 'm4', 該: 'goi1', 係: 'hai6' })[char] ?? null,
      system: 'jyutping',
    });
    expect(result.chars[1]).toMatchObject({ status: 'different', difference: 'sound' });
  });
});
