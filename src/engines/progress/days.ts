/**
 * Local calendar days as "YYYY-MM-DD" strings. A day is fixed when the study
 * happens, in the time zone the device is in then, so travel and daylight
 * saving never move past days around. Arithmetic on the strings is done in UTC,
 * where every day is 24 hours long.
 */

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(key, format);
  }
  return format;
}

/** The local day of a moment, e.g. "2026-12-11". */
export function dayKey(time: number, timeZone?: string): string {
  const parts = formatter(timeZone).formatToParts(time);
  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function toUtc(day: string): number {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date);
}

function fromUtc(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function addDays(day: string, count: number): string {
  return fromUtc(toUtc(day) + count * DAY_MS);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 0 for Monday … 6 for Sunday. */
export function weekdayOf(day: string): number {
  return (new Date(toUtc(day)).getUTCDay() + 6) % 7;
}

/** A day as a date at noon UTC, for formatting with Intl in any locale. */
export function dayDate(day: string): Date {
  return new Date(toUtc(day) + DAY_MS / 2);
}
