import { z } from 'zod';
import type { Settings } from '../../app/settings';
import type { CardFace, CardRow } from '../../data/db';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import type { WordEntry } from '../../engines/dictionary/types';
import { cardId, REVIEW, type CardLang, type CardSpec } from '../../engines/srs/cards';
import survivalJson from '../../../content/decks/cantonese-survival.json';

/**
 * Ready-made decks. New words come from the decks the learner turns on, most
 * useful first; cards are made only when a word is first answered, so a
 * deck of 500 words costs nothing until it is studied.
 */

export const DECK_IDS = ['hsk1', 'hsk2', 'hsk3', 'cantonese'] as const;
export type DeckId = (typeof DECK_IDS)[number];

export const DECK_LANG: Record<DeckId, CardLang> = {
  hsk1: 'zh-Hans',
  hsk2: 'zh-Hans',
  hsk3: 'zh-Hans',
  cantonese: 'zh-HK',
};

/** Decks that hold words added by hand rather than from a list. */
export const OWN_DECKS = ['lessons', 'saved', 'import', 'placement'] as const;

/** Where the learner's choice of decks is kept (in the meta table, so it moves with backups). */
export const DECKS_KEY = 'review.decks';

const survivalSchema = z.object({
  id: z.literal('cantonese'),
  lang: z.literal('zh-HK'),
  words: z.array(
    z.object({
      word: z.string().min(1),
      simplified: z.string().min(1).optional(),
      jyutping: z.string().min(1),
      gloss: z.string().min(1),
      group: z.string(),
    }),
  ),
});

export interface SurvivalWord {
  /** Simplified form: the key for cards and saved words, as everywhere else. */
  key: string;
  /** Hong Kong form. */
  traditional: string;
  jyutping: string;
  gloss: string;
  group: string;
}

export const SURVIVAL: readonly SurvivalWord[] = survivalSchema
  .parse(survivalJson)
  .words.map((word) => ({
    key: word.simplified ?? word.word,
    traditional: word.word,
    jyutping: word.jyutping,
    gloss: word.gloss,
    group: word.group,
  }));

const SURVIVAL_BY_KEY = new Map(SURVIVAL.map((word) => [word.key, word]));

/** A Cantonese Survival word as a dictionary entry, for the shared reading helpers. */
export function survivalEntry(key: string): WordEntry | null {
  const word = SURVIVAL_BY_KEY.get(key);
  if (!word) {
    return null;
  }
  return {
    simplified: word.key,
    traditional: word.traditional,
    pinyin: '',
    jyutping: word.jyutping,
    frequency: 0,
    hsk: 0,
    definitions: word.gloss.split('; '),
  };
}

export function defaultDecks(track: Settings['track']): DeckId[] {
  if (track === 'cantonese') {
    return ['cantonese'];
  }
  return track === 'both' ? ['hsk1', 'cantonese'] : ['hsk1'];
}

export function parseDecks(value: unknown, track: Settings['track']): DeckId[] {
  if (!Array.isArray(value)) {
    return defaultDecks(track);
  }
  return DECK_IDS.filter((id) => value.includes(id));
}

const hskCache = new WeakMap<Dictionary, Map<number, string[]>>();

/** HSK words of one level, most frequent first, each once. */
export function hskWords(dictionary: Dictionary, level: number): string[] {
  let levels = hskCache.get(dictionary);
  if (!levels) {
    levels = new Map();
    hskCache.set(dictionary, levels);
  }
  const cached = levels.get(level);
  if (cached) {
    return cached;
  }
  const best = new Map<string, number>();
  for (const entry of dictionary.entries()) {
    if (entry.hsk === level) {
      best.set(entry.simplified, Math.max(best.get(entry.simplified) ?? 0, entry.frequency));
    }
  }
  const words = [...best.entries()]
    .sort(([a, fa], [b, fb]) => fb - fa || (a < b ? -1 : a > b ? 1 : 0))
    .map(([word]) => word);
  levels.set(level, words);
  return words;
}

/** The words of a deck, in the order they are taught. */
export function deckWords(id: DeckId, dictionary: Dictionary | null): string[] {
  if (id === 'cantonese') {
    return SURVIVAL.map((word) => word.key);
  }
  return dictionary ? hskWords(dictionary, Number(id.slice(3))) : [];
}

export interface FreshInput {
  decks: readonly DeckId[];
  dictionary: Dictionary | null;
  cards: readonly CardRow[];
  /** Skills beyond reading that the learner wants cards for. */
  faces: readonly CardFace[];
}

/**
 * New cards to offer, best first: extra skills for words already known, then
 * new words, taking turns between decks so each moves along.
 */
export function freshSpecs({ decks, dictionary, cards, faces }: FreshInput): CardSpec[] {
  const carded = new Set(cards.map((card) => card.id));
  const out: CardSpec[] = [];
  const extra = faces.filter((face) => face !== 'recognise');
  for (const card of cards) {
    if (card.face !== 'recognise' || card.state !== REVIEW || card.suspended) {
      continue;
    }
    for (const face of extra) {
      if (!carded.has(cardId(card.word, face, card.lang))) {
        out.push({ word: card.word, face, lang: card.lang, decks: card.decks });
      }
    }
  }
  const queues = decks.map((id) =>
    deckWords(id, dictionary)
      .filter((word) => !carded.has(cardId(word, 'recognise', DECK_LANG[id])))
      .map((word): CardSpec => ({ word, face: 'recognise', lang: DECK_LANG[id], decks: [id] })),
  );
  const seen = new Set<string>();
  for (let i = 0; queues.some((queue) => i < queue.length); i += 1) {
    for (const queue of queues) {
      const spec = queue[i];
      const key = spec ? cardId(spec.word, spec.face, spec.lang) : '';
      if (spec && !seen.has(key)) {
        seen.add(key);
        out.push(spec);
      }
    }
  }
  return out;
}

export interface DeckHealth {
  id: string;
  total: number;
  notStarted: number;
  learning: number;
  young: number;
  mature: number;
  relearning: number;
}

function stageCounts(cards: readonly CardRow[]): Omit<DeckHealth, 'id' | 'total' | 'notStarted'> {
  const counts = { learning: 0, young: 0, mature: 0, relearning: 0 };
  for (const card of cards) {
    if (card.suspended || card.state === 0) {
      continue;
    }
    if (card.state === 1) counts.learning += 1;
    else if (card.state === 3) counts.relearning += 1;
    else if (card.scheduledDays >= 21) counts.mature += 1;
    else counts.young += 1;
  }
  return counts;
}

/**
 * How far along a deck is, counting each word by its reading card: not
 * started, learning, young, mature or being relearned. A list deck counts
 * every word in its list; a deck of the learner's own words counts its cards.
 */
export function deckHealth(
  id: string,
  cards: readonly CardRow[],
  words: readonly string[] | null,
  lang: CardLang | null,
): DeckHealth {
  const reading = cards.filter(
    (card) =>
      card.face === 'recognise' && (lang === null || card.lang === lang) && card.decks.includes(id),
  );
  if (words === null) {
    const active = reading.filter((card) => !card.suspended);
    const counts = stageCounts(active);
    const started = counts.learning + counts.young + counts.mature + counts.relearning;
    return { id, total: active.length, notStarted: active.length - started, ...counts };
  }
  const inList = new Set(words);
  const byWord = cards.filter(
    (card) =>
      card.face === 'recognise' && (lang === null || card.lang === lang) && inList.has(card.word),
  );
  const counts = stageCounts(byWord);
  const started = counts.learning + counts.young + counts.mature + counts.relearning;
  return { id, total: words.length, notStarted: words.length - started, ...counts };
}
