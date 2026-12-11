import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating as FsrsRating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { CardRow, ReviewLogRow } from '../../data/db';
import { cardId, NEW, RATINGS, type CardSpec, type Rating } from './cards';

export * from './cards';

/**
 * Spaced review with FSRS (ts-fsrs). Cards are stored as plain rows (see
 * data/db.ts) and turned into ts-fsrs cards only to schedule an answer.
 */

const DAY_MS = 86_400_000;

const GRADES: Record<Rating, Grade> = {
  1: FsrsRating.Again,
  2: FsrsRating.Hard,
  3: FsrsRating.Good,
  4: FsrsRating.Easy,
};

const STATES: readonly State[] = [State.New, State.Learning, State.Review, State.Relearning];

const scheduler = fsrs(
  generatorParameters({ request_retention: 0.9, maximum_interval: 3650, enable_fuzz: true }),
);

/** A card never answered, due now. */
export function newCardRow(spec: CardSpec, now: number): CardRow {
  const empty = createEmptyCard(new Date(now));
  return {
    id: cardId(spec.word, spec.face, spec.lang),
    word: spec.word,
    face: spec.face,
    decks: [...new Set(spec.decks)].sort(),
    lang: spec.lang,
    due: now,
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsedDays: 0,
    scheduledDays: empty.scheduled_days,
    learningSteps: empty.learning_steps,
    reps: empty.reps,
    lapses: empty.lapses,
    state: NEW,
    lastReview: null,
    suspended: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * ts-fsrs works out the days since the last review from `last_review` itself,
 * so the empty card's own elapsed-days field (deprecated in ts-fsrs) is kept.
 */
function toFsrs(row: CardRow): Card {
  const card: Card = {
    ...createEmptyCard(new Date(row.due)),
    stability: row.stability,
    difficulty: row.difficulty,
    scheduled_days: row.scheduledDays,
    learning_steps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: STATES[row.state] ?? State.New,
  };
  if (row.lastReview !== null) {
    card.last_review = new Date(row.lastReview);
  }
  return card;
}

function fromFsrs(row: CardRow, card: Card, now: number): CardRow {
  return {
    ...row,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays:
      row.lastReview === null ? 0 : Math.max(0, Math.round((now - row.lastReview) / DAY_MS)),
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: card.last_review ? card.last_review.getTime() : now,
    updatedAt: now,
  };
}

export interface Answered {
  card: CardRow;
  log: ReviewLogRow;
}

/** Schedules one answer: the card's next state and the log row to keep. */
export function rateCard(row: CardRow, rating: Rating, now: number, source: string): Answered {
  const result = scheduler.next(toFsrs(row), new Date(now), GRADES[rating]);
  return {
    card: fromFsrs(row, result.card, now),
    log: {
      id: `${row.id}@${String(now)}`,
      cardId: row.id,
      rating,
      reviewedAt: now,
      source,
      state: row.state,
      updatedAt: now,
    },
  };
}

/** How long until the card comes back, for each answer: shown on the buttons. */
export function previewIntervals(row: CardRow, now: number): Record<Rating, number> {
  const options = scheduler.repeat(toFsrs(row), new Date(now));
  const out = {} as Record<Rating, number>;
  for (const rating of RATINGS) {
    out[rating] = options[GRADES[rating]].card.due.getTime() - now;
  }
  return out;
}

/** Chance of remembering the card now, 0–1 (0 for a card never answered). */
export function retrievability(row: CardRow, now: number): number {
  if (row.state === NEW) {
    return 0;
  }
  return scheduler.get_retrievability(toFsrs(row), new Date(now), false);
}
