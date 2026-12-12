import { KEY_OF, TABLES, type TableName, type TableRows } from './db';

/** Every table's rows, as in a backup. */
export type Tables = { [T in TableName]: TableRows[T][] };

export function emptyTables(): Tables {
  return {
    cards: [],
    logs: [],
    words: [],
    progress: [],
    stats: [],
    meta: [],
    media: [],
    activity: [],
    notes: [],
  };
}

function keyOf<T extends TableName>(table: T, row: TableRows[T]): string {
  return String(row[KEY_OF[table]]);
}

/** A stable order for rows, so that merging gives the same result either way round. */
function stableString(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : inner,
  );
}

/** The newer of two versions of a row; equal times fall back to a fixed order. */
function newer<R extends { updatedAt: number }>(a: R, b: R): R {
  if (a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? a : b;
  }
  return stableString(a) >= stableString(b) ? a : b;
}

function mergeDay(a: TableRows['stats'], b: TableRows['stats']): TableRows['stats'] {
  const merged: TableRows['stats'] = {
    day: a.day,
    xp: Math.max(a.xp, b.xp),
    reviews: Math.max(a.reviews, b.reviews),
    lessons: Math.max(a.lessons, b.lessons),
    seconds: Math.max(a.seconds, b.seconds),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
  // The easier goal of the two counts, so combining devices never breaks a streak.
  const goals = [a.goal, b.goal].filter((goal): goal is number => goal !== undefined);
  if (goals.length > 0) {
    merged.goal = Math.min(...goals);
  }
  return merged;
}

function mergeTable<T extends TableName>(
  table: T,
  ours: TableRows[T][],
  theirs: TableRows[T][],
): TableRows[T][] {
  const byKey = new Map<string, TableRows[T]>();
  for (const row of [...ours, ...theirs]) {
    const key = keyOf(table, row);
    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, row);
    } else if (table === 'stats') {
      byKey.set(
        key,
        mergeDay(existing as TableRows['stats'], row as TableRows['stats']) as TableRows[T],
      );
    } else {
      byKey.set(key, newer(existing, row));
    }
  }
  return [...byKey.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, r]) => r);
}

/**
 * Combines two devices' data. Per row the newer edit wins; review logs (which
 * are never edited) are simply combined; a day's totals take the larger of
 * each number, since both devices count the same day from zero. The result is
 * the same whichever side is "ours", and merging twice changes nothing.
 */
export function mergeTables(ours: Tables, theirs: Tables): Tables {
  const out = emptyTables();
  for (const table of TABLES) {
    (out as Record<TableName, unknown[]>)[table] = mergeTable(table, ours[table], theirs[table]);
  }
  return out;
}

export interface MergePreview {
  table: TableName;
  added: number;
  updated: number;
}

/** What importing `theirs` would change, table by table, for the confirm screen. */
export function previewMerge(ours: Tables, theirs: Tables): MergePreview[] {
  const merged = mergeTables(ours, theirs);
  return TABLES.map((table) => {
    const before = new Map(
      (ours[table] as TableRows[TableName][]).map((row) => [
        keyOf(table, row as never),
        stableString(row),
      ]),
    );
    let added = 0;
    let updated = 0;
    for (const row of merged[table] as TableRows[TableName][]) {
      const previous = before.get(keyOf(table, row as never));
      if (previous === undefined) {
        added += 1;
      } else if (previous !== stableString(row)) {
        updated += 1;
      }
    }
    return { table, added, updated };
  });
}
