import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import type { AchievementRule } from '../../src/content/achievements';
import { createBackup, decodeBackup, encodeBackup, mergeBackup } from '../../src/data/backup';
import { LearnDatabase, type MetaRow, type ProgressRow } from '../../src/data/db';
import { earnedIds, ruleProgress, type RewardInput } from '../../src/engines/achievements/rules';
import {
  ACHIEVEMENTS,
  REWARD_UNITS,
  SEEN_KEY,
  achievementsFor,
  loadRewardInput,
  markSeen,
  rewardInput,
  startAchievements,
  tonePairsOf,
} from '../../src/features/achievements/achievementsData';
import { COURSE } from '../../src/features/learn/courseData';
import { findScenario } from '../../src/features/talk/scenarios';
import { card, day } from '../data/rows';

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
    wordsKnown: 0,
    charsKnown: 0,
    studyDays: 0,
    ...patch,
  };
}

const lessons = (...ids: string[]): ProgressRow[] => ids.map((id) => done(`lesson:${id}`));

describe('achievement rules', () => {
  it('finish a unit when every lesson in it is done', () => {
    const rule: AchievementRule = { kind: 'unit', unit: 'u1' };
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
    const all: AchievementRule = { kind: 'level', level: 'hsk1', all: true };
    const any: AchievementRule = { kind: 'level', level: 'cantonese', all: false };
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
    const rule: AchievementRule = { kind: 'test', test: 'hsk1' };
    expect(ruleProgress(rule, input({ progress: [done('test:hsk1', 69)] })).met).toBe(false);
    expect(ruleProgress(rule, input({ progress: [done('test:hsk1', 70)] })).met).toBe(true);
    // An unknown test needs a perfect score.
    const other: AchievementRule = { kind: 'test', test: 'hsk2' };
    expect(ruleProgress(other, input({ progress: [done('test:hsk2', 99)] })).met).toBe(false);
  });

  it('look at the latest tones only', () => {
    const rule: AchievementRule = { kind: 'tones', count: 10, share: 0.9 };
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

  it('count good writing, reviews, words, days and conversations', () => {
    const writing: AchievementRule = { kind: 'writing', count: 2, score: 90 };
    const rows = [done('write:工', 95), done('write:作', 89), done('lesson:a', 100)];
    expect(ruleProgress(writing, input({ progress: rows }))).toEqual({
      met: false,
      done: 1,
      total: 2,
    });
    expect(ruleProgress(writing, input({ progress: [...rows, done('write:人', 90)] })).met).toBe(
      true,
    );

    const days: AchievementRule = { kind: 'days', count: 10 };
    expect(ruleProgress(days, input({ studyDays: 6 }))).toEqual({ met: false, done: 6, total: 10 });
    expect(ruleProgress(days, input({ studyDays: 12 }))).toEqual({
      met: true,
      done: 10,
      total: 10,
    });
    expect(ruleProgress({ kind: 'words', count: 50 }, input({ wordsKnown: 49 })).met).toBe(false);
    expect(ruleProgress({ kind: 'words', count: 50 }, input({ wordsKnown: 50 })).met).toBe(true);
    expect(ruleProgress({ kind: 'chars', count: 100 }, input({ charsKnown: 120 })).met).toBe(true);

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

  it('earns nothing on a fresh start, and the HSK 1 unit when its lessons are done', () => {
    const now = Date.UTC(2026, 11, 12);
    expect(earnedIds(ACHIEVEMENTS, rewardInput([], [], [], [], now)).size).toBe(0);
    const first = REWARD_UNITS.find((unit) => unit.id === 'hsk1-u1');
    expect(first?.lessons.length).toBeGreaterThan(0);
    const earned = earnedIds(
      ACHIEVEMENTS,
      rewardInput(
        (first?.lessons ?? []).map((lesson) => done(`lesson:${lesson}`)),
        [],
        [],
        [],
        now,
      ),
    );
    expect([...earned]).toEqual(['first-unit']);
  });

  it('can earn every achievement with the course as it is', () => {
    const units = new Set(REWARD_UNITS.map((unit) => unit.id));
    const levels = new Set(REWARD_UNITS.map((unit) => unit.level));
    const tests = new Set(COURSE.tests.map((test) => test.id));
    for (const { id, rule } of ACHIEVEMENTS) {
      if (rule.kind === 'unit') {
        expect(units, id).toContain(rule.unit);
      }
      if (rule.kind === 'level') {
        expect(levels, id).toContain(rule.level);
      }
      if (rule.kind === 'test') {
        expect(tests, id).toContain(rule.test);
      }
      if (rule.kind === 'talk' && rule.scenario !== undefined) {
        expect(findScenario(rule.scenario), id).toBeDefined();
      }
    }
  });

  it('shows Cantonese achievements only to Cantonese learners', () => {
    const mandarin = achievementsFor('mandarin').map((item) => item.id);
    expect(mandarin).not.toContain('cantonese-start');
    expect(mandarin).toContain('hsk1-test');
    expect(achievementsFor('cantonese').map((item) => item.id)).toContain('cantonese-start');
    expect(achievementsFor('both')).toHaveLength(ACHIEVEMENTS.length);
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

  it('adds up reviews, days of study and the words and characters known', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08'].map((date) =>
      day(date, { xp: 10, reviews: 5 }),
    );
    const cards = [
      card('工作', 1, { state: 2 }),
      card('工人', 1, { state: 2 }),
      card('人', 1, { state: 1 }),
      card('好', 1, { state: 2, suspended: true }),
    ];
    const result = rewardInput([], [], days, cards, Date.UTC(2026, 11, 8, 12), 'UTC');
    expect(result.reviews).toBe(20);
    expect(result.studyDays).toBe(4);
    expect(result.wordsKnown).toBe(2);
    expect(result.charsKnown).toBe(3);
    expect(result.testPass['hsk1']).toBeGreaterThan(0);
  });
});

describe('what has been seen', () => {
  let count = 0;
  const opened: LearnDatabase[] = [];
  const fresh = (): LearnDatabase => {
    count += 1;
    const database = new LearnDatabase(`achievements-test-${String(count)}`);
    opened.push(database);
    return database;
  };

  afterEach(async () => {
    await Promise.all(opened.splice(0).map((database) => database.delete()));
  });

  it('counts what was already earned as seen on the first start, and tidies the buddy away', async () => {
    const database = fresh();
    const first = REWARD_UNITS.find((unit) => unit.id === 'hsk1-u1');
    await database.progress.bulkPut((first?.lessons ?? []).map((id) => done(`lesson:${id}`)));
    await database.meta.bulkPut([
      { key: 'buddy.outfit', value: { items: {} }, updatedAt: 1 },
      { key: 'buddy.seen', value: ['hat-grad'], updatedAt: 1 },
    ]);
    await startAchievements(database, 5);
    expect((await database.meta.get(SEEN_KEY))?.value).toEqual(['first-unit']);
    expect(await database.meta.get('buddy.outfit')).toBeUndefined();
    expect(await database.meta.get('buddy.seen')).toBeUndefined();
    // Only once: a later start leaves the list alone.
    await markSeen(database, ['days-3'], 6);
    await startAchievements(database, 7);
    expect((await database.meta.get(SEEN_KEY))?.value).toEqual(['days-3', 'first-unit']);
  });

  it('is kept in meta and survives a backup, and earned ones agree after it', async () => {
    const phone = fresh();
    await markSeen(phone, ['words-10', 'first-unit'], 11);
    await markSeen(phone, ['words-10', 'days-3'], 12);
    expect((await phone.meta.get(SEEN_KEY))?.value).toEqual(['days-3', 'first-unit', 'words-10']);
    await phone.progress.bulkPut(lessons('hsk1-u1-l1'));

    const backup = await createBackup(phone, DEFAULT_SETTINGS, 20);
    const laptop = fresh();
    await mergeBackup(laptop, await decodeBackup(await encodeBackup(backup)));
    expect((await laptop.meta.get(SEEN_KEY))?.value).toEqual(['days-3', 'first-unit', 'words-10']);
    const onPhone = earnedIds(ACHIEVEMENTS, await loadRewardInput(phone));
    const onLaptop = earnedIds(ACHIEVEMENTS, await loadRewardInput(laptop));
    expect([...onLaptop].sort()).toEqual([...onPhone].sort());
  });
});
