import type { ActivityKind, ActivityRow, DayStatsRow, ReviewLogRow } from '../../data/db';
import { addDays, dayKey, daysBetween, weekdayOf } from '../progress/days';

/**
 * "Your habits": the learner's own study record turned into a few plain
 * numbers. Everything here is computed on the device from rows the app
 * already keeps; nothing is sent anywhere.
 */

type Log = Pick<ReviewLogRow, 'reviewedAt' | 'rating' | 'state'>;
type Day = Pick<DayStatsRow, 'day' | 'xp' | 'reviews' | 'lessons' | 'seconds'>;
type Visit = Pick<ActivityRow, 'kind' | 'startedAt' | 'seconds' | 'finished'>;

const hourFormats = new Map<string, Intl.DateTimeFormat>();

function hourFormat(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let format = hourFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' });
    hourFormats.set(key, format);
  }
  return format;
}

/** Answers by weekday (Monday first) and hour of the day: rows of 24 counts. */
export function answersByHour(logs: readonly Log[], timeZone?: string): number[][] {
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const log of logs) {
    const weekday = weekdayOf(dayKey(log.reviewedAt, timeZone));
    const hour = Number(hourFormat(timeZone).format(log.reviewedAt)) % 24;
    const row = grid[weekday];
    if (row) {
      row[hour] = (row[hour] ?? 0) + 1;
    }
  }
  return grid;
}

export function studied(day: Day | undefined): boolean {
  return day !== undefined && (day.xp > 0 || day.reviews > 0 || day.lessons > 0 || day.seconds > 0);
}

/** The days with any study, oldest first. */
export function studyDays(days: readonly Day[]): string[] {
  return days
    .filter(studied)
    .map((day) => day.day)
    .sort();
}

export interface Bucket {
  /** Inclusive lower bound. */
  from: number;
  /** Exclusive upper bound, or null for "and more". */
  to: number | null;
  count: number;
}

function bucketise(values: readonly number[], bounds: readonly number[]): Bucket[] {
  const buckets: Bucket[] = bounds.map((from, i) => ({
    from,
    to: bounds[i + 1] ?? null,
    count: 0,
  }));
  for (const value of values) {
    const bucket = [...buckets].reverse().find((one) => value >= one.from);
    if (bucket) {
      bucket.count += 1;
    }
  }
  return buckets;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/**
 * How long until the next study day: 1 is the next day. Buckets: the next
 * day, two days, 3–6, 7–13 and two weeks or more.
 */
export function returnGaps(days: readonly string[]): { buckets: Bucket[]; longest: number } {
  const gaps: number[] = [];
  for (let i = 1; i < days.length; i += 1) {
    gaps.push(daysBetween(days[i - 1] ?? '', days[i] ?? ''));
  }
  return { buckets: bucketise(gaps, [1, 2, 3, 7, 14]), longest: Math.max(0, ...gaps) };
}

/** Minutes on each study day: under 5, 5–10, 10–20, 20–40, 40 or more; and the median. */
export function minutesPerDay(days: readonly Day[]): { buckets: Bucket[]; median: number | null } {
  const minutes = days.filter(studied).map((day) => day.seconds / 60);
  return { buckets: bucketise(minutes, [0, 5, 10, 20, 40]), median: median(minutes) };
}

export interface KindMix {
  kind: ActivityKind;
  opened: number;
  finished: number;
  minutes: number;
}

/** What the learner opens and what they finish, most opened first. */
export function activityMix(visits: readonly Visit[]): KindMix[] {
  const byKind = new Map<ActivityKind, KindMix>();
  for (const visit of visits) {
    const mix = byKind.get(visit.kind) ?? { kind: visit.kind, opened: 0, finished: 0, minutes: 0 };
    mix.opened += 1;
    mix.finished += visit.finished ? 1 : 0;
    mix.minutes += visit.seconds / 60;
    byKind.set(visit.kind, mix);
  }
  return [...byKind.values()].sort((a, b) => b.opened - a.opened || a.kind.localeCompare(b.kind));
}

/** The median length of a visit, in seconds. */
export function sessionLength(visits: readonly Visit[]): number | null {
  return median(visits.map((visit) => visit.seconds));
}

export interface Week {
  /** The Monday the week starts on. */
  start: string;
  answers: number;
  /** Share of answers that were not "Again", or null with fewer than MIN_WEEK_ANSWERS. */
  accuracy: number | null;
  /** New words met (first answers to a new card). */
  newWords: number;
  minutes: number;
  /** New words per hour of study, or null with under MIN_WEEK_MINUTES. */
  wordsPerHour: number | null;
}

export const MIN_WEEK_ANSWERS = 10;
export const MIN_WEEK_MINUTES = 10;

/** The last `count` weeks, oldest first, ending with the week of `today`. */
export function weeks(
  logs: readonly Log[],
  days: readonly Day[],
  today: string,
  count: number,
  timeZone?: string,
): Week[] {
  const thisMonday = addDays(today, -weekdayOf(today));
  const first = addDays(thisMonday, -7 * (count - 1));
  const out: Week[] = Array.from({ length: count }, (_, i) => ({
    start: addDays(first, 7 * i),
    answers: 0,
    accuracy: null,
    newWords: 0,
    minutes: 0,
    wordsPerHour: null,
  }));
  const right = Array.from({ length: count }, () => 0);
  const indexOf = (day: string): number => Math.floor(daysBetween(first, day) / 7);
  for (const log of logs) {
    const i = indexOf(dayKey(log.reviewedAt, timeZone));
    const week = out[i];
    if (week) {
      week.answers += 1;
      right[i] = (right[i] ?? 0) + (log.rating > 1 ? 1 : 0);
      week.newWords += log.state === 0 ? 1 : 0;
    }
  }
  for (const day of days) {
    const week = out[indexOf(day.day)];
    if (week) {
      week.minutes += day.seconds / 60;
    }
  }
  for (const [i, week] of out.entries()) {
    week.accuracy = week.answers >= MIN_WEEK_ANSWERS ? (right[i] ?? 0) / week.answers : null;
    week.wordsPerHour =
      week.minutes >= MIN_WEEK_MINUTES ? week.newWords / (week.minutes / 60) : null;
  }
  return out;
}

export interface TomorrowChance {
  /** Whether today (so far) is a study day: the case the estimate is for. */
  today: boolean;
  /** Past days in the window (from the first study day) that were like today. */
  similar: number;
  /** Of those, how many were followed by a study day. */
  followed: number;
  /** (followed + 1) / (similar + 2): Laplace's rule, so a short history stays near a half. */
  chance: number;
  window: number;
}

/**
 * The chance of studying tomorrow, from the learner's own last weeks only:
 * of the past days that were like today (studied, or not), how often the
 * next day was a study day. The formula is shown to the learner as it is.
 */
export function tomorrowChance(
  days: readonly string[],
  today: string,
  window = 60,
): TomorrowChance {
  const set = new Set(days);
  const base = set.has(today);
  const start = [...set].sort()[0] ?? today;
  let similar = 0;
  let followed = 0;
  // Each day with a complete next day (today is not over yet), since the first study day.
  for (let back = window + 1; back >= 2; back -= 1) {
    const day = addDays(today, -back);
    if (day >= start && set.has(day) === base) {
      similar += 1;
      followed += set.has(addDays(day, 1)) ? 1 : 0;
    }
  }
  return { today: base, similar, followed, chance: (followed + 1) / (similar + 2), window };
}
