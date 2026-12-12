import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { dayKey } from '../../engines/progress/days';
import { clock } from '../../lib/clock';
import { loadPlan, PLAN_START_KEY, type PlanView } from './planLoad';

export { PLAN_START_KEY, type PlanView } from './planLoad';

/** The plan, kept up to date as lessons are done; undefined while loading. */
export function usePlan(now: number): PlanView | undefined {
  const day = dayKey(now);
  // The day, not the moment, decides the plan: re-read when it changes.
  return useLiveQuery(() => loadPlan(db(), now), [day]);
}

/** Moves the plan's start; null goes back to the first day of study. */
export async function setPlanStart(day: string | null): Promise<void> {
  if (day === null) {
    await db().meta.delete(PLAN_START_KEY);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    await db().meta.put({ key: PLAN_START_KEY, value: day, updatedAt: clock.now() });
  }
}
