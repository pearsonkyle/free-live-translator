import { shuffled } from '../../engines/lesson/random';

/**
 * The For-you feed: an endless mix of short things to look at, worked out
 * from what the learner has (scenes, course words with pictures, look-alike
 * quizzes, stories) and nudges to review and to the saved words. The order
 * is fixed for a day, so the feed is the same when the page is opened again.
 */

export type FeedItem =
  | { kind: 'clip'; key: string; id: string }
  | { kind: 'word'; key: string; id: string }
  | { kind: 'lookalike'; key: string; answer: string; options: readonly string[] }
  | { kind: 'story'; key: string; id: string }
  | { kind: 'review'; key: string; count: number }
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
  seed: string;
}

type Slot = 'clip' | 'word' | 'lookalike' | 'story';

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

/** Pages 0 to `pages - 1` of the feed. */
export function feedItems(source: FeedSource, pages: number): FeedItem[] {
  const out: FeedItem[] = [];
  const counts = new Map<Slot, number>();
  for (let page = 0; page < pages; page++) {
    for (const [i, slot] of PAGE.entries()) {
      const key = `${String(page)}:${String(i)}`;
      const n = counts.get(slot) ?? 0;
      counts.set(slot, n + 1);
      // A slot with nothing to show falls back to a word, then to nothing.
      const item = pick(source, slot, n, key) ?? pick(source, 'word', n + 1000, key);
      if (item) {
        out.push(item);
      }
      if (page === 0 && i === 1 && source.due > 0) {
        out.push({ kind: 'review', key: 'review', count: source.due });
      }
      if (page === 0 && i === 5 && source.inbox > 0) {
        out.push({ kind: 'inbox', key: 'inbox', count: source.inbox });
      }
    }
  }
  return out;
}
