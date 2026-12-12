import { z } from 'zod';
import { knownSettings, type Settings } from '../app/settings';
import { TABLES, type LearnDatabase, type TableName } from './db';
import { emptyTables, mergeTables, type Tables } from './merge';

/**
 * Backups: the whole learning record as one JSON document, gzip-compressed
 * when the browser can. Used for backup files, Web Share and QR transfer.
 */

export const BACKUP_APP = 'free-live-translator';
export const BACKUP_VERSION = 1;

const updated = { updatedAt: z.number() };

const rowSchemas = {
  cards: z.looseObject({
    id: z.string(),
    word: z.string(),
    face: z.enum(['recognise', 'recall', 'listen', 'write', 'speak']),
    decks: z.array(z.string()),
    lang: z.enum(['zh-Hans', 'zh-HK']),
    due: z.number(),
    stability: z.number(),
    difficulty: z.number(),
    elapsedDays: z.number(),
    scheduledDays: z.number(),
    learningSteps: z.number(),
    reps: z.number(),
    lapses: z.number(),
    state: z.number(),
    lastReview: z.number().nullable(),
    suspended: z.boolean(),
    createdAt: z.number(),
    ...updated,
  }),
  logs: z.looseObject({
    id: z.string(),
    cardId: z.string(),
    rating: z.number(),
    reviewedAt: z.number(),
    source: z.string(),
    state: z.number().optional(),
    ...updated,
  }),
  words: z.looseObject({
    id: z.string(),
    romanisation: z.string(),
    gloss: z.string(),
    lang: z.enum(['zh-Hans', 'zh-HK']),
    sentence: z.string(),
    translation: z.string(),
    source: z.string(),
    time: z.number().nullable(),
    status: z.enum(['inbox', 'review', 'dismissed']),
    savedAt: z.number(),
    ...updated,
  }),
  progress: z.looseObject({
    id: z.string(),
    kind: z.enum(['lesson', 'unit', 'test', 'story', 'clip', 'scenario', 'drill']),
    status: z.enum(['started', 'done']),
    score: z.number().nullable(),
    best: z.number().nullable(),
    attempts: z.number(),
    completedAt: z.number().nullable(),
    ...updated,
  }),
  stats: z.looseObject({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    xp: z.number(),
    reviews: z.number(),
    lessons: z.number(),
    seconds: z.number(),
    goal: z.number().optional(),
    ...updated,
  }),
  meta: z.looseObject({ key: z.string(), value: z.unknown(), ...updated }),
  media: z.looseObject({
    id: z.string(),
    name: z.string(),
    durationSec: z.number(),
    lang: z.string(),
    lines: z.array(
      z.object({ start: z.number(), end: z.number(), text: z.string(), translation: z.string() }),
    ),
    stored: z.boolean(),
    createdAt: z.number(),
    ...updated,
  }),
  activity: z.looseObject({
    id: z.string(),
    kind: z.enum([
      'lesson',
      'story',
      'test',
      'review',
      'clip',
      'scenario',
      'drill',
      'tones',
      'speak',
      'write',
      'reader',
    ]),
    ref: z.string(),
    startedAt: z.number(),
    seconds: z.number(),
    finished: z.boolean(),
    entry: z.enum(['tab', 'link', 'feed', 'plan', 'assistant']),
    answers: z.number(),
    mistakes: z.number(),
    ...updated,
  }),
  notes: z.looseObject({
    id: z.string(),
    title: z.string(),
    body: z.string(),
    // Each diagram is checked again when it is drawn.
    diagrams: z.array(z.unknown()),
    source: z.enum(['assistant', 'mcp', 'me']),
    createdAt: z.number(),
    ...updated,
  }),
} satisfies Record<TableName, z.ZodType>;

export const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  // Settings from another version may differ: keep the ones this version knows.
  settings: z.unknown().transform(knownSettings).optional(),
  tables: z.object({
    cards: z.array(rowSchemas.cards).default([]),
    logs: z.array(rowSchemas.logs).default([]),
    words: z.array(rowSchemas.words).default([]),
    progress: z.array(rowSchemas.progress).default([]),
    stats: z.array(rowSchemas.stats).default([]),
    meta: z.array(rowSchemas.meta).default([]),
    media: z.array(rowSchemas.media).default([]),
    activity: z.array(rowSchemas.activity).default([]),
    notes: z.array(rowSchemas.notes).default([]),
  }),
});

export interface Backup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  settings?: Partial<Settings> | undefined;
  tables: Tables;
}

/** Reads every table. */
export async function readTables(database: LearnDatabase): Promise<Tables> {
  const tables = emptyTables();
  await database.transaction('r', TABLES as unknown as string[], async () => {
    for (const name of TABLES) {
      (tables as Record<TableName, unknown[]>)[name] = await database.table(name).toArray();
    }
  });
  return tables;
}

export async function createBackup(
  database: LearnDatabase,
  settings: Settings,
  now = Date.now(),
): Promise<Backup> {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now,
    settings,
    tables: await readTables(database),
  };
}

/** Checks a backup document; throws with a readable message if it is not one. */
export function parseBackup(value: unknown): Backup {
  const result = backupSchema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? `${first.path.join('.')}: ${first.message}` : 'unknown problem';
    throw new Error(`This is not a Free Live Translator backup (${where}).`);
  }
  return result.data as Backup;
}

/** Writes merged data: the device's own rows and the backup's, newer edits winning. */
export async function mergeBackup(database: LearnDatabase, backup: Backup): Promise<Tables> {
  const ours = await readTables(database);
  const merged = mergeTables(ours, backup.tables);
  await database.transaction('rw', TABLES as unknown as string[], async () => {
    for (const name of TABLES) {
      await database.table(name).bulkPut(merged[name]);
    }
  });
  return merged;
}

const GZIP_MAGIC = [0x1f, 0x8b];

async function pipeThrough(bytes: Uint8Array, stream: GenericTransformStream): Promise<Uint8Array> {
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  return new Uint8Array(await new Response(input.pipeThrough(stream)).arrayBuffer());
}

/** The backup as bytes: gzip if the browser can compress, plain JSON otherwise. */
export async function encodeBackup(backup: Backup): Promise<Uint8Array> {
  const json = new TextEncoder().encode(JSON.stringify(backup));
  if (typeof CompressionStream === 'undefined') {
    return json;
  }
  return pipeThrough(json, new CompressionStream('gzip'));
}

/** Reads backup bytes, compressed or not. */
export async function decodeBackup(bytes: Uint8Array): Promise<Backup> {
  let json = bytes;
  if (bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1]) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot open compressed backups.');
    }
    json = await pipeThrough(bytes, new DecompressionStream('gzip'));
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(json));
  } catch {
    throw new Error('This file is not a backup (it is not JSON).');
  }
  return parseBackup(value);
}

/** File name for a backup made now, e.g. learn-chinese-2026-12-11.json.gz. */
export function backupFileName(now: Date, compressed: boolean): string {
  const day = now.toISOString().slice(0, 10);
  return `learn-chinese-${day}.json${compressed ? '.gz' : ''}`;
}
