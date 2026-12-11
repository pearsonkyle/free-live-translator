import { afterEach, describe, expect, it } from 'vitest';
import { LearnDatabase } from '../../src/data/db';
import { addToReview, answerCard, newToday, suspendWord, undoAnswer } from '../../src/data/review';
import { recordDay, secondsSpent } from '../../src/data/stats';
import { dayKey } from '../../src/engines/progress/days';
import { cardId, newCardRow } from '../../src/engines/srs/srs';
import { word } from './rows';

const NOW = Date.UTC(2026, 11, 11, 10, 0, 0);
let count = 0;
const opened: LearnDatabase[] = [];

function freshDatabase(): LearnDatabase {
  count += 1;
  const database = new LearnDatabase(`review-test-${String(count)}`);
  opened.push(database);
  return database;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.delete()));
});

const spec = { word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] } as const;

describe('answerCard', () => {
  it('creates the card for a new word and records the day', async () => {
    const database = freshDatabase();
    const undo = await answerCard(database, {
      item: { kind: 'new', spec },
      rating: 3,
      now: NOW,
      source: 'review',
      seconds: 12,
      goal: 20,
      timeZone: 'UTC',
    });
    const card = await database.cards.get(cardId('工作', 'recognise', 'zh-Hans'));
    expect(card?.reps).toBe(1);
    expect(await database.logs.count()).toBe(1);
    expect(await database.stats.get('2026-12-11')).toMatchObject({
      xp: 1,
      reviews: 1,
      seconds: 12,
      goal: 20,
    });
    expect(undo.before).toBeNull();
    expect(await newToday(database, NOW + 1000, 'UTC')).toBe(1);
  });

  it('takes an answer back exactly', async () => {
    const database = freshDatabase();
    const start = newCardRow(spec, NOW - 5000);
    await database.cards.put(start);
    await recordDay(
      database,
      { xp: 4, reviews: 4, seconds: 40 },
      { goal: 10, now: NOW, day: '2026-12-11' },
    );
    const undo = await answerCard(database, {
      item: { kind: 'card', card: start },
      rating: 1,
      now: NOW,
      source: 'review',
      seconds: 8,
      goal: 10,
      timeZone: 'UTC',
    });
    expect((await database.cards.get(start.id))?.reps).toBe(1);
    await undoAnswer(database, undo, 10, NOW + 2000);
    const back = await database.cards.get(start.id);
    expect(back).toEqual({ ...start, updatedAt: NOW + 2000 });
    expect(await database.logs.count()).toBe(0);
    expect(await database.stats.get('2026-12-11')).toMatchObject({
      xp: 4,
      reviews: 4,
      seconds: 40,
    });
  });

  it('removes a card created by the answer it undoes', async () => {
    const database = freshDatabase();
    const undo = await answerCard(database, {
      item: { kind: 'new', spec },
      rating: 4,
      now: NOW,
      source: 'review',
      seconds: 3,
      goal: 0,
    });
    await undoAnswer(database, undo, 0, NOW + 1);
    expect(await database.cards.count()).toBe(0);
  });
});

describe('addToReview', () => {
  it('adds cards, moves saved words to review and brings suspended cards back', async () => {
    const database = freshDatabase();
    await database.words.put(word('老板', 1));
    const added = await addToReview(
      database,
      [
        { word: '老板', lang: 'zh-Hans', decks: ['saved'] },
        { word: '茶', lang: 'zh-HK', decks: ['import'], faces: ['recognise', 'listen'] },
      ],
      NOW,
    );
    expect(added).toBe(3);
    expect((await database.words.get('老板'))?.status).toBe('review');
    expect(await database.cards.get('茶|listen|zh-HK')).toMatchObject({
      state: 0,
      decks: ['import'],
    });

    await suspendWord(database, '茶', 'zh-HK', NOW + 1);
    expect((await database.cards.get('茶|recognise|zh-HK'))?.suspended).toBe(true);
    const again = await addToReview(
      database,
      [{ word: '茶', lang: 'zh-HK', decks: ['saved'] }],
      NOW + 2,
    );
    expect(again).toBe(1);
    expect(await database.cards.get('茶|recognise|zh-HK')).toMatchObject({
      suspended: false,
      decks: ['import', 'saved'],
    });
    // The listening card stays paused until asked for.
    expect((await database.cards.get('茶|listen|zh-HK'))?.suspended).toBe(true);
  });
});

describe('days', () => {
  it('adds to the local day and never goes below zero', async () => {
    const database = freshDatabase();
    await recordDay(database, { xp: 5, lessons: 1 }, { goal: 10, now: NOW, timeZone: 'UTC' });
    await recordDay(database, { xp: -9 }, { goal: 10, now: NOW + 1, timeZone: 'UTC' });
    expect(await database.stats.get(dayKey(NOW, 'UTC'))).toMatchObject({ xp: 0, lessons: 1 });
  });

  it('caps the time one answer counts for', () => {
    expect(secondsSpent(NOW, NOW + 12_400)).toBe(12);
    expect(secondsSpent(NOW, NOW + 3_600_000)).toBe(60);
    expect(secondsSpent(NOW, NOW - 5)).toBe(0);
  });
});
