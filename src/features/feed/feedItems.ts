import { FEED_SLOTS, weightedOrder, type FeedSlot, type Taste } from '../../engines/feed/taste';
import { shuffled } from '../../engines/lesson/random';

/**
 * The For-you feed: an endless mix of short things to look at, worked out
 * from what the learner has (scenes, course words with pictures, look-alike
 * quizzes, stories) and nudges to review, the next lesson and the saved
 * words. The order is fixed for a day, so the feed is the same when the
 * page is opened again. Once the learner has some history, the mix leans
 * towards what they finish (engines/feed/taste.ts), and two places in every
 * page go to what they do least.
 */

export type FeedItem =
  | { kind: 'clip'; key: string; id: string }
  | { kind: 'word'; key: string; id: string }
  | { kind: 'lookalike'; key: string; answer: string; options: readonly string[] }
  | { kind: 'story'; key: string; id: string }
  | { kind: 'review'; key: string; count: number }
  | { kind: 'next'; key: string; lesson: string }
  | { kind: 'inbox'; key: string; count: number };

export interface LookAlikeQuiz {
  answer: string;
  options: readonly string[];
}

export interface FeedSource {
  clips: readonly string[];
  words: readonly string[];
  stories: readonly string[];
  lookalikes: readonly LookAlikeQuiz[];
  /** Review cards due now. */
  due: number;
  /** Saved words waiting in My words. */
  inbox: number;
  /** The next lesson in the course, if there is one. */
  next?: string | null;
  /** What the learner leans towards, or null for the usual mix. */
  taste?: Taste | null;
  seed: string;
}

type Slot = FeedSlot;

/** One page of the feed: words most often, a scene every few, quizzes between. */
const PAGE: readonly Slot[] = [
  'word',
  'clip',
  'word',
  'lookalike',
  'word',
  'story',
  'word',
  'clip',
  'lookalike',
  'word',
];

export const PAGE_SIZE = PAGE.length;

/** The places in a page kept for what the learner does least: 2 of 10. */
const EXPLORE_AT: ReadonlySet<number> = new Set([4, 9]);

/** The n-th of a list, going round again in a new order each time through. */
function nth<T>(list: readonly T[], n: number, seed: string): T | undefined {
  if (list.length === 0) {
    return undefined;
  }
  const round = Math.floor(n / list.length);
  return shuffled(list, `${seed}:${String(round)}`)[n % list.length];
}

function pick(source: FeedSource, slot: Slot, n: number, key: string): FeedItem | null {
  const seed = `${source.seed}:${slot}`;
  switch (slot) {
    case 'clip': {
      const id = nth(source.clips, n, seed);
      return id === undefined ? null : { kind: 'clip', key, id };
    }
    case 'word': {
      const id = nth(source.words, n, seed);
      return id === undefined ? null : { kind: 'word', key, id };
    }
    case 'story': {
      const id = nth(source.stories, n, seed);
      return id === undefined ? null : { kind: 'story', key, id };
    }
    case 'lookalike': {
      const quiz = nth(source.lookalikes, n, seed);
      return quiz === undefined
        ? null
        : { kind: 'lookalike', key, answer: quiz.answer, options: quiz.options };
    }
  }
}

function hasContent(source: FeedSource, slot: Slot): boolean {
  const lists = {
    clip: source.clips,
    word: source.words,
    story: source.stories,
    lookalike: source.lookalikes,
  };
  return lists[slot].length > 0;
}

/** The kind of every place in the first `pages` pages. */
function plan(source: FeedSource, pages: number): Slot[] {
  const taste = source.taste;
  const usual = (): Slot[] => Array.from({ length: pages }, () => PAGE).flat();
  if (!taste) {
    return usual();
  }
  const available = FEED_SLOTS.filter((slot) => hasContent(source, slot));
  if (available.length < 2) {
    return usual();
  }
  // What is done least goes first for exploring; ties keep the usual order.
  const least = [...available].sort((a, b) => taste[a].share - taste[b].share);
  const shares = available.map((slot) => [slot, taste[slot].share] as const);
  const chosen = PAGE_SIZE - EXPLORE_AT.size;
  let state = new Map<Slot, number>();
  let explored = 0;
  const out: Slot[] = [];
  for (let page = 0; page < pages; page++) {
    const next = weightedOrder(shares, chosen, state);
    state = next.state;
    let k = 0;
    for (let i = 0; i < PAGE_SIZE; i++) {
      if (EXPLORE_AT.has(i)) {
        out.push(least[explored % Math.min(2, least.length)] ?? 'word');
        explored += 1;
      } else {
        out.push(next.order[k] ?? 'word');
        k += 1;
      }
    }
  }
  return out;
}

/** Pages 0 to `pages - 1` of the feed. */
export function feedItems(source: FeedSource, pages: number): FeedItem[] {
  const out: FeedItem[] = [];
  const counts = new Map<Slot, number>();
  for (const [index, slot] of plan(source, pages).entries()) {
    const page = Math.floor(index / PAGE_SIZE);
    const i = index % PAGE_SIZE;
    const key = `${String(page)}:${String(i)}`;
    const n = counts.get(slot) ?? 0;
    counts.set(slot, n + 1);
    // A slot with nothing to show falls back to a word, then to nothing.
    const item = pick(source, slot, n, key) ?? pick(source, 'word', n + 1000, key);
    if (item) {
      out.push(item);
    }
    if (page === 0 && i === 0 && source.next) {
      out.push({ kind: 'next', key: 'next', lesson: source.next });
    }
    if (page === 0 && i === 1 && source.due > 0) {
      out.push({ kind: 'review', key: 'review', count: source.due });
    }
    if (page === 0 && i === 5 && source.inbox > 0) {
      out.push({ kind: 'inbox', key: 'inbox', count: source.inbox });
    }
  }
  return out;
}
