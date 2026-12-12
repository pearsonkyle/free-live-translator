import type { CardRow, DayStatsRow } from '../../data/db';
import { addDays, dayKey, daysBetween } from '../../engines/progress/days';
import { computeStreak, type Streak } from '../../engines/progress/streak';
import { isKnownCard, NEW, type CardLang } from '../../engines/srs/cards';
import type { HeatDay } from '../../design/charts';

/** Everything the progress dashboard shows, worked out from cards and study days. */
export interface ProgressSummary {
  wordsKnown: number;
  charsKnown: number;
  minutes: number;
  studyDays: number;
  totalXp: number;
  xpToday: number;
  streak: Streak;
  /** Cards due on each of the next days; today includes anything overdue. */
  forecast: number[];
  heat: Map<string, HeatDay>;
  /** Known words by language, for coverage meters. */
  known: Record<CardLang, Set<string>>;
}

const HAN = /\p{Script=Han}/u;

export function summarise(
  cards: readonly CardRow[],
  stats: readonly DayStatsRow[],
  now: number,
  forecastDays = 14,
  timeZone?: string,
): ProgressSummary {
  const today = dayKey(now, timeZone);
  const known: Record<CardLang, Set<string>> = { 'zh-Hans': new Set(), 'zh-HK': new Set() };
  const forecast = new Array<number>(forecastDays).fill(0);
  for (const card of cards) {
    if (isKnownCard(card)) {
      known[card.lang].add(card.word);
    }
    if (card.suspended || card.state === NEW) {
      continue;
    }
    const index = Math.max(0, daysBetween(today, dayKey(card.due, timeZone)));
    if (index < forecastDays) {
      forecast[index] = (forecast[index] ?? 0) + 1;
    }
  }
  const words = new Set([...known['zh-Hans'], ...known['zh-HK']]);
  const chars = new Set<string>();
  for (const word of words) {
    for (const char of Array.from(word)) {
      if (HAN.test(char)) {
        chars.add(char);
      }
    }
  }
  const streak = computeStreak(stats, today);
  const heat = new Map<string, HeatDay>();
  let seconds = 0;
  let totalXp = 0;
  let studyDays = 0;
  for (const day of stats) {
    seconds += day.seconds;
    totalXp += day.xp;
    if (day.xp > 0 || day.reviews > 0 || day.lessons > 0) {
      studyDays += 1;
      heat.set(day.day, { xp: day.xp });
    }
  }
  for (const day of streak.frozen) {
    heat.set(day, { xp: 0, frozen: true });
  }
  return {
    wordsKnown: words.size,
    charsKnown: chars.size,
    minutes: Math.round(seconds / 60),
    studyDays,
    totalXp,
    xpToday: stats.find((day) => day.day === today)?.xp ?? 0,
    streak,
    forecast,
    heat,
    known,
  };
}

/** The days shown in a forecast, from today. */
export function forecastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i));
}
