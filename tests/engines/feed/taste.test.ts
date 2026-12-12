import { describe, expect, it } from 'vitest';
import {
  BASE_SHARE,
  FEED_SLOTS,
  feedTaste,
  MIN_VISITS,
  TASTE_DAYS,
  weightedOrder,
} from '../../../src/engines/feed/taste';
import { feedItems, PAGE_SIZE, type FeedSource } from '../../../src/features/feed/feedItems';
import { activity } from '../../data/rows';

const NOW = Date.UTC(2026, 11, 12, 12);
const DAY = 86_400_000;

const SOURCE: FeedSource = {
  clips: ['cafe', 'office', 'market'],
  words: ['w1', 'w2', 'w3', 'w4', 'w5'],
  stories: ['s1', 's2'],
  lookalikes: [{ answer: '己', options: ['己', '已', '巳'] }],
  due: 0,
  inbox: 0,
  seed: '2026-12-12',
};

/** Someone who finishes clips and Talk, and opens lessons but leaves them. */
function clipLover(): ReturnType<typeof activity>[] {
  return [
    ...Array.from({ length: 6 }, (_, i) =>
      activity(NOW - (i + 1) * DAY, { kind: 'clip', ref: `c${String(i)}`, seconds: 240 }),
    ),
    activity(NOW - 2 * DAY, { kind: 'scenario', ref: 'cafe', seconds: 300 }),
    ...Array.from({ length: 4 }, (_, i) =>
      activity(NOW - (i + 1) * DAY, {
        kind: 'lesson',
        ref: `l${String(i)}`,
        seconds: 60,
        finished: false,
      }),
    ),
  ];
}

describe('feed taste', () => {
  it('keeps the usual mix until there is a little history, and forgets old visits', () => {
    const few = Array.from({ length: MIN_VISITS - 1 }, (_, i) =>
      activity(NOW - DAY, { kind: 'clip', ref: String(i) }),
    );
    expect(feedTaste(few, NOW)).toBeNull();
    const old = clipLover().map((row) => ({ ...row, startedAt: row.startedAt - TASTE_DAYS * DAY }));
    expect(feedTaste(old, NOW)).toBeNull();
  });

  it('leans towards what is finished, within limits, with shares that add up', () => {
    const taste = feedTaste(clipLover(), NOW);
    expect(taste).not.toBeNull();
    if (!taste) {
      return;
    }
    expect(taste.clip.opened).toBe(7);
    expect(taste.clip.finished).toBe(7);
    expect(taste.word.opened).toBe(4);
    expect(taste.word.finished).toBe(0);
    expect(taste.clip.lean).toBeGreaterThan(1.2);
    expect(taste.clip.lean).toBeLessThanOrEqual(2);
    expect(taste.word.lean).toBeLessThan(1);
    expect(taste.word.lean).toBeGreaterThanOrEqual(0.5);
    expect(taste.clip.share).toBeGreaterThan(BASE_SHARE.clip);
    const total = FEED_SLOTS.reduce((sum, slot) => sum + taste[slot].share, 0);
    expect(total).toBeCloseTo(1, 10);
  });

  it('spreads a weighted order evenly and keeps to the shares', () => {
    const { order } = weightedOrder(
      [
        ['word', 0.5],
        ['clip', 0.25],
        ['story', 0.25],
      ],
      8,
    );
    expect(order.filter((slot) => slot === 'word')).toHaveLength(4);
    expect(order.filter((slot) => slot === 'clip')).toHaveLength(2);
    for (let i = 1; i < order.length; i++) {
      if (order[i] !== 'word') {
        expect(order[i - 1]).not.toBe(order[i]);
      }
    }
  });
});

describe('the personalised feed', () => {
  it('shows more of what is finished, still explores, and says why', () => {
    const taste = feedTaste(clipLover(), NOW);
    const usual = feedItems(SOURCE, 4);
    const leaning = feedItems({ ...SOURCE, taste }, 4);
    const count = (items: typeof usual, kind: string): number =>
      items.filter((item) => item.kind === kind).length;
    expect(count(leaning, 'clip')).toBeGreaterThan(count(usual, 'clip'));
    expect(leaning).toHaveLength(4 * PAGE_SIZE);
    expect(new Set(leaning.map((item) => item.kind))).toEqual(
      new Set(['clip', 'word', 'lookalike', 'story']),
    );

    const whys = leaning.flatMap((item) => ('why' in item ? [item.why] : []));
    // At least 15 % of every page goes to what is done least.
    expect(whys.filter((why) => why === 'explore').length).toBeGreaterThanOrEqual(
      Math.ceil(0.15 * leaning.length),
    );
    expect(
      leaning.some((item) => item.kind === 'clip' && 'why' in item && item.why === 'liked'),
    ).toBe(true);
    expect(usual.every((item) => !('why' in item) || item.why === 'mix')).toBe(true);
    // Still the same all day.
    expect(feedItems({ ...SOURCE, taste }, 4)).toEqual(leaning);
  });

  it('always keeps the next lesson and due reviews at the top', () => {
    const taste = feedTaste(clipLover(), NOW);
    const items = feedItems({ ...SOURCE, taste, due: 3, next: 'hsk1-u1-l2' }, 1);
    expect(items[1]).toEqual({ kind: 'next', key: 'next', lesson: 'hsk1-u1-l2' });
    expect(items[3]).toEqual({ kind: 'review', key: 'review', count: 3 });
  });

  it('keeps the usual mix when only one kind has anything to show', () => {
    const taste = feedTaste(clipLover(), NOW);
    const items = feedItems({ ...SOURCE, clips: [], stories: [], lookalikes: [], taste }, 1);
    expect(items.every((item) => item.kind === 'word')).toBe(true);
  });
});
