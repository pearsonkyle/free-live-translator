import { readingTones, spokenWordTones } from '../pitch/tones';

export interface SoundPart {
  char: string;
  /** Numbered pinyin as written (ni3) and as said in this word (ni2). */
  written: string;
  said: string;
  /** "r" on the syllable that takes erhua (wánr). */
  suffix: string;
}

/**
 * The syllables of a Mandarin word as they are said: tone changes applied
 * (你好 ní hǎo, 不对 bú duì, 一起 yì qǐ), and erhua joined to the syllable
 * before it (好玩儿 hǎo wánr). Empty when the reading does not fit the word.
 */
export function soundParts(word: string, pinyin: string): SoundPart[] {
  const syllables = pinyin.trim().toLowerCase().split(/\s+/);
  const erhua = syllables.at(-1) === 'r5' && word.endsWith('儿');
  const plain = erhua ? syllables.slice(0, -1) : syllables;
  const chars = Array.from(erhua ? word.slice(0, -1) : word);
  if (chars.length !== plain.length || plain.some((syllable) => !/^[a-z:]+[1-5]$/.test(syllable))) {
    return [];
  }
  const said = spokenWordTones(chars.join(''), readingTones(plain.join(' ')));
  return plain.map((syllable, i) => ({
    char: chars[i] ?? '',
    written: syllable,
    said: `${syllable.slice(0, -1)}${String(said[i] ?? 5)}`,
    suffix: erhua && i === plain.length - 1 ? 'r' : '',
  }));
}
