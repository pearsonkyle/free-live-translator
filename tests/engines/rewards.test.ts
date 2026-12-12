import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import type { UnlockRule } from '../../src/content/wardrobe';
import { createBackup, decodeBackup, encodeBackup, mergeBackup } from '../../src/data/backup';
import { LearnDatabase, type MetaRow, type ProgressRow } from '../../src/data/db';
import { ruleProgress, unlockedItems, type RewardInput } from '../../src/engines/rewards/rules';
import {
  DEFAULT_OUTFIT,
  OUTFIT_KEY,
  REWARD_UNITS,
  SEEN_KEY,
  WARDROBE,
  loadRewardInput,
  markSeen,
  outfitFrom,
  rewardInput,
  saveOutfit,
  tonePairsOf,
} from '../../src/features/buddy/buddyData';
import { day } from '../data/rows';

function done(id: string, best: number | null = null): ProgressRow {
  return {
    id,
    kind: id.startsWith('lesson:') ? 'lesson' : id.startsWith('test:') ? 'test' : 'scenario',
    status: 'done',
    score: best,
    best,
    attempts: 1,
    completedAt: 1,
    updatedAt: 1,
  };
}

function input(patch: Partial<RewardInput> = {}): RewardInput {
  return {
    progress: [],
    units: [
      { id: 'u1', level: 'hsk1', lessons: ['a', 'b'] },
      { id: 'u2', level: 'hsk1', lessons: ['c'] },
      { id: 'y1', level: 'cantonese', lessons: ['y'] },
    ],
    testPass: { hsk1: 70 },
    tonePairs: [],
    reviews: 0,
    longestStreak: 0,
    ...patch,
  };
}

const lessons = (...ids: string[]): ProgressRow[] => ids.map((id) => done(`lesson:${id}`));

describe('unlock rules', () => {
  it('finish a unit when every lesson in it is done', () => {
    const rule: UnlockRule = { kind: 'unit', unit: 'u1' };
    expect(ruleProgress(rule, input())).toEqual({ met: false, done: 0, total: 2 });
    expect(ruleProgress(rule, input({ progress: lessons('a') }))).toEqual({
      met: false,
      done: 1,
      total: 2,
    });
    expect(ruleProgress(rule, input({ progress: lessons('a', 'b') })).met).toBe(true);
    // A lesson only started does not count.
    const started = { ...done('lesson:b'), status: 'started' as const };
    expect(ruleProgress(rule, input({ progress: [...lessons('a'), started] })).met).toBe(false);
    expect(ruleProgress({ kind: 'unit', unit: 'nope' }, input()).met).toBe(false);
  });

  it('count units of a level, all or any', () => {
    const all: UnlockRule = { kind: 'level', level: 'hsk1', all: true };
    const any: UnlockRule = { kind: 'level', level: 'cantonese', all: false };
    expect(ruleProgress(all, input({ progress: lessons('a', 'b') }))).toEqual({
      met: false,
      done: 1,
      total: 2,
    });
    expect(ruleProgress(all, input({ progress: lessons('a', 'b', 'c') })).met).toBe(true);
    expect(ruleProgress(any, input()).met).toBe(false);
    expect(ruleProgress(any, input({ progress: lessons('y') })).met).toBe(true);
  });

  it('pass a test at its pass mark', () => {
    const rule: UnlockRule = { kind: 'test', test: 'hsk1' };
    expect(ruleProgress(rule, input({ progress: [done('test:hsk1', 69)] })).met).toBe(false);
    expect(ruleProgress(rule, input({ progress: [done('test:hsk1', 70)] })).met).toBe(true);
    // An unknown test needs a perfect score.
    const other: UnlockRule = { kind: 'test', test: 'hsk2' };
    expect(ruleProgress(other, input({ progress: [done('test:hsk2', 99)] })).met).toBe(false);
  });

  it('look at the latest tones only', () => {
    const rule: UnlockRule = { kind: 'tones', count: 10, share: 0.9 };
    const right = Array.from({ length: 10 }, () => [1, 1] as const);
    const wrong = Array.from({ length: 10 }, () => [1, 2] as const);
    expect(ruleProgress(rule, input({ tonePairs: right.slice(0, 9) }))).toEqual({
      met: false,
      done: 9,
      total: 10,
    });
    expect(ruleProgress(rule, input({ tonePairs: [...wrong, ...right] })).met).toBe(true);
    expect(ruleProgress(rule, input({ tonePairs: [...right, ...wrong] })).met).toBe(false);
    // Nine of ten right is 90%.
    expect(ruleProgress(rule, input({ tonePairs: [[1, 3], ...right.slice(1)] })).met).toBe(true);
    expect(ruleProgress(rule, input({ tonePairs: [[1, 3], [2, 3], ...right.slice(2)] })).met).toBe(
      false,
    );
  });

  it('count good writing, streaks, reviews and conversations', () => {
    const writing: UnlockRule = { kind: 'writing', count: 2, score: 90 };
    const rows = [done('write:工', 95), done('write:作', 89), done('lesson:a', 100)];
    expect(ruleProgress(writing, input({ progress: rows }))).toEqual({
      met: false,
      done: 1,
      total: 2,
    });
    expect(ruleProgress(writing, input({ progress: [...rows, done('write:人', 90)] })).met).toBe(
      true,
    );

    const streak: UnlockRule = { kind: 'streak', days: 7 };
    expect(ruleProgress(streak, input({ longestStreak: 6 })).met).toBe(false);
    expect(ruleProgress(streak, input({ longestStreak: 12 }))).toEqual({
      met: true,
      done: 7,
      total: 7,
    });

    expect(ruleProgress({ kind: 'reviews', count: 100 }, input({ reviews: 100 })).met).toBe(true);

    const talks = [done('talk:cafe'), done('talk:intro')];
    expect(ruleProgress({ kind: 'talk', count: 3 }, input({ progress: talks })).done).toBe(2);
    expect(ruleProgress({ kind: 'talk' }, input({ progress: talks })).met).toBe(true);
    expect(
      ruleProgress({ kind: 'talk', scenario: 'taxi-hk' }, input({ progress: talks })).met,
    ).toBe(false);
    expect(ruleProgress({ kind: 'talk', scenario: 'cafe' }, input({ progress: talks })).met).toBe(
      true,
    );
  });

  it('give every starter and only the items earned', () => {
    const fresh = unlockedItems(WARDROBE.items, rewardInput([], [], [], Date.UTC(2026, 11, 12)));
    const starters = WARDROBE.items.filter((item) => item.starter).map((item) => item.id);
    expect([...fresh].sort()).toEqual([...starters].sort());
    expect(fresh.has('top-blazer')).toBe(false);

    const work = REWARD_UNITS.find((unit) => unit.id === 'hsk1-u4');
    expect(work?.lessons.length).toBeGreaterThan(0);
    const afterWork = unlockedItems(
      WARDROBE.items,
      rewardInput(
        (work?.lessons ?? []).map((lesson) => done(`lesson:${lesson}`)),
        [],
        [],
        Date.UTC(2026, 11, 12),
      ),
    );
    expect(afterWork.has('top-blazer')).toBe(true);
    expect(afterWork.has('backdrop-office')).toBe(true);
    expect(afterWork.has('hat-grad')).toBe(false);
  });

  it('every locked item can be earned with the course as it is', () => {
    const units = new Set(REWARD_UNITS.map((unit) => unit.id));
    const levels = new Set(REWARD_UNITS.map((unit) => unit.level));
    for (const item of WARDROBE.items) {
      expect(item.starter || item.unlock !== undefined).toBe(true);
      if (item.unlock?.kind === 'unit') {
        expect(units).toContain(item.unlock.unit);
      }
      if (item.unlock?.kind === 'level') {
        expect(levels).toContain(item.unlock.level);
      }
    }
  });
});

describe('reward input', () => {
  it('reads tone attempts oldest first, skipping bad rows', () => {
    const rows: MetaRow[] = [
      { key: 'tones:zh-Hans:300', value: { pairs: [[3, 3]] }, updatedAt: 1 },
      { key: 'tones:zh-HK:100', value: { pairs: [[1, 2], 'x', [6]] }, updatedAt: 1 },
      { key: 'tones:zh-Hans:200', value: { pairs: [[4, 4]] }, updatedAt: 1 },
      { key: 'tones:zh-Hans:50', value: null, updatedAt: 1 },
      { key: 'other', value: { pairs: [[9, 9]] }, updatedAt: 1 },
    ];
    expect(tonePairsOf(rows)).toEqual([
      [1, 2],
      [4, 4],
      [3, 3],
    ]);
  });

  it('adds up reviews and finds the longest streak', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08'].map((date) =>
      day(date, { xp: 10, reviews: 5 }),
    );
    const result = rewardInput([], [], days, Date.UTC(2026, 11, 8, 12), 'UTC');
    expect(result.reviews).toBe(20);
    expect(result.longestStreak).toBe(3);
    expect(result.testPass['hsk1']).toBeGreaterThan(0);
  });
});

describe('the outfit', () => {
  let count = 0;
  const opened: LearnDatabase[] = [];
  const fresh = (): LearnDatabase => {
    count += 1;
    const database = new LearnDatabase(`buddy-test-${String(count)}`);
    opened.push(database);
    return database;
  };

  afterEach(async () => {
    await Promise.all(opened.splice(0).map((database) => database.delete()));
  });

  it('falls back to the default and takes off what is not earned or does not fit', () => {
    expect(outfitFrom(undefined)).toEqual(DEFAULT_OUTFIT);
    expect(outfitFrom({ nonsense: true })).toEqual(DEFAULT_OUTFIT);
    const stored = {
      ...DEFAULT_OUTFIT,
      items: {
        hair: 'hair-bob',
        top: 'top-blazer',
        hat: 'glasses-round',
        glasses: 'glasses-gone',
        backdrop: 'backdrop-office',
      },
    };
    const unlocked = unlockedItems(WARDROBE.items, rewardInput([], [], [], 0));
    expect(outfitFrom(stored, unlocked).items).toEqual({ hair: 'hair-bob' });
    expect(outfitFrom(stored).items).toEqual({
      hair: 'hair-bob',
      top: 'top-blazer',
      backdrop: 'backdrop-office',
    });
  });

  it('is kept in meta, with what was seen, and survives a backup', async () => {
    const phone = fresh();
    const outfit = { ...DEFAULT_OUTFIT, items: { ...DEFAULT_OUTFIT.items, hat: 'hat-cap' } };
    await saveOutfit(phone, outfit, 10);
    await markSeen(phone, ['scarf', 'top-blazer'], 11);
    await markSeen(phone, ['scarf', 'hat-grad'], 12);
    expect((await phone.meta.get(SEEN_KEY))?.value).toEqual(['hat-grad', 'scarf', 'top-blazer']);
    await phone.progress.bulkPut(lessons('hsk1-u1-l1'));

    const backup = await createBackup(phone, DEFAULT_SETTINGS, 20);
    const laptop = fresh();
    await mergeBackup(laptop, await decodeBackup(await encodeBackup(backup)));
    expect(outfitFrom((await laptop.meta.get(OUTFIT_KEY))?.value)).toEqual(outfit);
    expect((await laptop.meta.get(SEEN_KEY))?.value).toEqual(['hat-grad', 'scarf', 'top-blazer']);
    // Unlocks are worked out again from the same progress, so they agree.
    const onPhone = unlockedItems(WARDROBE.items, await loadRewardInput(phone));
    const onLaptop = unlockedItems(WARDROBE.items, await loadRewardInput(laptop));
    expect([...onLaptop].sort()).toEqual([...onPhone].sort());
  });

  it('will not save an outfit that is not one', async () => {
    const database = fresh();
    await expect(saveOutfit(database, { ...DEFAULT_OUTFIT, skin: 'red' })).rejects.toThrow();
  });
});
