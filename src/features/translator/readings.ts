import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment } from '../../engines/dictionary/segment';
import { readingsFor, type ReadingKind } from '../words/reading';

/** One syllable of a reading, with its tone for colouring (0 for none). */
export interface ReadingSyllable {
  text: string;
  tone: number;
}

/** One word's reading: its syllables, then any punctuation that follows it. */
export interface ReadingWord {
  hanzi?: string;
  gloss?: string;
  syllables: ReadingSyllable[];
  after: string;
}

/** Full-width punctuation as it is written in pinyin. */
const PUNCTUATION: Readonly<Record<string, string>> = {
  '，': ',',
  '、': ',',
  '。': '.',
  '？': '?',
  '！': '!',
  '；': ';',
  '：': ':',
  '“': '"',
  '”': '"',
  '「': '"',
  '」': '"',
  '『': '"',
  '』': '"',
  '（': '(',
  '）': ')',
};

/**
 * The reading of a Chinese line, word by word, from the dictionary: words
 * give polyphones their reading in context (银行 is yínháng, 行走 xíngzǒu).
 * A character the dictionary does not know stands for itself.
 */
export function readingWords(
  text: string,
  dictionary: Dictionary,
  kind: ReadingKind,
): ReadingWord[] {
  const words: ReadingWord[] = [];
  for (const token of segment(text, dictionary)) {
    if (token.han) {
      words.push({
        hanzi: token.text,
        gloss: token.entry?.definitions.slice(0, 2).join(' · ') ?? '',
        syllables: readingsFor(token.text, token.entry, kind).map((part) =>
          part.reading === ''
            ? { text: part.text, tone: 0 }
            : { text: part.reading, tone: part.tone },
        ),
        after: '',
      });
      continue;
    }
    const plain = Array.from(token.text, (char) => PUNCTUATION[char] ?? char)
      .join('')
      .trim();
    if (plain === '') {
      continue;
    }
    const last = words.at(-1);
    if (last && /^[^\p{L}\p{N}]+$/u.test(plain)) {
      last.after += plain;
    } else {
      words.push({ syllables: [{ text: plain, tone: 0 }], after: '' });
    }
  }
  return words;
}

/** The kind of reading for Chinese of a language: Jyutping for Cantonese, else pinyin. */
export function readingKindFor(lang: string): ReadingKind {
  return lang === 'yue' || lang === 'zh-HK' ? 'jyutping' : 'pinyin';
}
