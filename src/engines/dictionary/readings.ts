import type { Dictionary } from './dictionary';
import type { WordEntry } from './types';

/** One way to say a character, with what it means said that way. */
export interface ReadingGroup {
  /** CC-CEDICT pinyin with its tone number, in lower case: "zhong4". */
  pinyin: string;
  /** Jyutping for this reading, usually one: "zung3". */
  jyutping: string[];
  /** Meanings for this reading; names and variant notes last. */
  definitions: string[];
  /** A common word in which the character is said this way, if any. */
  example: WordEntry | null;
}

/** Meanings that say little to a learner: put after the real ones. */
const MINOR =
  /^(?:surname |(?:old |archaic |ancient |unofficial |Japanese )?variant of |used in |see |\(archaic\)|\(old\))/i;

function usefulness(entry: WordEntry): number {
  const hskBonus = entry.hsk > 0 ? (8 - entry.hsk) * 4 : 0;
  return Math.log(entry.frequency + 1) + hskBonus;
}

/**
 * A character's readings, each with its own meanings, Jyutping and an example
 * word: 中 is zhōng "middle; China" (中国) and zhòng "to hit (a target)"
 * (中奖). Readings that differ only in capitals (a name) are one reading.
 * The dictionary's usual reading comes first, then the others by how much
 * they are used in words.
 */
export function readingGroups(
  char: string,
  dictionary: Dictionary,
  maxDefinitions = 6,
): ReadingGroup[] {
  const groups = new Map<string, ReadingGroup & { order: number }>();
  for (const entry of dictionary.lookup(char)) {
    const key = entry.pinyin.trim().toLowerCase();
    if (!/^[a-zü:]+[1-5]$/.test(key)) {
      continue;
    }
    let group = groups.get(key);
    if (!group) {
      group = { pinyin: key, jyutping: [], definitions: [], example: null, order: groups.size };
      groups.set(key, group);
    }
    for (const syllable of entry.jyutping.split(/\s+/).filter(Boolean)) {
      if (!group.jyutping.includes(syllable)) {
        group.jyutping.push(syllable);
      }
    }
    for (const definition of entry.definitions) {
      if (!group.definitions.includes(definition)) {
        group.definitions.push(definition);
      }
    }
  }
  if (groups.size === 0) {
    return [];
  }

  // The best example and the total use of each reading, from the words that contain it.
  const best = new Map<string, { entry: WordEntry; score: number }>();
  const use = new Map<string, number>();
  for (const entry of dictionary.entries()) {
    const simplified = Array.from(entry.simplified);
    if (simplified.length < 2 || simplified.length > 4) {
      continue;
    }
    const at = simplified.indexOf(char);
    const position = at >= 0 ? at : Array.from(entry.traditional).indexOf(char);
    const syllable = entry.pinyin.split(' ')[position]?.toLowerCase();
    if (position < 0 || syllable === undefined || !groups.has(syllable)) {
      continue;
    }
    const score = usefulness(entry);
    use.set(syllable, (use.get(syllable) ?? 0) + Math.log(entry.frequency + 2));
    if (score > (best.get(syllable)?.score ?? -Infinity)) {
      best.set(syllable, { entry, score });
    }
  }

  // The dictionary's usual reading first (it knows HSK levels), then the rest by use.
  const rank = (group: { pinyin: string; order: number }): number =>
    group.order === 0 ? Infinity : (use.get(group.pinyin) ?? 0);
  return [...groups.values()]
    .sort((a, b) => rank(b) - rank(a) || a.order - b.order)
    .map(({ pinyin, jyutping, definitions }) => ({
      pinyin,
      jyutping,
      definitions: [
        ...definitions.filter((d) => !MINOR.test(d)),
        ...definitions.filter((d) => MINOR.test(d)),
      ].slice(0, maxDefinitions),
      example: best.get(pinyin)?.entry ?? null,
    }));
}
