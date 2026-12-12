import { cardId, NEW, rateCard, type CardLang, type Rating } from '../engines/srs/srs';
import type { CardRow, LearnDatabase, ProgressRow } from './db';
import { recordDay } from './stats';

/**
 * Saving a character written on the writing page: its best score, the day's
 * XP and minutes, and, for writing from memory, the character's "write"
 * review card when it is due (tracing or guided writing does not test
 * recall, so it leaves the schedule alone).
 */

export interface WritingInput {
  /** The character, Simplified form. */
  char: string;
  lang: CardLang;
  /** 0–100. */
  score: number;
  rating: Rating;
  fromMemory: boolean;
  xp: number;
  seconds: number;
  goal: number;
  now: number;
  timeZone?: string;
}

export const writingProgressId = (char: string): string => `write:${char}`;

export async function saveWriting(
  database: LearnDatabase,
  input: WritingInput,
): Promise<{ progress: ProgressRow; card: CardRow | null }> {
  return database.transaction(
    'rw',
    [database.cards, database.logs, database.stats, database.progress],
    async () => {
      let card: CardRow | null = null;
      if (input.fromMemory) {
        const existing = await database.cards.get(cardId(input.char, 'write', input.lang));
        if (
          existing &&
          !existing.suspended &&
          (existing.state === NEW || existing.due <= input.now)
        ) {
          const answered = rateCard(existing, input.rating, input.now, 'write');
          await database.cards.put(answered.card);
          await database.logs.put(answered.log);
          card = answered.card;
        }
      }
      const id = writingProgressId(input.char);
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
      return { progress, card };
    },
  );
}
