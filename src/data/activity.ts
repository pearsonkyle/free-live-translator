import type { ActivityEntry, ActivityKind, ActivityRow, LearnDatabase } from './db';

/**
 * The activity log: each time the learner opens a lesson, a review, a clip
 * and so on, how long it was on screen and whether it was finished. Only for
 * showing learners their own habits (Me → Your habits) and for the feed.
 */

/** A visit shorter than this, unfinished, was passing through and is not kept. */
export const MIN_ACTIVITY_SECONDS = 5;
/** A tab left open counts for at most an hour. */
export const MAX_ACTIVITY_SECONDS = 3600;

export const ACTIVITY_ENTRIES: readonly ActivityEntry[] = [
  'tab',
  'link',
  'feed',
  'plan',
  'assistant',
];

export function activityId(kind: ActivityKind, ref: string, startedAt: number): string {
  return `${String(startedAt)}:${kind}:${ref}`;
}

/** Where a page was opened from, as links pass it in their router state ({ from }). */
export function entryFrom(state: unknown): ActivityEntry {
  const from =
    typeof state === 'object' && state !== null ? (state as { from?: unknown }).from : undefined;
  return ACTIVITY_ENTRIES.find((entry) => entry === from) ?? 'link';
}

/** Saves a visit, unless it was too short to count. */
export async function saveActivity(database: LearnDatabase, row: ActivityRow): Promise<boolean> {
  if (!row.finished && row.seconds < MIN_ACTIVITY_SECONDS) {
    return false;
  }
  await database.activity.put({
    ...row,
    seconds: Math.min(MAX_ACTIVITY_SECONDS, Math.max(0, Math.round(row.seconds))),
  });
  return true;
}

/** "Delete my activity history": the log only; progress and review cards stay. */
export async function clearActivity(database: LearnDatabase): Promise<void> {
  await database.activity.clear();
}

/** Answers given and wrong first tries, from a lesson's first outcomes. */
export function outcomeTally(first: readonly (string | null)[]): {
  answers: number;
  mistakes: number;
} {
  return {
    answers: first.filter((outcome) => outcome !== null).length,
    mistakes: first.filter((outcome) => outcome === 'wrong').length,
  };
}
