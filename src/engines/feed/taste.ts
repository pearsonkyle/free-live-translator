import type { ActivityKind, ActivityRow } from '../../data/db';

/**
 * What the For-you feed leans towards, from what the learner opens and
 * finishes. Kept deliberately small and explainable: every number here can
 * be shown on a card's "Why this?" line, and a share of every page is kept
 * for things the learner does less, so the feed never narrows to one kind.
 */

export type FeedSlot = 'word' | 'clip' | 'lookalike' | 'story';

export const FEED_SLOTS: readonly FeedSlot[] = ['word', 'clip', 'lookalike', 'story'];

/** The mix before anything is known: the share of each kind in a page. */
export const BASE_SHARE: Readonly<Record<FeedSlot, number>> = {
  word: 0.5,
  clip: 0.2,
  lookalike: 0.2,
  story: 0.1,
};

/** The activities that say something about each kind of card. */
const KINDS: Readonly<Record<FeedSlot, readonly ActivityKind[]>> = {
  word: ['lesson', 'review', 'write'],
  clip: ['clip', 'scenario'],
  lookalike: ['drill'],
  story: ['story', 'reader'],
};

/** Only the last weeks count, so a change of taste shows. */
export const TASTE_DAYS = 30;
/** Fewer visits than this and the feed keeps its usual mix. */
export const MIN_VISITS = 3;
/** Each five minutes spent counts like one thing finished. */
const MINUTES_PER_POINT = 5;
/** A kind can be shown at most twice, and at least half, as often as usual. */
const MAX_LEAN = 2;
const MIN_LEAN = 0.5;
/** A lean this strong is worth saying on the card. */
export const LIKED_LEAN = 1.2;

export interface SlotTaste {
  opened: number;
  finished: number;
  minutes: number;
  /** How much more (over 1) or less (under 1) than usual this kind is shown. */
  lean: number;
  /** Its share of the pages' chosen slots; the shares add up to 1. */
  share: number;
}

export type Taste = Record<FeedSlot, SlotTaste>;

type Visit = Pick<ActivityRow, 'kind' | 'startedAt' | 'seconds' | 'finished'>;

function slotOf(kind: ActivityKind): FeedSlot | null {
  for (const slot of FEED_SLOTS) {
    if (KINDS[slot].includes(kind)) {
      return slot;
    }
  }
  return null;
}

/**
 * The lean towards each kind: what was finished (and time spent) compared
 * with what the usual mix would predict, with one added above and below
 * (Laplace's rule) so a single visit moves little.
 */
export function feedTaste(visits: readonly Visit[], now: number): Taste | null {
  const since = now - TASTE_DAYS * 86_400_000;
  const recent = visits.filter((visit) => visit.startedAt >= since);
  if (recent.length < MIN_VISITS) {
    return null;
  }
  const tally = Object.fromEntries(
    FEED_SLOTS.map((slot) => [slot, { opened: 0, finished: 0, minutes: 0 }]),
  ) as Record<FeedSlot, { opened: number; finished: number; minutes: number }>;
  for (const visit of recent) {
    const slot = slotOf(visit.kind);
    if (slot) {
      tally[slot].opened += 1;
      tally[slot].finished += visit.finished ? 1 : 0;
      tally[slot].minutes += visit.seconds / 60;
    }
  }
  const points = (slot: FeedSlot): number =>
    tally[slot].finished + tally[slot].minutes / MINUTES_PER_POINT;
  const total = FEED_SLOTS.reduce((sum, slot) => sum + points(slot), 0);
  const leans = FEED_SLOTS.map((slot) => {
    const expected = total * BASE_SHARE[slot];
    const lean = (points(slot) + 1) / (expected + 1);
    return Math.min(MAX_LEAN, Math.max(MIN_LEAN, lean));
  });
  const weights = FEED_SLOTS.map((slot, i) => BASE_SHARE[slot] * (leans[i] ?? 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    FEED_SLOTS.map((slot, i) => [
      slot,
      {
        ...tally[slot],
        minutes: Math.round(tally[slot].minutes),
        lean: leans[i] ?? 1,
        share: (weights[i] ?? 0) / sum,
      },
    ]),
  ) as Taste;
}

/**
 * Smooth weighted round robin: each step, every kind gains its share and
 * the one furthest ahead is chosen and set back by the total. The result
 * keeps to the shares closely and spreads each kind out evenly.
 */
export function weightedOrder(
  shares: readonly (readonly [FeedSlot, number])[],
  count: number,
  start: ReadonlyMap<FeedSlot, number> = new Map(),
): { order: FeedSlot[]; state: Map<FeedSlot, number> } {
  const state = new Map(start);
  const total = shares.reduce((sum, [, share]) => sum + share, 0);
  const order: FeedSlot[] = [];
  if (total <= 0) {
    return { order, state };
  }
  for (let i = 0; i < count; i += 1) {
    let best: FeedSlot | null = null;
    let bestValue = -Infinity;
    for (const [slot, share] of shares) {
      const value = (state.get(slot) ?? 0) + share;
      state.set(slot, value);
      if (value > bestValue) {
        best = slot;
        bestValue = value;
      }
    }
    if (best === null) {
      break;
    }
    state.set(best, bestValue - total);
    order.push(best);
  }
  return { order, state };
}
