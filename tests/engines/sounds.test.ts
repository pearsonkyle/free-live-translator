// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bareWord, normalisePinyin, soundKey } from '../../src/engines/sounds/keys';
import { soundParts } from '../../src/engines/sounds/parts';
import { parseSoundsIndex, WordSounds } from '../../src/engines/sounds/wordSounds';
import { SOUND_FILES, SOUNDS_INDEX } from '../content/fakeSounds';

function sounds(): WordSounds {
  return new WordSounds(parseSoundsIndex(SOUNDS_INDEX), (file) => {
    const bytes = SOUND_FILES[file];
    return bytes
      ? Promise.resolve(bytes.slice().buffer)
      : Promise.reject(new Error(`no file ${String(file)}`));
  });
}

describe('word sound keys', () => {
  it('spells readings the CC-CEDICT way', () => {
    expect(normalisePinyin(' Lü4  se4 ')).toBe('lu:4 se4');
    expect(normalisePinyin('lv4 se4')).toBe('lu:4 se4');
    expect(soundKey('绿色', 'lv4 se4')).toBe('绿色|lu:4 se4');
    expect(soundKey('', 'hang2')).toBe('|hang2');
  });

  it('finds the word in a line', () => {
    expect(bareWord('你好！')).toBe('你好');
    expect(bareWord(' 银行。')).toBe('银行');
  });
});

describe('word sounds', () => {
  it('finds a word in its usual reading, or in the reading asked for', () => {
    const pack = sounds();
    expect(pack.find('你好。')?.key).toBe('你好|ni3 hao3');
    expect(pack.find('你好', 'ni3 hao3')?.key).toBe('你好|ni3 hao3');
    expect(pack.find('绿色', 'lv4 se4')?.key).toBe('绿色|lu:4 se4');
    expect(pack.find('綠色')?.key).toBe('綠色|lu:4 se4');
    expect(pack.find('你们')).toBeNull();
    expect(pack.find('你好', 'ni2 hao3')).toBeNull();
  });

  it('says a lone character in another reading as its syllable', () => {
    const pack = sounds();
    expect(pack.find('行')?.key).toBe('行|xing2');
    expect(pack.find('行', 'hang2')?.key).toBe('|hang2');
    expect(pack.find('你', 'ni2')?.key).toBe('|ni2');
    expect(pack.find('', 'hao3')?.key).toBe('|hao3');
  });

  it('reads just the clip from its file', async () => {
    const pack = sounds();
    const clip = pack.find('', 'ni2');
    expect(clip && [...new Uint8Array(await pack.bytes(clip))]).toEqual([5, 6, 7]);
  });

  it('says so when a clip runs past the end of its file', async () => {
    const pack = new WordSounds(
      parseSoundsIndex({ ...SOUNDS_INDEX, clips: { '|ni2': [0, 5, 9, 300] } }),
      () => Promise.resolve(new Uint8Array(7).buffer),
    );
    const clip = pack.find('', 'ni2');
    await expect(clip ? pack.bytes(clip) : Promise.resolve()).rejects.toThrow(/damaged/);
  });

  it('refuses an index it does not understand', () => {
    expect(() => parseSoundsIndex({ ...SOUNDS_INDEX, format: 2 })).toThrow();
    expect(() => parseSoundsIndex({ ...SOUNDS_INDEX, clips: { 'a|b': [0, 0] } })).toThrow();
  });
});

describe('sound by sound', () => {
  it('gives each syllable as it is said in the word', () => {
    expect(soundParts('你好', 'ni3 hao3').map((part) => [part.char, part.said])).toEqual([
      ['你', 'ni2'],
      ['好', 'hao3'],
    ]);
    expect(soundParts('不对', 'bu4 dui4').map((part) => part.said)).toEqual(['bu2', 'dui4']);
    expect(soundParts('一起', 'yi1 qi3').map((part) => part.said)).toEqual(['yi4', 'qi3']);
    expect(soundParts('一月', 'yi1 yue4').map((part) => part.said)).toEqual(['yi1', 'yue4']);
    expect(soundParts('朋友', 'peng2 you5').map((part) => part.said)).toEqual(['peng2', 'you5']);
  });

  it('joins erhua to the syllable before it', () => {
    expect(soundParts('好玩儿', 'hao3 wan2 r5')).toEqual([
      { char: '好', written: 'hao3', said: 'hao3', suffix: '' },
      { char: '玩', written: 'wan2', said: 'wan2', suffix: 'r' },
    ]);
  });

  it('gives nothing when the reading does not fit the word', () => {
    expect(soundParts('你好', 'ni3')).toEqual([]);
    expect(soundParts('卡拉OK', 'ka3 la1 O K')).toEqual([]);
  });
});
