import { afterEach, describe, expect, it } from 'vitest';
import { LearnDatabase } from '../../src/data/db';
import { activitySeconds, finishActivity, type FinishInput } from '../../src/data/lessons';
import { newToday } from '../../src/data/review';
import { cardId, NEW, REVIEW } from '../../src/engines/srs/srs';

const NOW = Date.UTC(2026, 11, 11, 10, 0, 0);
let count = 0;
const opened: LearnDatabase[] = [];

function freshDatabase(): LearnDatabase {
  count += 1;
  const database = new LearnDatabase(`lessons-test-${String(count)}`);
  opened.push(database);
  return database;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.delete()));
});

function input(patch: Partial<FinishInput> = {}): FinishInput {
  return {
    id: 'lesson:hsk1-u4-l1',
    kind: 'lesson',
    score: 80,
    xp: 24,
    seconds: 180,
    words: [
      { key: '工作', lang: 'zh-Hans', rating: 3 },
      { key: '饮茶', lang: 'zh-HK', rating: 1 },
    ],
    deck: 'lessons',
    source: 'lesson:hsk1-u4-l1',
    countsAsLesson: true,
    goal: 20,
    now: NOW,
    timeZone: 'UTC',
    ...patch,
  };
}

describe('finishActivity', () => {
  it('saves progress, starts review cards and records the day together', async () => {
    const database = freshDatabase();
    const done = await finishActivity(database, input());
    expect(done.cards).toBe(2);
    expect(done.progress).toMatchObject({ status: 'done', score: 80, best: 80, attempts: 1 });

    const work = await database.cards.get(cardId('工作', 'recognise', 'zh-Hans'));
    expect(work?.decks).toEqual(['lessons']);
    expect(work?.state).not.toBe(NEW);
    expect(await database.cards.get(cardId('饮茶', 'recognise', 'zh-HK'))).toBeDefined();
    const logs = await database.logs.toArray();
    expect(logs.map((log) => log.source)).toEqual(['lesson:hsk1-u4-l1', 'lesson:hsk1-u4-l1']);
    expect(new Set(logs.map((log) => log.id)).size).toBe(2);

    expect(await database.stats.get('2026-12-11')).toMatchObject({
      xp: 24,
      lessons: 1,
      seconds: 180,
      goal: 20,
    });
    // Lesson answers do not use up the day's new words for review.
    expect(await newToday(database, NOW, 'UTC')).toBe(0);
  });

  it('keeps the best score and leaves cards already in review alone', async () => {
    const database = freshDatabase();
    await finishActivity(database, input());
    const id = cardId('工作', 'recognise', 'zh-Hans');
    const before = await database.cards.get(id);
    await database.cards.update(id, { state: REVIEW });

    const again = await finishActivity(database, input({ score: 60, now: NOW + 60_000 }));
    expect(again.progress).toMatchObject({ score: 60, best: 80, attempts: 2 });
    // Both cards were started by the first run, so neither is answered again.
    expect(again.cards).toBe(0);
    expect((await database.cards.get(id))?.reps).toBe(before?.reps);
    expect((await database.stats.get('2026-12-11'))?.lessons).toBe(2);
  });

  it('does not count stories and tests as lessons', async () => {
    const database = freshDatabase();
    await finishActivity(
      database,
      input({ id: 'story:hsk1-work', kind: 'story', words: [], xp: 5, countsAsLesson: false }),
    );
    expect(await database.stats.get('2026-12-11')).toMatchObject({ xp: 5, lessons: 0 });
    expect(await database.cards.count()).toBe(0);
  });

  it('caps the time an open tab can count', () => {
    expect(activitySeconds(NOW, NOW + 90_000)).toBe(90);
    expect(activitySeconds(NOW, NOW + 5 * 3_600_000)).toBe(3600);
    expect(activitySeconds(NOW, NOW - 1000)).toBe(0);
  });
});
