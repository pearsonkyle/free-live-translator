import { describe, expect, it } from 'vitest';
import type { Lesson, Unit } from '../../src/content/course';
import {
  PHASES,
  dailyTarget,
  finishWeek,
  phaseOf,
  phaseProgress,
  planDone,
  planLessons,
  planState,
  weekStart,
} from '../../src/engines/plan/yearPlan';
import { COURSE } from '../../src/features/learn/courseData';
import { unitsFor } from '../../src/engines/lesson/course';

function lesson(id: string, words = 5): Lesson {
  return {
    id,
    title: id,
    why: 'Because.',
    lang: 'zh-Hans',
    words: Array.from({ length: words }, (_, i) => ({ word: `${id}${String(i)}`, gloss: 'x' })),
    notes: [],
    exercises: [],
  };
}

function unit(id: string, level: Unit['level'], count: number): Unit {
  return {
    id,
    label: id,
    title: id,
    zh: '字',
    level,
    tracks: ['mandarin'],
    summary: 'A unit.',
    lessons: Array.from({ length: count }, (_, i) => lesson(`${id}-l${String(i + 1)}`)),
  };
}

// 84 lessons in HSK 1 (one a day for 12 weeks), 112 in HSK 2, 140 in HSK 3.
const UNITS: Unit[] = [
  unit('f1', 'foundations', 4),
  unit('a', 'hsk1', 80),
  unit('b', 'hsk2', 112),
  unit('c', 'hsk3', 140),
  { ...unit('y', 'cantonese', 3), tracks: ['cantonese'] },
];

describe('the year plan', () => {
  it('has HSK 1 in weeks 1–12, HSK 2 in 13–28, HSK 3 in 29–48 and review to 52', () => {
    expect(PHASES.map((phase) => [phase.id, phase.first, phase.last])).toEqual([
      ['hsk1', 1, 12],
      ['hsk2', 13, 28],
      ['hsk3', 29, 48],
      ['review', 49, 52],
    ]);
    expect(phaseOf(12).id).toBe('hsk1');
    expect(phaseOf(13).id).toBe('hsk2');
    expect(phaseOf(50).id).toBe('review');
  });

  it('spreads each level’s lessons evenly over its weeks, foundations first, without Cantonese', () => {
    const plan = planLessons(UNITS);
    expect(plan).toHaveLength(336);
    expect(plan[0]?.place.lesson.id).toBe('f1-l1');
    expect(plan.filter((item) => item.week === 1)).toHaveLength(7);
    expect(plan.find((item) => item.place.lesson.id === 'b-l1')?.week).toBe(13);
    expect(plan.find((item) => item.place.lesson.id === 'c-l140')?.week).toBe(48);
    expect(plan.some((item) => item.place.unit.id === 'y')).toBe(false);
    expect(plan.every((item, i) => i === 0 || item.day >= (plan[i - 1]?.day ?? 0))).toBe(true);
  });

  it('sets a daily target from the level: lessons, new words and minutes', () => {
    const plan = planLessons(UNITS);
    const hsk1 = dailyTarget(plan, phaseOf(1));
    expect(hsk1.lessons).toBe(1);
    expect(hsk1.words).toBe(5);
    expect(hsk1.minutes).toBe(20);
    expect(dailyTarget(plan, phaseOf(52)).lessons).toBe(0);
  });

  it('says how many days ahead or behind, from lessons done in any order', () => {
    const start = '2026-01-05';
    const fresh = planState({ units: UNITS, done: new Set(), start, today: start });
    expect(fresh).toMatchObject({
      day: 0,
      week: 1,
      expected: 0,
      done: 0,
      daysAhead: 0,
      catchUp: null,
    });
    expect(fresh.thisWeek).toHaveLength(7);

    const ids = planLessons(UNITS).map((item) => item.place.lesson.id);
    const ahead = planState({
      units: UNITS,
      done: new Set(ids.slice(0, 12)),
      start,
      today: '2026-01-15',
    });
    expect(ahead).toMatchObject({ day: 10, week: 2, expected: 10, done: 12, daysAhead: 2 });

    const behind = planState({
      units: UNITS,
      done: new Set(ids.slice(0, 4)),
      start,
      today: '2026-01-15',
    });
    expect(behind.daysAhead).toBe(-6);
    // Six behind, plus a lesson a day: 20 lessons over the next 14 days.
    expect(behind.catchUp).toBeCloseTo(20 / 14);
  });

  it('works out the week to finish at the recent pace, and the first day of a week', () => {
    const state = planState({
      units: UNITS,
      done: new Set(),
      start: '2026-01-05',
      today: '2026-01-05',
    });
    expect(finishWeek(state, 0)).toBeNull();
    // 336 lessons at one a day.
    expect(finishWeek(state, 14)).toBe(49);
    expect(weekStart('2026-01-05', 2)).toBe('2026-01-12');
  });

  it('counts the lessons before the starting unit as done', () => {
    const done = planDone(UNITS, new Set(['b-l1']), 'b');
    expect(done.has('f1-l1')).toBe(true);
    expect(done.has('a-l80')).toBe(true);
    expect(done.has('b-l1')).toBe(true);
    expect(done.has('b-l2')).toBe(false);
    expect(phaseProgress(planLessons(UNITS), done, 'hsk1')).toEqual({
      done: 84,
      total: 84,
      words: 420,
    });
  });

  it('plans the real course: every Mandarin lesson in a week of its level', () => {
    const plan = planLessons(unitsFor(COURSE, 'mandarin'));
    expect(plan.length).toBeGreaterThan(200);
    for (const item of plan) {
      const phase = phaseOf(item.week);
      expect(phase.id, item.place.lesson.id).toBe(item.phase);
      expect(item.week, item.place.lesson.id).toBeGreaterThanOrEqual(phase.first);
      expect(item.week, item.place.lesson.id).toBeLessThanOrEqual(phase.last);
    }
  });
});
