import { describe, expect, it } from 'vitest';
import { addDays } from '../../../src/engines/progress/days';
import { computeStreak, dayMet, type DayRecord } from '../../../src/engines/progress/streak';

/** Study days: "x" met the goal, "." did not, starting at `start`. */
function days(pattern: string, start = '2026-11-01', goal = 10): DayRecord[] {
  return Array.from(pattern).flatMap((mark, i) =>
    mark === 'x' ? [{ day: addDays(start, i), xp: 12, goal }] : [],
  );
}

describe('dayMet', () => {
  it('needs the goal, or any XP when there was none', () => {
    expect(dayMet({ day: 'd', xp: 9, goal: 10 })).toBe(false);
    expect(dayMet({ day: 'd', xp: 10, goal: 10 })).toBe(true);
    expect(dayMet({ day: 'd', xp: 1, goal: 0 })).toBe(true);
    expect(dayMet({ day: 'd', xp: 1 })).toBe(true);
    expect(dayMet({ day: 'd', xp: 0 })).toBe(false);
    expect(dayMet(undefined)).toBe(false);
  });
});

describe('computeStreak', () => {
  it('counts days in a row, today included once met', () => {
    const records = days('xxxx');
    expect(computeStreak(records, '2026-11-04')).toMatchObject({
      current: 4,
      longest: 4,
      todayMet: true,
    });
  });

  it('does not break before today is over', () => {
    expect(computeStreak(days('xxx'), '2026-11-04')).toMatchObject({
      current: 3,
      todayMet: false,
    });
  });

  it('restarts after a missed day without a freeze', () => {
    const streak = computeStreak(days('xxx.xx'), '2026-11-06');
    expect(streak).toMatchObject({ current: 2, longest: 3, freezes: 0 });
  });

  it('earns a freeze every 7 days and spends it on a missed day', () => {
    const streak = computeStreak(days('xxxxxxx.xx'), '2026-11-10');
    expect(streak.current).toBe(9);
    expect(streak.freezes).toBe(0);
    expect(streak.frozen).toEqual(['2026-11-08']);
  });

  it('holds at most two freezes', () => {
    const streak = computeStreak(days('x'.repeat(30)), '2026-11-30');
    expect(streak.freezes).toBe(2);
  });

  it('runs out of freezes over a long break', () => {
    const streak = computeStreak(days(`${'x'.repeat(14)}...x`), '2026-11-18');
    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(14);
    expect(streak.frozen).toEqual([]);
  });

  it('counts a day below its goal as missed', () => {
    const records: DayRecord[] = [
      { day: '2026-11-01', xp: 20, goal: 10 },
      { day: '2026-11-02', xp: 5, goal: 10 },
      { day: '2026-11-03', xp: 20, goal: 10 },
    ];
    expect(computeStreak(records, '2026-11-03').current).toBe(1);
  });

  it('is zero with no study', () => {
    expect(computeStreak([], '2026-11-03')).toEqual({
      current: 0,
      longest: 0,
      freezes: 0,
      frozen: [],
      todayMet: false,
    });
  });
});
