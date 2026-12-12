import Dexie, { type EntityTable } from 'dexie';

/**
 * Everything the learner does, on this device only (IndexedDB). Every row has
 * `updatedAt` (ms since 1970) so that two devices' backups merge row by row:
 * see merge.ts.
 */

export type CardFace = 'recognise' | 'recall' | 'listen' | 'write' | 'speak';

/** An FSRS card for one word (or character) and one skill. */
export interface CardRow {
  /** `${word}|${face}|${lang}`, see cardId in engines/srs/srs.ts. */
  id: string;
  word: string;
  face: CardFace;
  /** Deck ids this card belongs to, e.g. "hsk1", "saved", "lesson:hsk1-u4". */
  decks: string[];
  /** Language of the word: Mandarin (Simplified) or Cantonese (Hong Kong). */
  lang: 'zh-Hans' | 'zh-HK';
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  /** ts-fsrs State: 0 new, 1 learning, 2 review, 3 relearning. */
  state: number;
  lastReview: number | null;
  suspended: boolean;
  createdAt: number;
  updatedAt: number;
}

/** One answer to one card. Kept so that statistics and streaks can be rebuilt. */
export interface ReviewLogRow {
  id: string;
  cardId: string;
  /** 1 Again, 2 Hard, 3 Good, 4 Easy. */
  rating: number;
  reviewedAt: number;
  /** Where the answer came from: review, lesson, writing, speaking, talk. */
  source: string;
  /** The card's state before the answer (0 means a new word was introduced). */
  state?: number;
  updatedAt: number;
}

/** A word met somewhere (clip, reader, translator) and kept for later. */
export interface SavedWordRow {
  /** The word itself. */
  id: string;
  romanisation: string;
  gloss: string;
  lang: 'zh-Hans' | 'zh-HK';
  /** The sentence it was met in, and its translation. */
  sentence: string;
  translation: string;
  /** Where: "translator", "reader", "clip:<id>", "talk:<id>". */
  source: string;
  /** Seconds into the clip, if it came from one. */
  time: number | null;
  /** inbox: not yet reviewed; review: sent to review; dismissed: known or not wanted. */
  status: 'inbox' | 'review' | 'dismissed';
  savedAt: number;
  updatedAt: number;
}

/** Progress on a lesson, unit, test, story, clip or Talk scenario. */
export interface ProgressRow {
  id: string;
  kind: 'lesson' | 'unit' | 'test' | 'story' | 'clip' | 'scenario' | 'drill';
  status: 'started' | 'done';
  /** Latest score, 0–100, when the activity has one. */
  score: number | null;
  best: number | null;
  attempts: number;
  completedAt: number | null;
  updatedAt: number;
}

/** Totals for one local day. */
export interface DayStatsRow {
  /** YYYY-MM-DD in the learner's time zone on that day. */
  day: string;
  xp: number;
  reviews: number;
  lessons: number;
  seconds: number;
  /** The daily goal in XP when the day was last updated; 0 or missing means no goal. */
  goal?: number;
  updatedAt: number;
}

/** Small named values: unlocked items, equipped items, freezes, placement. */
export interface MetaRow {
  key: string;
  value: unknown;
  updatedAt: number;
}

/** A transcript made from the learner's own media file, kept by fingerprint. */
export interface MediaRow {
  id: string;
  name: string;
  durationSec: number;
  lang: string;
  lines: { start: number; end: number; text: string; translation: string }[];
  /** True if the file itself is stored in the origin private file system. */
  stored: boolean;
  createdAt: number;
  updatedAt: number;
}

/** What an activity was, for "Your habits" and the feed. */
export type ActivityKind =
  | 'lesson'
  | 'story'
  | 'test'
  | 'review'
  | 'clip'
  | 'scenario'
  | 'drill'
  | 'tones'
  | 'speak'
  | 'write'
  | 'reader';

/** How the learner got there: the tab bar, a link, the For you feed, the plan, the assistant. */
export type ActivityEntry = 'tab' | 'link' | 'feed' | 'plan' | 'assistant';

/**
 * One time the learner opened an activity: how long they stayed (visible time
 * only, at most an hour) and whether they finished. Kept on this device to
 * show them their own habits; deleted with "Delete my activity history".
 */
export interface ActivityRow {
  /** `${startedAt}:${kind}:${ref}` */
  id: string;
  kind: ActivityKind;
  /** The lesson, clip, scenario or character; empty when there is none. */
  ref: string;
  startedAt: number;
  seconds: number;
  finished: boolean;
  entry: ActivityEntry;
  /** Answers given and how many were wrong, when the activity has answers. */
  answers: number;
  mistakes: number;
  updatedAt: number;
}

/**
 * A note the learner keeps: written by the assistant (or an MCP client) on
 * request, with diagrams the app draws itself from checked specs.
 */
export interface NoteRow {
  id: string;
  title: string;
  /** Plain text with simple Markdown (headings, lists, bold); never rendered as HTML. */
  body: string;
  /** Checked diagram specs, see ai/diagram.ts. */
  diagrams: unknown[];
  /** Who wrote it: the in-app assistant, an MCP client, or the learner. */
  source: 'assistant' | 'mcp' | 'me';
  createdAt: number;
  updatedAt: number;
}

export const TABLES = [
  'cards',
  'logs',
  'words',
  'progress',
  'stats',
  'meta',
  'media',
  'activity',
  'notes',
] as const;
export type TableName = (typeof TABLES)[number];

export interface TableRows {
  cards: CardRow;
  logs: ReviewLogRow;
  words: SavedWordRow;
  progress: ProgressRow;
  stats: DayStatsRow;
  meta: MetaRow;
  media: MediaRow;
  activity: ActivityRow;
  notes: NoteRow;
}

export class LearnDatabase extends Dexie {
  cards!: EntityTable<CardRow, 'id'>;
  logs!: EntityTable<ReviewLogRow, 'id'>;
  words!: EntityTable<SavedWordRow, 'id'>;
  progress!: EntityTable<ProgressRow, 'id'>;
  stats!: EntityTable<DayStatsRow, 'day'>;
  meta!: EntityTable<MetaRow, 'key'>;
  media!: EntityTable<MediaRow, 'id'>;
  activity!: EntityTable<ActivityRow, 'id'>;
  notes!: EntityTable<NoteRow, 'id'>;

  constructor(name = 'learn') {
    super(name);
    this.version(1).stores({
      cards: 'id, due, word, face, *decks, state, updatedAt',
      logs: 'id, cardId, reviewedAt, source',
      words: 'id, status, savedAt, source',
      progress: 'id, kind, status, completedAt',
      stats: 'day',
      meta: 'key',
      media: 'id, createdAt',
    });
    // 0.29: what the learner opens and finishes, for "Your habits".
    this.version(2).stores({ activity: 'id, startedAt, kind' });
    // 0.30: notes the assistant writes.
    this.version(3).stores({ notes: 'id, createdAt' });
  }
}

let instance: LearnDatabase | null = null;

/** The app's database, opened on first use. */
export function db(): LearnDatabase {
  instance ??= new LearnDatabase();
  return instance;
}

/** For tests: use a fresh database (with fake-indexeddb) instead of the app's. */
export function setDatabase(next: LearnDatabase | null): void {
  instance = next;
}

/** Primary key of each table. */
export const KEY_OF: { [T in TableName]: keyof TableRows[T] } = {
  cards: 'id',
  logs: 'id',
  words: 'id',
  progress: 'id',
  stats: 'day',
  meta: 'key',
  media: 'id',
  activity: 'id',
  notes: 'id',
};
