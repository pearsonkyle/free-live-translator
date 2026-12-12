import { useLiveQuery } from 'dexie-react-hooks';
import wardrobeJson from '../../../content/wardrobe.json';
import {
  outfitSchema,
  wardrobeSchema,
  type Outfit,
  type Slot,
  type Wardrobe,
  type WardrobeItem,
} from '../../content/wardrobe';
import {
  db,
  type DayStatsRow,
  type LearnDatabase,
  type MetaRow,
  type ProgressRow,
} from '../../data/db';
import { TONE_PREFIX } from '../../data/tones';
import { dayKey } from '../../engines/progress/days';
import { computeStreak } from '../../engines/progress/streak';
import { unlockedItems, type RewardInput, type RewardUnit } from '../../engines/rewards/rules';
import { COURSE } from '../learn/courseData';

/**
 * The study buddy's wardrobe and what the learner has earned. Unlocks are
 * worked out from progress each time; only the outfit and the unlocks
 * already shown ("seen") are stored, in `meta`.
 */

export const WARDROBE: Wardrobe = wardrobeSchema.parse(wardrobeJson);

const ITEMS = new Map(WARDROBE.items.map((item) => [item.id, item]));

export const itemOf = (id: string): WardrobeItem | undefined => ITEMS.get(id);

export const OUTFIT_KEY = 'buddy.outfit';
export const SEEN_KEY = 'buddy.seen';

export const DEFAULT_OUTFIT: Outfit = {
  items: { hair: 'hair-short', top: 'top-tee', backdrop: 'backdrop-plain' },
  skin: WARDROBE.skins[1] ?? WARDROBE.skins[0] ?? '#e8b991',
  eyes: WARDROBE.eyes[0] ?? '#3b2a20',
  hair: WARDROBE.hairColours[0] ?? '#1d1a18',
};

export const REWARD_UNITS: readonly RewardUnit[] = COURSE.units.map((unit) => ({
  id: unit.id,
  level: unit.level,
  lessons: unit.lessons.map((lesson) => lesson.id),
}));

export const TEST_PASS: Readonly<Record<string, number>> = Object.fromEntries(
  COURSE.tests.map((test) => [test.id, Math.round(test.pass * 100)]),
);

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
  now: number,
  timeZone?: string,
): RewardInput {
  return {
    progress,
    units: REWARD_UNITS,
    testPass: TEST_PASS,
    tonePairs: tonePairsOf(toneRows),
    reviews: stats.reduce((sum, day) => sum + day.reviews, 0),
    longestStreak: computeStreak(stats, dayKey(now, timeZone)).longest,
  };
}

export async function loadRewardInput(
  database: LearnDatabase,
  now = Date.now(),
): Promise<RewardInput> {
  const [progress, toneRows, stats] = await Promise.all([
    database.progress.toArray(),
    database.meta.where('key').startsWith(TONE_PREFIX).toArray(),
    database.stats.toArray(),
  ]);
  return rewardInput(progress, toneRows, stats, now);
}

/** The stored outfit, or the default one; items no longer earned are taken off. */
export function outfitFrom(value: unknown, unlocked?: ReadonlySet<string>): Outfit {
  const parsed = outfitSchema.safeParse(value);
  const outfit = parsed.success ? parsed.data : DEFAULT_OUTFIT;
  const items: Outfit['items'] = {};
  for (const [slot, id] of Object.entries(outfit.items) as [Slot, string | undefined][]) {
    if (id !== undefined && ITEMS.get(id)?.slot === slot && (!unlocked || unlocked.has(id))) {
      items[slot] = id;
    }
  }
  return { ...outfit, items };
}

export async function saveOutfit(
  database: LearnDatabase,
  outfit: Outfit,
  now = Date.now(),
): Promise<void> {
  await database.meta.put({ key: OUTFIT_KEY, value: outfitSchema.parse(outfit), updatedAt: now });
}

/** Marks unlocks as shown, so the "new for your buddy" note does not come back. */
export async function markSeen(
  database: LearnDatabase,
  ids: Iterable<string>,
  now = Date.now(),
): Promise<void> {
  const row = await database.meta.get(SEEN_KEY);
  const seen = new Set(
    Array.isArray(row?.value)
      ? (row.value as unknown[]).filter((id) => typeof id === 'string')
      : [],
  );
  for (const id of ids) {
    seen.add(id);
  }
  await database.meta.put({ key: SEEN_KEY, value: [...seen].sort(), updatedAt: now });
}

export interface BuddyState {
  input: RewardInput;
  unlocked: ReadonlySet<string>;
  outfit: Outfit;
  /** Earned items not yet shown to the learner (starters never count). */
  fresh: WardrobeItem[];
}

/** Everything the wardrobe and the buddy need, kept live; undefined while loading. */
export function useBuddy(): BuddyState | undefined {
  return useLiveQuery(async () => {
    const database = db();
    const [input, outfitRow, seenRow] = await Promise.all([
      loadRewardInput(database),
      database.meta.get(OUTFIT_KEY),
      database.meta.get(SEEN_KEY),
    ]);
    const unlocked = unlockedItems(WARDROBE.items, input);
    const seen = new Set(Array.isArray(seenRow?.value) ? (seenRow.value as unknown[]) : []);
    return {
      input,
      unlocked,
      outfit: outfitFrom(outfitRow?.value, unlocked),
      fresh: WARDROBE.items.filter(
        (item) => !item.starter && unlocked.has(item.id) && !seen.has(item.id),
      ),
    };
  });
}
