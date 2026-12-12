import { addDays, daysBetween } from './days';

/**
 * Streaks and freezes, worked out from the study days alone, so that they are
 * the same on every device after a backup is combined (see
 * docs/learning/gamification.md):
 *
 * - a day counts when its daily goal was met (any XP when there was no goal);
 * - every 7 counted days in a row earn a freeze, up to 2 held;
 * - a missed day uses a freeze if one is held, otherwise the streak restarts;
 * - today does not break the streak before it is over.
 */

export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;

/** XP for each action (Playful mode shows it; Classic hides it). */
export const XP = {
  review: 1,
  exercise: 2,
  lesson: 10,
  writing: 3,
  toneDrill: 3,
  talk: 15,
  clip: 5,
  story: 5,
  test: 10,
} as const;

export interface DayRecord {
  day: string;
  xp: number;
  /** The goal that day; 0 or missing means no goal. */
  goal?: number | undefined;
}

export function dayMet(record: DayRecord | undefined): boolean {
  if (!record) {
    return false;
  }
  const goal = record.goal ?? 0;
  return goal > 0 ? record.xp >= goal : record.xp > 0;
}

export interface Streak {
  /** Counted days in the current streak (frozen days keep it alive but do not count). */
  current: number;
  longest: number;
  /** Freezes held now. */
  freezes: number;
  /** Days saved by a freeze, oldest first. */
  frozen: string[];
  todayMet: boolean;
}

export function computeStreak(records: readonly DayRecord[], today: string): Streak {
  const byDay = new Map(records.map((record) => [record.day, record]));
  const met = records
    .filter((record) => dayMet(record) && daysBetween(record.day, today) >= 0)
    .map((record) => record.day)
    .sort();
  const result: Streak = {
    current: 0,
    longest: 0,
    freezes: 0,
    frozen: [],
    todayMet: dayMet(byDay.get(today)),
  };
  const first = met[0];
  if (first === undefined) {
    return result;
  }
  let run = 0;
  let frozen: string[] = [];
  for (let day = first; daysBetween(day, today) >= 0; day = addDays(day, 1)) {
    if (dayMet(byDay.get(day))) {
      result.current += 1;
      run += 1;
      if (run % FREEZE_EVERY === 0) {
        result.freezes = Math.min(MAX_FREEZES, result.freezes + 1);
      }
    } else if (day === today) {
      // Today is not over yet.
    } else if (result.freezes > 0) {
      result.freezes -= 1;
      frozen.push(day);
    } else {
      result.current = 0;
      run = 0;
      frozen = [];
    }
    result.longest = Math.max(result.longest, result.current);
  }
  result.frozen = result.current > 0 ? frozen : [];
  return result;
}
