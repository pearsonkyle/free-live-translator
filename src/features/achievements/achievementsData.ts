import { useLiveQuery } from 'dexie-react-hooks';
import achievementsJson from '../../../content/achievements.json';
import { achievementsSchema, type Achievement } from '../../content/achievements';
import {
  db,
  type CardRow,
  type DayStatsRow,
  type LearnDatabase,
  type MetaRow,
  type ProgressRow,
} from '../../data/db';
import { TONE_PREFIX } from '../../data/tones';
import type { LearnTrack } from '../../engines/lesson/course';
import { earnedIds, type RewardInput, type RewardUnit } from '../../engines/achievements/rules';
import { summarise } from '../progress/summary';
import { COURSE } from '../learn/courseData';

/**
 * Achievements and what the learner has earned. They are worked out from
 * progress each time; only the ones already shown ("seen") are stored, in
 * `meta`, so that a new one is pointed out once and then left alone.
 */

export const ACHIEVEMENTS: readonly Achievement[] =
  achievementsSchema.parse(achievementsJson).achievements;

export const SEEN_KEY = 'achievements.seen';
/** Left by 0.26's study buddy; removed when achievements start. */
const RETIRED_KEYS = ['buddy.outfit', 'buddy.seen'];

export const REWARD_UNITS: readonly RewardUnit[] = COURSE.units.map((unit) => ({
  id: unit.id,
  level: unit.level,
  lessons: unit.lessons.map((lesson) => lesson.id),
}));

export const TEST_PASS: Readonly<Record<string, number>> = Object.fromEntries(
  COURSE.tests.map((test) => [test.id, Math.round(test.pass * 100)]),
);

/** Achievements for the learner's track: Cantonese ones only when they learn Cantonese. */
export function achievementsFor(track: LearnTrack): Achievement[] {
  return ACHIEVEMENTS.filter(
    (achievement) =>
      achievement.track === undefined || track === 'both' || achievement.track === track,
  );
}

/** Tone syllables from the saved attempts of both languages, oldest first. */
export function tonePairsOf(rows: readonly MetaRow[]): [number, number][] {
  const timeOf = (key: string): number => Number(key.split(':')[2] ?? 0);
  return rows
    .filter((row) => row.key.startsWith(TONE_PREFIX))
    .sort((a, b) => timeOf(a.key) - timeOf(b.key))
    .flatMap((row) => {
      const value = row.value as { pairs?: unknown } | null;
      const pairs = Array.isArray(value?.pairs) ? (value.pairs as unknown[]) : [];
      return pairs.flatMap((pair) =>
        Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number'
          ? [[pair[0], pair[1]] as [number, number]]
          : [],
      );
    });
}

export function rewardInput(
  progress: readonly ProgressRow[],
  toneRows: readonly MetaRow[],
  stats: readonly DayStatsRow[],
  cards: readonly CardRow[],
  now: number,
  timeZone?: string,
): RewardInput {
  const summary = summarise(cards, stats, now, 1, timeZone);
  return {
    progress,
    units: REWARD_UNITS,
    testPass: TEST_PASS,
    tonePairs: tonePairsOf(toneRows),
    reviews: stats.reduce((sum, day) => sum + day.reviews, 0),
    wordsKnown: summary.wordsKnown,
    charsKnown: summary.charsKnown,
    studyDays: summary.studyDays,
  };
}

export async function loadRewardInput(
  database: LearnDatabase,
  now = Date.now(),
): Promise<RewardInput> {
  const [progress, toneRows, stats, cards] = await Promise.all([
    database.progress.toArray(),
    database.meta.where('key').startsWith(TONE_PREFIX).toArray(),
    database.stats.toArray(),
    database.cards.toArray(),
  ]);
  return rewardInput(progress, toneRows, stats, cards, now);
}

function seenSet(row: MetaRow | undefined): Set<string> {
  return new Set(
    Array.isArray(row?.value)
      ? (row.value as unknown[]).filter((id): id is string => typeof id === 'string')
      : [],
  );
}

/** Marks achievements as shown, so the "new" note does not come back. */
export async function markSeen(
  database: LearnDatabase,
  ids: Iterable<string>,
  now = Date.now(),
): Promise<void> {
  const seen = seenSet(await database.meta.get(SEEN_KEY));
  for (const id of ids) {
    seen.add(id);
  }
  await database.meta.put({ key: SEEN_KEY, value: [...seen].sort(), updatedAt: now });
}

/**
 * Run once when the app starts: the first time, everything already earned
 * counts as seen, so someone updating from an older version is not shown a
 * pile of "new" achievements for work done long ago.
 */
export async function startAchievements(database: LearnDatabase, now = Date.now()): Promise<void> {
  if (await database.meta.get(SEEN_KEY)) {
    return;
  }
  const earned = earnedIds(ACHIEVEMENTS, await loadRewardInput(database, now));
  await database.transaction('rw', database.meta, async () => {
    if (!(await database.meta.get(SEEN_KEY))) {
      await database.meta.put({ key: SEEN_KEY, value: [...earned].sort(), updatedAt: now });
    }
    await database.meta.bulkDelete(RETIRED_KEYS);
  });
}

export interface AchievementsState {
  input: RewardInput;
  earned: ReadonlySet<string>;
  /** Earned and not yet shown to the learner. */
  fresh: Achievement[];
}

/** Earned achievements, kept live; undefined while loading. */
export function useAchievements(track: LearnTrack): AchievementsState | undefined {
  return useLiveQuery(async () => {
    const database = db();
    const [input, seenRow] = await Promise.all([
      loadRewardInput(database),
      database.meta.get(SEEN_KEY),
    ]);
    const shown = achievementsFor(track);
    const earned = earnedIds(shown, input);
    // Before the first start (tests, or a very first visit) nothing counts as new.
    const seen = seenRow ? seenSet(seenRow) : earned;
    return {
      input,
      earned,
      fresh: shown.filter((achievement) => earned.has(achievement.id) && !seen.has(achievement.id)),
    };
  }, [track]);
}
