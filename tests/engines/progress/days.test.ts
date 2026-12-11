import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daysBetween, weekdayOf } from '../../../src/engines/progress/days';

describe('dayKey', () => {
  it('uses the time zone the study happens in', () => {
    const lateEvening = Date.UTC(2026, 11, 12, 6, 30); // 22:30 on the 11th in Los Angeles
    expect(dayKey(lateEvening, 'UTC')).toBe('2026-12-12');
    expect(dayKey(lateEvening, 'America/Los_Angeles')).toBe('2026-12-11');
    expect(dayKey(lateEvening, 'Asia/Hong_Kong')).toBe('2026-12-12');
  });

  it('keeps days whole across daylight saving changes', () => {
    // Clocks went back in London at 02:00 BST on 25 October 2026.
    expect(dayKey(Date.UTC(2026, 9, 24, 23, 30), 'Europe/London')).toBe('2026-10-25');
    expect(dayKey(Date.UTC(2026, 9, 25, 23, 30), 'Europe/London')).toBe('2026-10-25');
    expect(dayKey(Date.UTC(2026, 9, 26, 0, 30), 'Europe/London')).toBe('2026-10-26');
  });
});

describe('day arithmetic', () => {
  it('adds and counts days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(daysBetween('2026-12-25', '2027-01-08')).toBe(14);
    expect(daysBetween('2027-01-08', '2026-12-25')).toBe(-14);
    // The day of a clock change is still one day.
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('numbers weekdays from Monday', () => {
    expect(weekdayOf('2026-12-07')).toBe(0);
    expect(weekdayOf('2026-12-13')).toBe(6);
  });
});
