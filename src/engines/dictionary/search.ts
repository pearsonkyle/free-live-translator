import { looksLikePinyin, searchKey } from '../romanise/pinyin';
import type { Dictionary } from './dictionary';
import type { WordEntry } from './types';

const HAN = /\p{Script=Han}/u;

export interface SearchResult {
  entry: WordEntry;
  /** How the query matched: the word itself, its start, its pinyin, or its meaning. */
  match: 'word' | 'prefix' | 'contains' | 'pinyin' | 'meaning';
}

/** Common, early-HSK words first. */
function usefulness(entry: WordEntry): number {
  const hskBonus = entry.hsk > 0 ? (8 - entry.hsk) * 4 : 0;
  return Math.log(entry.frequency + 1) + hskBonus;
}

function byUsefulness(a: WordEntry, b: WordEntry): number {
  return usefulness(b) - usefulness(a);
}

/** One result per word and reading. */
function unique(results: SearchResult[], limit: number): SearchResult[] {
  const seen = new Set<WordEntry>();
  const out: SearchResult[] = [];
  for (const result of results) {
    if (!seen.has(result.entry)) {
      seen.add(result.entry);
      out.push(result);
      if (out.length >= limit) {
        break;
      }
    }
  }
  return out;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Finds words by characters (either script), by pinyin with or without tones,
 * or by an English meaning.
 */
export function search(dictionary: Dictionary, query: string, limit = 40): SearchResult[] {
  const text = query.trim();
  if (text === '') {
    return [];
  }
  if (HAN.test(text)) {
    const exact = dictionary.lookup(text).map((entry) => ({ entry, match: 'word' as const }));
    const prefix: WordEntry[] = [];
    const contains: WordEntry[] = [];
    for (const entry of dictionary.entries()) {
      if (entry.simplified === text || entry.traditional === text) {
        continue;
      }
      if (entry.simplified.startsWith(text) || entry.traditional.startsWith(text)) {
        prefix.push(entry);
      } else if (entry.simplified.includes(text) || entry.traditional.includes(text)) {
        contains.push(entry);
      }
    }
    return unique(
      [
        ...exact,
        ...prefix.sort(byUsefulness).map((entry) => ({ entry, match: 'prefix' as const })),
        ...contains.sort(byUsefulness).map((entry) => ({ entry, match: 'contains' as const })),
      ],
      limit,
    );
  }

  const results: SearchResult[] = [];
  if (looksLikePinyin(text)) {
    const key = searchKey(text);
    const tones = text.match(/[1-5]/g)?.join('') ?? '';
    const pinyin = dictionary
      .byPinyin(key)
      .filter((entry) => tones === '' || entry.pinyin.replace(/[^1-5]/g, '') === tones)
      .sort(byUsefulness);
    results.push(...pinyin.map((entry) => ({ entry, match: 'pinyin' as const })));
  }
  const word = text.toLowerCase();
  // Tone numbers or marks mean pinyin, never English.
  const toned = /[1-5]|[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(word);
  if (/[a-z]/.test(word) && !toned) {
    const whole = new RegExp(`(^|[^a-z])${escapeRegExp(word)}($|[^a-z])`);
    const exactMeaning: WordEntry[] = [];
    const inMeaning: WordEntry[] = [];
    for (const entry of dictionary.entries()) {
      const definitions = entry.definitions.map((definition) => definition.toLowerCase());
      if (
        definitions.some(
          (definition) =>
            definition === word ||
            definition === `to ${word}` ||
            definition.replace(/\(.*?\)\s*/g, '') === word,
        )
      ) {
        exactMeaning.push(entry);
      } else if (definitions.some((definition) => whole.test(definition))) {
        inMeaning.push(entry);
      }
    }
    results.push(
      ...exactMeaning.sort(byUsefulness).map((entry) => ({ entry, match: 'meaning' as const })),
      ...inMeaning.sort(byUsefulness).map((entry) => ({ entry, match: 'meaning' as const })),
    );
  }
  return unique(results, limit);
}

/** Longer words that contain this text (a character or word), most useful first. */
export function wordsContaining(dictionary: Dictionary, text: string, limit = 12): WordEntry[] {
  const found: WordEntry[] = [];
  const seen = new Set<string>();
  for (const entry of dictionary.entries()) {
    if (
      entry.simplified !== text &&
      entry.traditional !== text &&
      (entry.simplified.includes(text) || entry.traditional.includes(text)) &&
      !seen.has(entry.simplified)
    ) {
      seen.add(entry.simplified);
      found.push(entry);
    }
  }
  return found.sort(byUsefulness).slice(0, limit);
}
