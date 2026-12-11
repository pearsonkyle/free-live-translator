import type { Settings } from '../../app/settings';
import type { WordEntry } from '../../engines/dictionary/types';
import { jyutpingSyllables, jyutpingTone } from '../../engines/romanise/jyutping';
import { markSyllable, toneOf } from '../../engines/romanise/pinyin';

/** One character (or a run of them, when readings and characters do not line up) and its reading. */
export interface CharReading {
  text: string;
  reading: string;
  /** Tone colour class number: 1–4 Mandarin, 1–6 Cantonese, 0 for neutral or unknown. */
  tone: number;
}

export type ReadingKind = 'pinyin' | 'jyutping';

/** The romanisation shown over characters for a track. Both tracks show pinyin over, jyutping beside. */
export function readingKind(track: Settings['track']): ReadingKind {
  return track === 'cantonese' ? 'jyutping' : 'pinyin';
}

/** The language tag for Chinese text in the learner's chosen track and script. */
export function chineseLang(settings: Pick<Settings, 'track' | 'script'>): string {
  if (settings.track === 'cantonese') {
    return 'zh-HK';
  }
  return settings.script === 'traditional' ? 'zh-Hant' : 'zh-Hans';
}

/** A word written in the learner's script. */
export function writtenForm(entry: WordEntry, script: Settings['script']): string {
  return script === 'traditional' ? entry.traditional : entry.simplified;
}

/** The word as written in the other script, or "" when it is the same. */
export function otherForm(entry: WordEntry, script: Settings['script']): string {
  if (entry.traditional === entry.simplified) {
    return '';
  }
  return script === 'traditional' ? entry.simplified : entry.traditional;
}

/** Marked pinyin for display: "gong1 zuo4" → "gōng zuò". */
export function displayPinyin(pinyin: string): string {
  return pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((syllable) => (/[a-zü:]/i.test(syllable) ? markSyllable(syllable) : syllable))
    .join(' ');
}

function syllablesOf(entry: WordEntry, kind: ReadingKind): { reading: string; tone: number }[] {
  if (kind === 'jyutping') {
    return jyutpingSyllables(entry.jyutping).map((syllable) => ({
      reading: syllable,
      tone: jyutpingTone(syllable) ?? 0,
    }));
  }
  return entry.pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((syllable) => {
      const letters = /[a-zü:]/i.test(syllable);
      const tone = letters ? toneOf(syllable) : 0;
      return { reading: letters ? markSyllable(syllable) : syllable, tone: tone === 5 ? 0 : tone };
    });
}

/**
 * Pairs each character of a word with its syllable. When the counts differ
 * (a missing reading, erhua, letters), the whole word gets the whole reading.
 */
export function readingsFor(
  word: string,
  entry: WordEntry | null,
  kind: ReadingKind,
): CharReading[] {
  const chars = Array.from(word);
  const syllables = entry ? syllablesOf(entry, kind) : [];
  if (syllables.length === chars.length) {
    return chars.map((text, i) => ({
      text,
      reading: syllables[i]?.reading ?? '',
      tone: syllables[i]?.tone ?? 0,
    }));
  }
  return [{ text: word, reading: syllables.map((s) => s.reading).join(' '), tone: 0 }];
}

/** True if the character is a Chinese character (CJK ideograph). */
export function isHan(char: string): boolean {
  return /\p{Script=Han}/u.test(char);
}

/** The Chinese characters of a word, without repeats. */
export function hanChars(word: string): string[] {
  return [...new Set(Array.from(word).filter(isHan))];
}
