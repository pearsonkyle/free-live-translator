import { dayKey } from '../engines/progress/days';
import { XP } from '../engines/progress/streak';
import type { QueueItem } from '../engines/srs/queue';
import {
  cardId,
  newCardRow,
  rateCard,
  type CardLang,
  type CardSpec,
  type Rating,
} from '../engines/srs/srs';
import type { CardFace, CardRow, LearnDatabase } from './db';
import { recordDay } from './stats';

/** Everything needed to take an answer back. */
export interface Undo {
  /** The card as it was, or null when the answer created it. */
  before: CardRow | null;
  after: CardRow;
  logId: string;
  day: string;
  xp: number;
  seconds: number;
}

export interface AnswerInput {
  item: QueueItem;
  rating: Rating;
  now: number;
  /** Where the answer was given: "review", "lesson", … */
  source: string;
  /** Time spent on the card, already capped (see secondsSpent). */
  seconds: number;
  /** The daily goal in force (0 for none). */
  goal: number;
  timeZone?: string;
}

/** Saves one answer: the rescheduled card, its log and the day's totals, together. */
export async function answerCard(database: LearnDatabase, input: AnswerInput): Promise<Undo> {
  return database.transaction('rw', database.cards, database.logs, database.stats, async () => {
    const existing = await database.cards.get(cardIdOf(input.item));
    const known = existing ?? (input.item.kind === 'card' ? input.item.card : null);
    const start = known ?? newCardRow(specOf(input.item), input.now);
    const { card, log } = rateCard(start, input.rating, input.now, input.source);
    await database.cards.put(card);
    await database.logs.put(log);
    const day = dayKey(input.now, input.timeZone);
    await recordDay(
      database,
      { xp: XP.review, reviews: 1, seconds: input.seconds },
      { goal: input.goal, now: input.now, day },
    );
    return {
      before: known,
      after: card,
      logId: log.id,
      day,
      xp: XP.review,
      seconds: input.seconds,
    };
  });
}

function specOf(item: QueueItem): CardSpec {
  return item.kind === 'new'
    ? item.spec
    : { word: item.card.word, face: item.card.face, lang: item.card.lang, decks: item.card.decks };
}

function cardIdOf(item: QueueItem): string {
  return item.kind === 'card'
    ? item.card.id
    : cardId(item.spec.word, item.spec.face, item.spec.lang);
}

/** Takes the last answer back. */
export async function undoAnswer(
  database: LearnDatabase,
  undo: Undo,
  goal: number,
  now: number,
): Promise<void> {
  await database.transaction('rw', database.cards, database.logs, database.stats, async () => {
    if (undo.before) {
      await database.cards.put({ ...undo.before, updatedAt: now });
    } else {
      await database.cards.delete(undo.after.id);
    }
    await database.logs.delete(undo.logId);
    await recordDay(
      database,
      { xp: -undo.xp, reviews: -1, seconds: -undo.seconds },
      { goal, now, day: undo.day },
    );
  });
}

export interface AddRequest {
  word: string;
  lang: CardLang;
  decks: readonly string[];
  faces?: readonly CardFace[];
}

/**
 * Puts words into review: a new card for each face not carded yet, and
 * suspended cards back in play. Saved words move from the inbox to review.
 * Returns how many cards were added or brought back.
 */
export async function addToReview(
  database: LearnDatabase,
  requests: readonly AddRequest[],
  now: number,
): Promise<number> {
  return database.transaction('rw', database.cards, database.words, async () => {
    let changed = 0;
    for (const request of requests) {
      for (const face of request.faces ?? ['recognise']) {
        const id = cardId(request.word, face, request.lang);
        const existing = await database.cards.get(id);
        if (!existing) {
          await database.cards.put(newCardRow({ ...request, face }, now + changed));
          changed += 1;
        } else {
          const decks = [...new Set([...existing.decks, ...request.decks])].sort();
          if (existing.suspended || decks.length !== existing.decks.length) {
            await database.cards.put({ ...existing, decks, suspended: false, updatedAt: now });
            changed += existing.suspended ? 1 : 0;
          }
        }
      }
      const saved = await database.words.get(request.word);
      if (saved && saved.status !== 'review') {
        await database.words.put({ ...saved, status: 'review', updatedAt: now });
      }
    }
    return changed;
  });
}

/** Stops reviewing a word (every face, in one language). It can be added again later. */
export async function suspendWord(
  database: LearnDatabase,
  word: string,
  lang: CardLang,
  now: number,
): Promise<void> {
  await database.transaction('rw', database.cards, async () => {
    const cards = await database.cards.where('word').equals(word).toArray();
    for (const card of cards) {
      if (card.lang === lang && !card.suspended) {
        await database.cards.put({ ...card, suspended: true, updatedAt: now });
      }
    }
  });
}

/**
 * Words whose first answer in Review was today: they count against the day's
 * new-word limit. Words met in lessons or the placement test do not.
 */
export async function newToday(
  database: LearnDatabase,
  now: number,
  timeZone?: string,
): Promise<number> {
  const today = dayKey(now, timeZone);
  const since = now - 36 * 3_600_000;
  const logs = await database.logs.where('reviewedAt').aboveOrEqual(since).toArray();
  return logs.filter(
    (log) =>
      log.state === 0 && log.source === 'review' && dayKey(log.reviewedAt, timeZone) === today,
  ).length;
}
