import { dayKey } from '../engines/progress/days';
import type { DayStatsRow, LearnDatabase } from './db';

/** What one action adds to the day's totals (negative to take back an answer). */
export interface DayDelta {
  xp?: number;
  reviews?: number;
  lessons?: number;
  seconds?: number;
}

function add(row: DayStatsRow, delta: DayDelta, goal: number, now: number): DayStatsRow {
  return {
    day: row.day,
    xp: Math.max(0, row.xp + (delta.xp ?? 0)),
    reviews: Math.max(0, row.reviews + (delta.reviews ?? 0)),
    lessons: Math.max(0, row.lessons + (delta.lessons ?? 0)),
    seconds: Math.max(0, row.seconds + (delta.seconds ?? 0)),
    goal,
    updatedAt: now,
  };
}

export interface RecordOptions {
  /** The daily goal in force (0 for none). */
  goal: number;
  now: number;
  /** The day to change; today in the device's time zone by default. */
  day?: string;
  timeZone?: string;
}

/** Adds to a day's totals. Call inside a transaction that includes `stats`, or on its own. */
export async function recordDay(
  database: LearnDatabase,
  delta: DayDelta,
  { goal, now, timeZone, day = dayKey(now, timeZone) }: RecordOptions,
): Promise<DayStatsRow> {
  const existing = (await database.stats.get(day)) ?? {
    day,
    xp: 0,
    reviews: 0,
    lessons: 0,
    seconds: 0,
    updatedAt: now,
  };
  const next = add(existing, delta, goal, now);
  await database.stats.put(next);
  return next;
}

/** Time spent on one answer counts up to this much, so a card left open is not an hour of study. */
export const MAX_SECONDS_PER_ANSWER = 60;

export function secondsSpent(shownAt: number, now: number): number {
  return Math.min(MAX_SECONDS_PER_ANSWER, Math.max(0, Math.round((now - shownAt) / 1000)));
}
