import { describe, expect, it } from 'vitest';
import {
  activityMix,
  answersByHour,
  median,
  minutesPerDay,
  returnGaps,
  sessionLength,
  studyDays,
  tomorrowChance,
  weeks,
} from '../../../src/engines/habits/habits';
import { addDays } from '../../../src/engines/progress/days';

const UTC = 'UTC';
const at = (iso: string): number => Date.parse(iso);
const day = (date: string, seconds = 600) => ({
  day: date,
  xp: 10,
  reviews: 5,
  lessons: 0,
  seconds,
});

describe('your habits', () => {
  it('counts answers by weekday and hour, Monday first', () => {
    const grid = answersByHour(
      [
        { reviewedAt: at('2026-12-07T08:15:00Z'), rating: 3 }, // Monday
        { reviewedAt: at('2026-12-07T08:45:00Z'), rating: 1 },
        { reviewedAt: at('2026-12-13T21:00:00Z'), rating: 3 }, // Sunday
      ],
      UTC,
    );
    expect(grid[0]?.[8]).toBe(2);
    expect(grid[6]?.[21]).toBe(1);
    expect(grid.flat().reduce((a, b) => a + b, 0)).toBe(3);
  });

  it('measures breaks between study days and minutes per day', () => {
    const days = [
      day('2026-12-01', 120),
      day('2026-12-02', 900),
      day('2026-12-05', 1500),
      day('2026-12-20', 3000),
      { day: '2026-12-21', xp: 0, reviews: 0, lessons: 0, seconds: 0 },
    ];
    expect(studyDays(days)).toEqual(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-20']);
    const gaps = returnGaps(studyDays(days));
    expect(gaps.buckets.map((bucket) => bucket.count)).toEqual([1, 0, 1, 0, 1]);
    expect(gaps.longest).toBe(15);
    const minutes = minutesPerDay(days);
    expect(minutes.buckets.map((bucket) => bucket.count)).toEqual([1, 0, 1, 1, 1]);
    expect(minutes.median).toBe(20);
    expect(median([])).toBeNull();
  });

  it('compares what is opened with what is finished', () => {
    const visits = [
      { kind: 'lesson' as const, startedAt: 1, seconds: 300, finished: true },
      { kind: 'lesson' as const, startedAt: 2, seconds: 60, finished: false },
      { kind: 'clip' as const, startedAt: 3, seconds: 120, finished: true },
    ];
    expect(activityMix(visits)).toEqual([
      { kind: 'lesson', opened: 2, finished: 1, minutes: 6 },
      { kind: 'clip', opened: 1, finished: 1, minutes: 2 },
    ]);
    expect(sessionLength(visits)).toBe(120);
  });

  it('gives accuracy and new words per hour by week, only with enough to go on', () => {
    const logs = [
      ...Array.from({ length: 12 }, (_, i) => ({
        reviewedAt: at('2026-12-08T10:00:00Z') + i,
        rating: i < 3 ? 1 : 3,
        state: i < 6 ? 0 : 2,
      })),
      { reviewedAt: at('2026-11-30T10:00:00Z'), rating: 3, state: 2 },
    ];
    const result = weeks(
      logs,
      [day('2026-12-08', 1800), day('2026-11-30', 120)],
      '2026-12-12',
      3,
      UTC,
    );
    expect(result.map((week) => week.start)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    expect(result[2]).toMatchObject({ answers: 12, accuracy: 0.75, newWords: 6, minutes: 30 });
    expect(result[2]?.wordsPerHour).toBeCloseTo(12);
    // One answer and two minutes are not enough for either number.
    expect(result[1]).toMatchObject({ answers: 1, accuracy: null, wordsPerHour: null });
  });

  it('estimates tomorrow from similar past days, with the formula kept simple', () => {
    const today = '2026-12-12';
    // Studied every other day for the last 20 days, and today.
    const days = Array.from({ length: 10 }, (_, i) => addDays(today, -2 * (i + 1)));
    days.push(today);
    const estimate = tomorrowChance(days, today, 60);
    expect(estimate.today).toBe(true);
    // All ten earlier study days have a complete next day, and none of those was a study day.
    expect(estimate.similar).toBe(10);
    expect(estimate.followed).toBe(0);
    expect(estimate.chance).toBeCloseTo(1 / 12);

    // No history at all stays at one half.
    expect(tomorrowChance([], today).chance).toBe(0.5);
  });
});
