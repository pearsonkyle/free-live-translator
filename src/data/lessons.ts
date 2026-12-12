import { cardId, newCardRow, NEW, rateCard, type CardLang, type Rating } from '../engines/srs/srs';
import type { LearnDatabase, ProgressRow } from './db';
import { recordDay } from './stats';

/**
 * Saving a finished lesson, story or test: its progress, the words it taught
 * as review cards, and the day's XP, minutes and lessons, all together.
 */

export interface WordResult {
  /** The card key: the Simplified form. */
  key: string;
  lang: CardLang;
  rating: Rating;
}

export interface FinishInput {
  /** The progress id: "lesson:hsk1-u4-l1", "story:…", "test:…". */
  id: string;
  kind: ProgressRow['kind'];
  /** 0–100. */
  score: number;
  xp: number;
  seconds: number;
  words: readonly WordResult[];
  /** The deck the new cards join. */
  deck: string;
  /** Logged as the source of each answer: "lesson:hsk1-u4-l1". */
  source: string;
  /** Counts as a lesson in the day's totals. */
  countsAsLesson: boolean;
  goal: number;
  now: number;
  timeZone?: string;
}

export interface Finished {
  progress: ProgressRow;
  /** Cards created or first answered here. */
  cards: number;
}

export async function finishActivity(
  database: LearnDatabase,
  input: FinishInput,
): Promise<Finished> {
  return database.transaction(
    'rw',
    [database.cards, database.logs, database.stats, database.progress],
    async () => {
      let cards = 0;
      for (const [i, word] of input.words.entries()) {
        const id = cardId(word.key, 'recognise', word.lang);
        const existing = await database.cards.get(id);
        // A card already being reviewed keeps its schedule; the lesson only starts new ones.
        if (existing && existing.state !== NEW) {
          continue;
        }
        const start =
          existing ??
          newCardRow(
            { word: word.key, face: 'recognise', lang: word.lang, decks: [input.deck] },
            input.now,
          );
        const decks = [...new Set([...start.decks, input.deck])].sort();
        // A millisecond apart, so each answer has its own log id and order.
        const { card, log } = rateCard(
          { ...start, decks, suspended: false },
          word.rating,
          input.now + i,
          input.source,
        );
        await database.cards.put(card);
        await database.logs.put(log);
        cards += 1;
      }
      const before = await database.progress.get(input.id);
      const progress: ProgressRow = {
        id: input.id,
        kind: input.kind,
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
        { xp: input.xp, lessons: input.countsAsLesson ? 1 : 0, seconds: input.seconds },
        {
          goal: input.goal,
          now: input.now,
          ...(input.timeZone === undefined ? {} : { timeZone: input.timeZone }),
        },
      );
      return { progress, cards };
    },
  );
}

/** Seconds spent on an activity, capped at an hour so a tab left open does not count. */
export function activitySeconds(startedAt: number, now: number): number {
  return Math.max(0, Math.min(3600, Math.round((now - startedAt) / 1000)));
}

/** Where the course starts for this learner: set by onboarding or the placement test. */
export const START_KEY = 'learn.start';
