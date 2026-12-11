import type { LearnDatabase, MetaRow } from './db';
import { recordDay } from './stats';

/**
 * Tone practice results. Each attempt is its own small row in `meta`
 * (`tones:<lang>:<time>`), so two devices' backups merge without losing
 * any; the tone confusion grid adds them up.
 */

export type ToneLang = 'zh-Hans' | 'zh-HK';

export const TONE_PREFIX = 'tones:';

export interface ToneAttempt {
  lang: ToneLang;
  /** [tone asked for, tone it sounded like] for each syllable heard. */
  pairs: readonly (readonly [number, number])[];
  xp: number;
  seconds: number;
  goal: number;
  now: number;
  timeZone?: string;
}

export async function saveToneAttempt(database: LearnDatabase, input: ToneAttempt): Promise<void> {
  await database.transaction('rw', [database.meta, database.stats], async () => {
    if (input.pairs.length > 0) {
      const suffix = Math.random().toString(36).slice(2, 6);
      await database.meta.put({
        key: `${TONE_PREFIX}${input.lang}:${String(input.now)}:${suffix}`,
        value: { pairs: input.pairs.map(([said, heard]) => [said, heard]) },
        updatedAt: input.now,
      });
    }
    await recordDay(
      database,
      { xp: input.xp, seconds: input.seconds },
      {
        goal: input.goal,
        now: input.now,
        ...(input.timeZone === undefined ? {} : { timeZone: input.timeZone }),
      },
    );
  });
}

export interface ToneConfusion {
  /** The tones in the grid, in order. */
  tones: number[];
  /** counts[said][heard], indexed like `tones`. */
  counts: number[][];
  right: number;
  total: number;
}

const TONES: Record<ToneLang, number[]> = {
  'zh-Hans': [1, 2, 3, 4],
  'zh-HK': [1, 2, 3, 4, 5, 6],
};

function pairsOf(value: unknown): [number, number][] {
  if (typeof value !== 'object' || value === null || !('pairs' in value)) {
    return [];
  }
  const pairs = value.pairs;
  if (!Array.isArray(pairs)) {
    return [];
  }
  return pairs.flatMap((pair: unknown) =>
    Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number'
      ? [[pair[0], pair[1]] as [number, number]]
      : [],
  );
}

/** Adds up the saved attempts for one language into a grid of said × heard. */
export function toneConfusion(rows: readonly MetaRow[], lang: ToneLang): ToneConfusion {
  const tones = TONES[lang];
  const counts = tones.map(() => tones.map(() => 0));
  let right = 0;
  let total = 0;
  const prefix = `${TONE_PREFIX}${lang}:`;
  for (const row of rows) {
    if (!row.key.startsWith(prefix)) {
      continue;
    }
    for (const [said, heard] of pairsOf(row.value)) {
      const i = tones.indexOf(said);
      const j = tones.indexOf(heard);
      const cells = counts[i];
      if (i < 0 || j < 0 || !cells) {
        continue;
      }
      cells[j] = (cells[j] ?? 0) + 1;
      total += 1;
      if (i === j) {
        right += 1;
      }
    }
  }
  return { tones, counts, right, total };
}
