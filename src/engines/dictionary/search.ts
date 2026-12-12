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

/** How much a word's main sense counts for, against its usefulness. */
const MAIN_SENSE = 8;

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
    // "Good morning!" and "(of time) early" both match their plain words.
    const plain = (definition: string): string =>
      definition
        .toLowerCase()
        .replace(/\(.*?\)\s*/g, '')
        .replace(/[!?.]+$/, '')
        .trim();
    // "big; large; great" is one sense with three ways to say it.
    const exact = (definition: string): boolean =>
      definition.split(/;\s*/).some((part) => {
        const bare = plain(part);
        return bare === word || bare === `to ${word}`;
      });
    // A phrase ("good morning") is best answered by a set expression whose main
    // sense it is (早上好), even a rare one, before a common word that has it
    // as a later sense (早 "early / … / Good morning!"). For one word, a common
    // word stays first and its main sense only breaks near-ties.
    const phrase = word.includes(' ');
    const mainMeaning: WordEntry[] = [];
    const exactMeaning: WordEntry[] = [];
    const inMeaning: WordEntry[] = [];
    const main = new Set<WordEntry>();
    for (const entry of dictionary.entries()) {
      const [first = '', ...rest] = entry.definitions;
      if (exact(first)) {
        main.add(entry);
        (phrase ? mainMeaning : exactMeaning).push(entry);
      } else if (rest.some(exact)) {
        exactMeaning.push(entry);
      } else if (entry.definitions.some((definition) => whole.test(definition.toLowerCase()))) {
        inMeaning.push(entry);
      }
    }
    const score = (entry: WordEntry): number =>
      usefulness(entry) + (main.has(entry) ? MAIN_SENSE : 0);
    results.push(
      ...[
        mainMeaning.sort(byUsefulness),
        exactMeaning.sort((a, b) => score(b) - score(a)),
        inMeaning.sort(byUsefulness),
      ].flatMap((group) => group.map((entry) => ({ entry, match: 'meaning' as const }))),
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
