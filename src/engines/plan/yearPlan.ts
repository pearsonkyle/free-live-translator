import type { Unit } from '../../content/course';
import { lessonPlaces, type LessonPlace } from '../lesson/course';
import { addDays, daysBetween } from '../progress/days';

/**
 * The year plan: Mandarin from the first sounds to HSK 3 in 52 weeks. Each
 * level's lessons (the units' own and their word sets) are spread evenly over
 * its weeks; the last four weeks are for review and the level tests again.
 * Everything here is worked out from the course and what the learner has
 * done, so the plan moves with them: ahead or behind is said in days, and a
 * way back on track is offered, never a penalty.
 */

export const YEAR_WEEKS = 52;

export type PhaseId = 'hsk1' | 'hsk2' | 'hsk3' | 'review';

export interface Phase {
  id: PhaseId;
  /** Weeks, counted from 1. */
  first: number;
  last: number;
}

export const PHASES: readonly Phase[] = [
  { id: 'hsk1', first: 1, last: 12 },
  { id: 'hsk2', first: 13, last: 28 },
  { id: 'hsk3', first: 29, last: 48 },
  { id: 'review', first: 49, last: 52 },
];

/** The foundations come first, in the HSK 1 weeks; Cantonese units are not in this plan. */
const PHASE_OF_LEVEL: Partial<Record<Unit['level'], PhaseId>> = {
  foundations: 'hsk1',
  hsk1: 'hsk1',
  hsk2: 'hsk2',
  hsk3: 'hsk3',
};

export interface PlannedLesson {
  place: LessonPlace;
  phase: PhaseId;
  /** Day of the plan it falls on, from 0. */
  day: number;
  /** Week of the plan, from 1. */
  week: number;
}

export function phaseOf(week: number): Phase {
  return (
    PHASES.find((phase) => week >= phase.first && week <= phase.last) ??
    (PHASES[PHASES.length - 1] as Phase)
  );
}

const phaseDays = (phase: Phase): number => (phase.last - phase.first + 1) * 7;

/** The Mandarin lessons in course order, each given a day: a level's lessons spread evenly over its weeks. */
export function planLessons(units: readonly Unit[]): PlannedLesson[] {
  const places = lessonPlaces(units).filter(
    (place) => place.lesson.lang === 'zh-Hans' && PHASE_OF_LEVEL[place.unit.level],
  );
  const out: PlannedLesson[] = [];
  for (const phase of PHASES) {
    const own = places.filter((place) => PHASE_OF_LEVEL[place.unit.level] === phase.id);
    const days = phaseDays(phase);
    own.forEach((place, i) => {
      const day = (phase.first - 1) * 7 + Math.floor((i * days) / own.length);
      out.push({ place, phase: phase.id, day, week: Math.floor(day / 7) + 1 });
    });
  }
  return out;
}

export interface DailyTarget {
  lessons: number;
  words: number;
  /** Lessons and reviews together, rounded to 5. */
  minutes: number;
}

/** What a day of a phase holds on average: its lessons and new words over its days. */
export function dailyTarget(plan: readonly PlannedLesson[], phase: Phase): DailyTarget {
  const own = plan.filter((item) => item.phase === phase.id);
  const days = phaseDays(phase);
  const lessons = own.length / days;
  const words = own.reduce((sum, item) => sum + item.place.lesson.words.length, 0) / days;
  // About ten minutes a lesson, and ten for reviews; review weeks are reviews and tests.
  const minutes =
    phase.id === 'review' ? 20 : Math.max(15, Math.round((lessons * 10 + 10) / 5) * 5);
  return { lessons, words, minutes };
}

export interface PlanState {
  start: string;
  today: string;
  /** Day of the plan, from 0; past the year it keeps counting. */
  day: number;
  /** Week of the plan, from 1 (above 52 once the year is over). */
  week: number;
  phase: Phase;
  lessons: readonly PlannedLesson[];
  /** Lessons planned for this week. */
  thisWeek: readonly PlannedLesson[];
  /** Lessons planned before today. */
  expected: number;
  /** Planned lessons done, in any order. */
  done: number;
  total: number;
  /** Ahead (+) or behind (−) the plan, in days of the current level's pace. */
  daysAhead: number;
  target: DailyTarget;
  /** Lessons a day for the next two weeks that bring a learner who is behind back on track. */
  catchUp: number | null;
}

export interface PlanInput {
  units: readonly Unit[];
  /** Lesson ids done. */
  done: ReadonlySet<string>;
  /** The plan's first day, "2026-03-02". */
  start: string;
  today: string;
}

const CATCH_UP_DAYS = 14;

export function planState({ units, done, start, today }: PlanInput): PlanState {
  const lessons = planLessons(units);
  const day = Math.max(0, daysBetween(start, today));
  const week = Math.floor(day / 7) + 1;
  const phase = phaseOf(Math.min(week, YEAR_WEEKS));
  // In the review weeks the pace is that of the last level with lessons.
  const pacePhase = phase.id === 'review' ? (PHASES[2] as Phase) : phase;
  const pace = dailyTarget(lessons, pacePhase);
  const expected = lessons.filter((item) => item.day < day).length;
  const finished = lessons.filter((item) => done.has(item.place.lesson.id)).length;
  const behind = expected - finished;
  // "+ 0" turns -0 into 0.
  const daysAhead = pace.lessons > 0 ? Math.trunc(-behind / pace.lessons) + 0 : 0;
  return {
    start,
    today,
    day,
    week,
    phase,
    lessons,
    thisWeek: lessons.filter((item) => item.week === week),
    expected,
    done: finished,
    total: lessons.length,
    daysAhead,
    target: dailyTarget(lessons, phase),
    catchUp:
      daysAhead <= -1 && finished < lessons.length
        ? Math.min(lessons.length - finished, behind + Math.round(pace.lessons * CATCH_UP_DAYS)) /
          CATCH_UP_DAYS
        : null,
  };
}

/** The first day of a week of the plan. */
export function weekStart(start: string, week: number): string {
  return addDays(start, (week - 1) * 7);
}

/** How a phase is going: its lessons done of all. */
export function phaseProgress(
  plan: readonly PlannedLesson[],
  done: ReadonlySet<string>,
  phase: PhaseId,
): { done: number; total: number; words: number } {
  const own = plan.filter((item) => item.phase === phase);
  return {
    done: own.filter((item) => done.has(item.place.lesson.id)).length,
    total: own.length,
    words: own.reduce((sum, item) => sum + item.place.lesson.words.length, 0),
  };
}

/**
 * The week the learner would finish at their recent pace, or null without one:
 * lessons finished over the last two weeks, against what is left.
 */
export function finishWeek(state: PlanState, finishedLately: number): number | null {
  const perDay = finishedLately / CATCH_UP_DAYS;
  const left = state.total - state.done;
  if (perDay <= 0 || left <= 0) {
    return null;
  }
  return Math.floor((state.day + Math.ceil(left / perDay)) / 7) + 1;
}

/**
 * Lessons done for the plan: those finished, and those before the unit the
 * learner started from (placement or onboarding), which they skipped.
 */
export function planDone(
  units: readonly Unit[],
  done: ReadonlySet<string>,
  startUnit: string | null,
): Set<string> {
  const out = new Set(done);
  const from = startUnit ? units.findIndex((unit) => unit.id === startUnit) : -1;
  for (const unit of units.slice(0, Math.max(0, from))) {
    for (const lesson of unit.lessons) {
      out.add(lesson.id);
    }
  }
  return out;
}
