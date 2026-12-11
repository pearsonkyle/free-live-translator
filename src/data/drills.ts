import type { LearnDatabase, ProgressRow } from './db';
import { recordDay } from './stats';

/**
 * Saving a round of a practice drill (look-alikes, later tones): its best
 * score under `drill:<id>`, and the day's XP and minutes.
 */

export interface DrillInput {
  id: string;
  /** 0–100. */
  score: number;
  xp: number;
  seconds: number;
  goal: number;
  now: number;
  timeZone?: string;
}

export const drillProgressId = (id: string): string => `drill:${id}`;

export async function saveDrill(database: LearnDatabase, input: DrillInput): Promise<ProgressRow> {
  return database.transaction('rw', [database.stats, database.progress], async () => {
    const id = drillProgressId(input.id);
    const before = await database.progress.get(id);
    const progress: ProgressRow = {
      id,
      kind: 'drill',
      status: 'done',
      score: input.score,
      best: Math.max(before?.best ?? 0, input.score),
      attempts: (before?.attempts ?? 0) + 1,
      completedAt: input.now,
      updatedAt: input.now,
    };
    await database.progress.put(progress);
    await recordDay(
      database,
      { xp: input.xp, seconds: input.seconds },
      {
        goal: input.goal,
        now: input.now,
        ...(input.timeZone === undefined ? {} : { timeZone: input.timeZone }),
      },
    );
    return progress;
  });
}
