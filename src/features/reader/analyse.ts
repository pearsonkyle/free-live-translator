import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment, sentences } from '../../engines/dictionary/segment';
import type { WordEntry } from '../../engines/dictionary/types';

export interface ReaderSentence {
  index: number;
  text: string;
}

export interface ReaderParagraph {
  sentences: ReaderSentence[];
}

/** Paragraphs (by line break), each split into sentences numbered across the whole text. */
export function paragraphsOf(text: string): ReaderParagraph[] {
  const out: ReaderParagraph[] = [];
  let index = 0;
  for (const line of text.split(/\n+/)) {
    const parts = sentences(line)
      .map((sentence) => sentence.text.trim())
      .filter((sentence) => sentence !== '');
    if (parts.length > 0) {
      out.push({
        sentences: parts.map((sentence) => {
          const item = { index, text: sentence };
          index += 1;
          return item;
        }),
      });
    }
  }
  return out;
}

export interface Suggestion {
  entry: WordEntry;
  count: number;
}

/**
 * Words worth learning from a text: every dictionary word in it that is not
 * saved yet, scored by how common it is, how early it is in HSK and how often
 * it appears here.
 */
export function suggestWords(
  text: string,
  dictionary: Dictionary,
  isKnown: (word: string) => boolean,
  limit = 24,
): { suggestions: Suggestion[]; distinct: number; unknown: number } {
  const counts = new Map<string, Suggestion>();
  for (const token of segment(text, dictionary)) {
    if (!token.han || !token.entry) {
      continue;
    }
    const key = token.entry.simplified;
    const found = counts.get(key);
    if (found) {
      found.count += 1;
    } else {
      counts.set(key, { entry: token.entry, count: 1 });
    }
  }
  const unknown = [...counts.values()].filter((item) => !isKnown(item.entry.simplified));
  const score = (item: Suggestion): number =>
    Math.log(item.entry.frequency + 1) +
    (item.entry.hsk > 0 ? (8 - item.entry.hsk) * 2 : 0) +
    Math.log2(item.count) * 2;
  return {
    suggestions: unknown.sort((a, b) => score(b) - score(a)).slice(0, limit),
    distinct: counts.size,
    unknown: unknown.length,
  };
}
