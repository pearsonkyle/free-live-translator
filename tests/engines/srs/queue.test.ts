import { describe, expect, it } from 'vitest';
import type { CardRow } from '../../../src/data/db';
import { LEARN_AHEAD_MS, nextDue, nextItem, queueCounts } from '../../../src/engines/srs/queue';
import { newCardRow, type CardSpec } from '../../../src/engines/srs/srs';

const NOW = Date.UTC(2026, 11, 11, 10, 0, 0);

function card(word: string, patch: Partial<CardRow>): CardRow {
  return {
    ...newCardRow({ word, face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] }, NOW - 1000),
    ...patch,
  };
}

function spec(word: string): CardSpec {
  return { word, face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] };
}

const learning = card('学习', { state: 1, due: NOW - 5 });
const review = card('工作', { state: 2, due: NOW - 100 });
const reviewLater = card('老板', { state: 2, due: NOW + 3 * 86_400_000 });
const added = card('咖啡', { state: 0, createdAt: NOW - 50 });
const ahead = card('同事', { state: 3, due: NOW + 5 * 60_000 });

describe('nextItem', () => {
  it('shows learning steps, then due reviews, then new words', () => {
    const base = { fresh: [spec('电脑')], newLeft: 5, now: NOW };
    expect(nextItem({ ...base, cards: [review, learning, added] })).toEqual({
      kind: 'card',
      card: learning,
    });
    expect(nextItem({ ...base, cards: [review, added] })).toEqual({ kind: 'card', card: review });
    expect(nextItem({ ...base, cards: [added, reviewLater] })).toEqual({
      kind: 'card',
      card: added,
    });
    expect(nextItem({ ...base, cards: [reviewLater] })).toEqual({
      kind: 'new',
      spec: spec('电脑'),
    });
  });

  it('stops new words at the day’s limit', () => {
    expect(nextItem({ cards: [added], fresh: [spec('电脑')], newLeft: 0, now: NOW })).toBeNull();
  });

  it('shows a learning step early when nothing else is left', () => {
    expect(nextItem({ cards: [ahead], fresh: [], newLeft: 0, now: NOW })).toEqual({
      kind: 'card',
      card: ahead,
    });
    const far = { ...ahead, due: NOW + LEARN_AHEAD_MS + 1 };
    expect(nextItem({ cards: [far], fresh: [], newLeft: 0, now: NOW })).toBeNull();
  });

  it('skips suspended cards, skipped ones and words already carded', () => {
    const cards = [{ ...review, suspended: true }, learning];
    expect(
      nextItem({
        cards,
        fresh: [spec('学习')],
        newLeft: 5,
        now: NOW,
        skip: new Set([learning.id]),
      }),
    ).toBeNull();
  });
});

describe('queueCounts', () => {
  it('counts what is waiting', () => {
    const counts = queueCounts({
      cards: [learning, review, reviewLater, added],
      fresh: [spec('电脑'), spec('上班'), spec('学习')],
      newLeft: 2,
      now: NOW,
    });
    expect(counts).toEqual({ learning: 1, due: 1, fresh: 2, waiting: 1 });
  });
});

describe('nextDue', () => {
  it('finds the next scheduled card', () => {
    expect(nextDue([review, reviewLater, ahead, added], NOW)).toBe(ahead.due);
    expect(nextDue([added], NOW)).toBeNull();
  });
});
