import type { CardRow } from '../../data/db';
import { LEARNING, NEW, RELEARNING, REVIEW, type CardSpec } from './srs';

/**
 * What to review next. Review comes before new words: cards in their learning
 * steps first, then cards due today, then new words up to the day's limit.
 * When nothing else is left, learning cards due within the next few minutes
 * are shown early rather than making the learner wait.
 */

/** How far ahead learning steps may be shown when nothing else is due. */
export const LEARN_AHEAD_MS = 20 * 60_000;

export type QueueItem = { kind: 'card'; card: CardRow } | { kind: 'new'; spec: CardSpec };

export interface QueueInput {
  /** Every card; suspended ones are skipped. */
  cards: readonly CardRow[];
  /** New words not yet carded, best first (from the learner's decks). */
  fresh: readonly CardSpec[];
  /** How many more new words may start today. */
  newLeft: number;
  now: number;
  /** Card ids or `${word}|${face}|${lang}` keys to leave out (e.g. answered this minute). */
  skip?: ReadonlySet<string>;
}

export interface QueueCounts {
  /** Cards in their learning steps and due now. */
  learning: number;
  /** Review cards due now. */
  due: number;
  /** New words that would be shown now (within the day's limit). */
  fresh: number;
  /** New words waiting beyond the limit. */
  waiting: number;
}

function byDue(a: CardRow, b: CardRow): number {
  return a.due - b.due || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function specKey(spec: CardSpec): string {
  return `${spec.word}|${spec.face}|${spec.lang}`;
}

interface Sorted {
  learning: CardRow[];
  due: CardRow[];
  newCards: CardRow[];
  ahead: CardRow[];
  fresh: CardSpec[];
}

function sort(input: QueueInput): Sorted {
  const skip = input.skip ?? new Set<string>();
  const learning: CardRow[] = [];
  const due: CardRow[] = [];
  const newCards: CardRow[] = [];
  const ahead: CardRow[] = [];
  const carded = new Set<string>();
  for (const card of input.cards) {
    carded.add(card.id);
    if (card.suspended || skip.has(card.id)) {
      continue;
    }
    if (card.state === NEW) {
      newCards.push(card);
    } else if (card.state === LEARNING || card.state === RELEARNING) {
      if (card.due <= input.now) {
        learning.push(card);
      } else if (card.due <= input.now + LEARN_AHEAD_MS) {
        ahead.push(card);
      }
    } else if (card.state === REVIEW && card.due <= input.now) {
      due.push(card);
    }
  }
  learning.sort(byDue);
  due.sort(byDue);
  ahead.sort(byDue);
  newCards.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  const fresh = input.fresh.filter((spec) => {
    const key = specKey(spec);
    return !carded.has(key) && !skip.has(key);
  });
  return { learning, due, newCards, ahead, fresh };
}

/** The next thing to show, or null when the session is over. */
export function nextItem(input: QueueInput): QueueItem | null {
  const sorted = sort(input);
  const first = sorted.learning[0] ?? sorted.due[0];
  if (first) {
    return { kind: 'card', card: first };
  }
  if (input.newLeft > 0) {
    const newCard = sorted.newCards[0];
    if (newCard) {
      return { kind: 'card', card: newCard };
    }
    const spec = sorted.fresh[0];
    if (spec) {
      return { kind: 'new', spec };
    }
  }
  const ahead = sorted.ahead[0];
  return ahead ? { kind: 'card', card: ahead } : null;
}

export function queueCounts(input: QueueInput): QueueCounts {
  const sorted = sort(input);
  const allNew = sorted.newCards.length + sorted.fresh.length;
  const fresh = Math.min(Math.max(0, input.newLeft), allNew);
  return {
    learning: sorted.learning.length,
    due: sorted.due.length,
    fresh,
    waiting: allNew - fresh,
  };
}

/** When the next card falls due after now, or null if none is scheduled. */
export function nextDue(cards: readonly CardRow[], now: number): number | null {
  let next: number | null = null;
  for (const card of cards) {
    if (!card.suspended && card.state !== NEW && card.due > now) {
      next = next === null ? card.due : Math.min(next, card.due);
    }
  }
  return next;
}
