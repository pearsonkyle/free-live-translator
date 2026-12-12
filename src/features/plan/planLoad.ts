import type { LearnDatabase } from '../../data/db';
import { START_KEY } from '../../data/lessons';
import { studyDays } from '../../engines/habits/habits';
import { unitsFor, type LearnTrack } from '../../engines/lesson/course';
import { finishWeek, planDone, planState, type PlanState } from '../../engines/plan/yearPlan';
import { addDays, dayKey } from '../../engines/progress/days';
import { COURSE } from '../learn/courseData';

/** Where the learner's own start date for the plan is kept (in the meta table, so it moves with backups). */
export const PLAN_START_KEY = 'plan.start';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The plan's first day: the one the learner chose, else their first day of study, else today. */
export function planStart(chosen: unknown, firstDay: string | undefined, today: string): string {
  if (typeof chosen === 'string' && DAY.test(chosen)) {
    return chosen;
  }
  return firstDay ?? today;
}

export interface PlanView {
  state: PlanState;
  /** Lesson ids done for the plan: finished, or skipped by starting further on. */
  done: ReadonlySet<string>;
  /** The week the learner would finish at the pace of the last two weeks, if there is one. */
  finish: number | null;
  /** True when the start date was chosen by the learner. */
  chosen: boolean;
}

/**
 * The plan from the database: used by the plan page, Learn, the assistant and
 * the MCP server alike. Always the Mandarin course; the Cantonese one is short
 * and has no year plan.
 */
export async function loadPlan(database: LearnDatabase, now: number): Promise<PlanView> {
  const [progress, startUnit, chosen, stats] = await Promise.all([
    database.progress.toArray(),
    database.meta.get(START_KEY),
    database.meta.get(PLAN_START_KEY),
    database.stats.toArray(),
  ]);
  const today = dayKey(now);
  const finished = progress.filter((row) => row.kind === 'lesson' && row.status === 'done');
  const units = unitsFor(COURSE, 'mandarin' satisfies LearnTrack);
  const done = planDone(
    units,
    new Set(finished.map((row) => row.id.replace(/^lesson:/, ''))),
    typeof startUnit?.value === 'string' ? startUnit.value : null,
  );
  const state = planState({
    units,
    done,
    start: planStart(chosen?.value, studyDays(stats)[0], today),
    today,
  });
  const twoWeeksAgo = addDays(today, -14);
  const lately = finished.filter(
    (row) => row.completedAt !== null && dayKey(row.completedAt) > twoWeeksAgo,
  ).length;
  return {
    state,
    done,
    finish: finishWeek(state, lately),
    chosen: typeof chosen?.value === 'string',
  };
}
