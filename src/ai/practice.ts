import type { Dictionary } from '../engines/dictionary/dictionary';
import { segment } from '../engines/dictionary/segment';
import type { WordEntry } from '../engines/dictionary/types';
import { markedSyllables, markedWord, parseSyllable } from '../engines/romanise/pinyin';

/**
 * Exercises the helper makes for the chat. The model only chooses the words
 * (or one sentence); every reading, meaning, tone and wrong option comes from
 * the app's dictionary, so a small model cannot teach anything false here.
 */

export const PRACTICE_KINDS = ['quiz', 'tones', 'match', 'order'] as const;
export type PracticeKind = (typeof PRACTICE_KINDS)[number];

export interface PracticeWord {
  word: string;
  pinyin: string;
  meaning: string;
  /** One marked syllable per character. */
  syllables: string[];
  /** 1–4, or 5 for the neutral tone, per syllable. */
  tones: number[];
}

export type PracticeSet =
  | { kind: 'quiz'; title: string; items: { word: PracticeWord; choices: string[] }[] }
  | { kind: 'tones'; title: string; items: PracticeWord[] }
  | { kind: 'match'; title: string; items: PracticeWord[] }
  | {
      kind: 'order';
      title: string;
      sentence: string;
      /** The sentence's words, in order. */
      tokens: string[];
      /** The same words, shuffled, as the learner first sees them. */
      shuffled: string[];
      words: PracticeWord[];
      /** The model's translation, labelled as such; null when it gave none. */
      translation: string | null;
    };

const MAX_MEANING = 60;

function shortMeaning(entry: WordEntry): string {
  const first = (entry.definitions[0] ?? '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  return first.length > MAX_MEANING ? `${first.slice(0, MAX_MEANING - 1)}…` : first;
}

export function practiceWord(word: string, entry: WordEntry): PracticeWord {
  const numbered = entry.pinyin.split(/\s+/).filter(Boolean);
  return {
    word,
    pinyin: markedWord(entry.pinyin),
    meaning: shortMeaning(entry),
    syllables: markedSyllables(entry.pinyin),
    tones: numbered.map((syllable) => parseSyllable(syllable).tone),
  };
}

/** A small seeded shuffle, so the same exercise always looks the same. */
function seeded(seedText: string): () => number {
  let seed = 2166136261;
  for (const char of seedText) {
    seed = Math.imul(seed ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0;
  }
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export function shuffle<T>(items: readonly T[], seedText: string): T[] {
  const random = seeded(seedText);
  const out = [...items];
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [out[index], out[other]] = [out[other] as T, out[index] as T];
  }
  return out;
}

export interface PracticeRequest {
  kind: PracticeKind;
  words?: readonly string[] | undefined;
  sentence?: string | undefined;
  translation?: string | undefined;
  title?: string | undefined;
}

export type PracticeBuild =
  { ok: true; practice: PracticeSet; leftOut: string[] } | { ok: false; problem: string };

const TITLES: Record<PracticeKind, string> = {
  quiz: 'What does it mean?',
  tones: 'Which tones?',
  match: 'Match the words',
  order: 'Put the words in order',
};

/**
 * Builds an exercise. `fallbackWords` (the learner's weakest words, then
 * HSK 1) fill in when the model names none; `pool` gives wrong options.
 */
export function buildPractice(
  request: PracticeRequest,
  dictionary: Dictionary,
  fallbackWords: readonly string[],
  pool: readonly string[],
): PracticeBuild {
  const title = request.title?.trim().slice(0, 60) || TITLES[request.kind];
  if (request.kind === 'order') {
    const sentence = (request.sentence ?? '').trim();
    const tokens = segment(sentence, dictionary).filter((token) => token.han);
    if (tokens.length < 2 || tokens.length > 12) {
      return { ok: false, problem: 'order needs one Chinese sentence of 2 to 12 words.' };
    }
    const unknown = tokens.filter((token) => !token.entry).map((token) => token.text);
    if (unknown.length > 0) {
      return { ok: false, problem: `These are not words: ${unknown.join(', ')}.` };
    }
    const texts = tokens.map((token) => token.text);
    let shuffled = shuffle(texts, sentence);
    if (shuffled.join('') === texts.join('')) {
      shuffled = [...texts.slice(1), texts[0] as string];
    }
    return {
      ok: true,
      leftOut: [],
      practice: {
        kind: 'order',
        title,
        sentence,
        tokens: texts,
        shuffled,
        words: tokens.map((token) => practiceWord(token.text, token.entry as WordEntry)),
        translation: request.translation?.trim().slice(0, 160) || null,
      },
    };
  }
  const leftOut: string[] = [];
  const chosen: PracticeWord[] = [];
  const seen = new Set<string>();
  const asked = (request.words ?? []).length > 0 ? (request.words ?? []) : fallbackWords;
  for (const raw of asked) {
    const word = raw.trim();
    const entry = dictionary.first(word);
    if (!entry) {
      leftOut.push(word);
      continue;
    }
    if (!seen.has(word) && chosen.length < 8) {
      seen.add(word);
      chosen.push(practiceWord(word, entry));
    }
  }
  if (chosen.length === 0) {
    return { ok: false, problem: 'None of those are dictionary words.' };
  }
  if (request.kind === 'match' && chosen.length < 2) {
    // A game of one pair is no game (small models sometimes repeat one word):
    // fill it up to four with the learner's own words.
    for (const word of fallbackWords) {
      const entry = dictionary.first(word);
      if (chosen.length >= 4) {
        break;
      }
      if (entry && !seen.has(word)) {
        seen.add(word);
        chosen.push(practiceWord(word, entry));
      }
    }
  }
  if (request.kind === 'match' && chosen.length < 2) {
    return { ok: false, problem: 'match needs at least 2 words.' };
  }
  if (request.kind === 'tones') {
    return { ok: true, leftOut, practice: { kind: 'tones', title, items: chosen } };
  }
  if (request.kind === 'match') {
    return { ok: true, leftOut, practice: { kind: 'match', title, items: chosen } };
  }
  const meanings = new Set(chosen.map((item) => item.meaning));
  const extra: string[] = [];
  for (const word of pool) {
    const entry = dictionary.first(word);
    const meaning = entry ? shortMeaning(entry) : '';
    if (meaning && !meanings.has(meaning) && !seen.has(word)) {
      meanings.add(meaning);
      extra.push(meaning);
    }
    if (extra.length >= 12) {
      break;
    }
  }
  const items = chosen.map((item) => {
    const others = shuffle(
      [
        ...chosen.filter((other) => other.word !== item.word).map((other) => other.meaning),
        ...extra,
      ],
      item.word,
    )
      .filter((meaning) => meaning !== item.meaning)
      .slice(0, 3);
    return { word: item, choices: shuffle([item.meaning, ...others], `${item.word}:choices`) };
  });
  return { ok: true, leftOut, practice: { kind: 'quiz', title, items } };
}

/** The words of an exercise, to add to review the ones the learner missed. */
export function practiceWords(practice: PracticeSet): PracticeWord[] {
  switch (practice.kind) {
    case 'quiz':
      return practice.items.map((item) => item.word);
    case 'order':
      return practice.words;
    default:
      return practice.items;
  }
}
