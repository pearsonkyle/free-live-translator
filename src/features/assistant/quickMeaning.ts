import type { Dictionary } from '../../engines/dictionary/dictionary';
import { plainGloss } from '../../engines/lesson/placement';
import { markedWord } from '../../engines/romanise/pinyin';

/** Limit the shortcut to explicit single-entry requests for an English gloss. */
interface MeaningRequest {
  word: string;
  single: boolean;
}

export function meaningRequest(text: string): MeaningRequest | undefined {
  const match =
    /^(?:translate\s+([\p{Script=Han}]{1,8})\s+(?:in)?to english|what does\s+([\p{Script=Han}]{1,8})\s+mean(?: in english)?)[.?!]?(?:\s+(one word only)[.!]?)?$/iu.exec(
      text,
    );
  const word = match?.[1] ?? match?.[2];
  return word ? { word, single: !!match?.[3] } : undefined;
}

export function quickMeaning(
  { word, single }: MeaningRequest,
  dictionary: Dictionary,
): string | null {
  const entries = dictionary.lookup(word);
  const entry = entries[0];
  if (entries.length !== 1 || !entry) return null;
  const meanings = entry.definitions
    .map((d) => plainGloss([d]))
    .filter((m) => m && /[a-z]/i.test(m) && !/[\p{Script=Han}[\]]/u.test(m));
  if (single) {
    const first = meanings[0]?.split(';')[0]?.trim();
    return first && /^[a-z]+$/i.test(first) ? first : null;
  }
  if (!meanings.length) return null;
  return (
    word +
    ' (' +
    markedWord(entry.pinyin) +
    ') — ' +
    Array.from(new Set(meanings)).slice(0, 3).join(' / ')
  );
}
