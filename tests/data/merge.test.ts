import { describe, expect, it } from 'vitest';
import { emptyTables, mergeTables, previewMerge, type Tables } from '../../src/data/merge';
import { card, day, log, word } from './rows';

function tables(patch: Partial<Tables>): Tables {
  return { ...emptyTables(), ...patch };
}

const phone = tables({
  cards: [card('工作', 200, { reps: 5 }), card('你好', 100)],
  logs: [log('a', '工作|recognise', 150), log('b', '工作|recognise', 200)],
  words: [word('老板', 50)],
  stats: [day('2026-12-01', { xp: 30, reviews: 12, seconds: 600, updatedAt: 9 })],
});

const laptop = tables({
  cards: [card('工作', 100, { reps: 2 }), card('谢谢', 300)],
  logs: [log('b', '工作|recognise', 200), log('c', '谢谢|recognise', 300)],
  words: [word('老板', 80, { status: 'review' })],
  stats: [
    day('2026-12-01', { xp: 10, reviews: 20, lessons: 1, seconds: 100, updatedAt: 5 }),
    day('2026-12-02', { xp: 5 }),
  ],
});

describe('mergeTables', () => {
  it('keeps the newer version of each row', () => {
    const merged = mergeTables(phone, laptop);
    expect(merged.cards.map((row) => row.word).sort()).toEqual(['你好', '工作', '谢谢']);
    expect(merged.cards.find((row) => row.word === '工作')?.reps).toBe(5);
    expect(merged.words[0]?.status).toBe('review');
  });

  it('combines review answers without repeats', () => {
    const merged = mergeTables(phone, laptop);
    expect(merged.logs.map((row) => row.id)).toEqual(['a', 'b', 'c']);
  });

  it('takes the larger of each daily total', () => {
    const merged = mergeTables(phone, laptop);
    expect(merged.stats).toEqual([
      { day: '2026-12-01', xp: 30, reviews: 20, lessons: 1, seconds: 600, updatedAt: 9 },
      day('2026-12-02', { xp: 5 }),
    ]);
  });

  it('gives the same result whichever side comes first', () => {
    expect(mergeTables(phone, laptop)).toEqual(mergeTables(laptop, phone));
  });

  it('settles ties between equal times the same way on both sides', () => {
    const left = tables({ cards: [card('工作', 100, { reps: 1 })] });
    const right = tables({ cards: [card('工作', 100, { reps: 9 })] });
    expect(mergeTables(left, right)).toEqual(mergeTables(right, left));
  });

  it('changes nothing when merged again', () => {
    const once = mergeTables(phone, laptop);
    expect(mergeTables(once, laptop)).toEqual(once);
    expect(mergeTables(once, once)).toEqual(once);
  });

  it('is grouping-independent across three devices', () => {
    const tablet = tables({
      cards: [card('工作', 400, { reps: 7 })],
      stats: [day('2026-12-02', { xp: 50 })],
    });
    expect(mergeTables(mergeTables(phone, laptop), tablet)).toEqual(
      mergeTables(phone, mergeTables(laptop, tablet)),
    );
  });
});

describe('previewMerge', () => {
  it('counts new and changed rows per table', () => {
    const preview = Object.fromEntries(
      previewMerge(phone, laptop).map((row) => [row.table, [row.added, row.updated]]),
    );
    expect(preview['cards']).toEqual([1, 0]);
    expect(preview['logs']).toEqual([1, 0]);
    expect(preview['words']).toEqual([0, 1]);
    expect(preview['stats']).toEqual([1, 1]);
    expect(preview['media']).toEqual([0, 0]);
  });

  it('reports nothing for a backup this device already has', () => {
    const merged = mergeTables(phone, laptop);
    expect(previewMerge(merged, laptop).every((row) => row.added + row.updated === 0)).toBe(true);
  });
});
