import type { CardFace, CardRow } from '../../data/db';

/**
 * The plain parts of spaced review: card ids, states and interval labels. Kept
 * apart from srs.ts so that word lists and the dashboard can use them without
 * loading the scheduler.
 */

/** 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Rating = 1 | 2 | 3 | 4;
export const RATINGS: readonly Rating[] = [1, 2, 3, 4];

export type CardLang = CardRow['lang'];

/** ts-fsrs states. */
export const NEW = 0;
export const LEARNING = 1;
export const REVIEW = 2;
export const RELEARNING = 3;

/** A card's interval at which it counts as mature, as in Anki. */
export const MATURE_DAYS = 21;

const DAY_MS = 86_400_000;

/** One card per word, skill and language: "工作|recognise|zh-Hans". */
export function cardId(word: string, face: CardFace, lang: CardLang): string {
  return `${word}|${face}|${lang}`;
}

export interface CardSpec {
  word: string;
  face: CardFace;
  lang: CardLang;
  decks: readonly string[];
}

export type CardStage = 'new' | 'learning' | 'young' | 'mature' | 'relearning';

/** Where a card is: for deck bars and word underlines. */
export function cardStage(row: CardRow): CardStage {
  switch (row.state) {
    case NEW:
      return 'new';
    case LEARNING:
      return 'learning';
    case RELEARNING:
      return 'relearning';
    default:
      return row.scheduledDays >= MATURE_DAYS ? 'mature' : 'young';
  }
}

/** A word counts as known once one of its cards has left the learning steps. */
export function isKnownCard(row: CardRow): boolean {
  return !row.suspended && row.state === REVIEW;
}

export type IntervalUnit = 'minute' | 'hour' | 'day' | 'month' | 'year';

/** An interval rounded to one unit, e.g. 10 minutes or 3 days, for button labels. */
export function intervalParts(ms: number): { value: number; unit: IntervalUnit } {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) {
    return { value: minutes, unit: 'minute' };
  }
  const hours = Math.round(ms / 3_600_000);
  if (hours < 24) {
    return { value: hours, unit: 'hour' };
  }
  const days = Math.round(ms / DAY_MS);
  if (days < 31) {
    return { value: days, unit: 'day' };
  }
  if (days < 365) {
    return { value: Math.round(days / 30), unit: 'month' };
  }
  return { value: Math.round((days / 365) * 10) / 10, unit: 'year' };
}

/** "10m", "3d", "1.5y" in English; "10分钟", "3天" in Chinese. */
export function formatInterval(ms: number, locale: string): string {
  const { value, unit } = intervalParts(ms);
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'narrow',
    maximumFractionDigits: 1,
  }).format(value);
}
