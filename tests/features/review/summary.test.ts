import { describe, expect, it } from 'vitest';
import { summarise } from '../../../src/features/progress/summary';
import { newCardRow, rateCard } from '../../../src/engines/srs/srs';
import { day } from '../../data/rows';

const NOW = Date.UTC(2026, 11, 11, 12);
const DAY = 86_400_000;

describe('summarise', () => {
  it('counts known words and characters, minutes, XP and the forecast', () => {
    const known = rateCard(
      newCardRow(
        { word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] },
        NOW - 3 * DAY,
      ),
      4,
      NOW - 3 * DAY,
      'review',
    ).card;
    const learning = rateCard(
      newCardRow({ word: '茶', face: 'recognise', lang: 'zh-HK', decks: ['cantonese'] }, NOW),
      3,
      NOW,
      'review',
    ).card;
    const fresh = newCardRow({ word: '老板', face: 'recognise', lang: 'zh-Hans', decks: [] }, NOW);
    const summary = summarise(
      [known, learning, fresh],
      [
        day('2026-12-10', { xp: 20, reviews: 20, seconds: 600, goal: 10 }),
        day('2026-12-11', { xp: 5, reviews: 5, seconds: 90, goal: 10 }),
      ],
      NOW,
      14,
      'UTC',
    );
    expect(summary).toMatchObject({
      wordsKnown: 1,
      charsKnown: 2,
      minutes: 12,
      studyDays: 2,
      totalXp: 25,
      xpToday: 5,
    });
    expect(summary.streak).toMatchObject({ current: 1, todayMet: false });
    expect(summary.known['zh-Hans'].has('工作')).toBe(true);
    expect(summary.forecast.reduce((sum, count) => sum + count, 0)).toBe(2);
    expect(summary.forecast[0]).toBe(1);
    expect(summary.heat.get('2026-12-10')).toEqual({ xp: 20 });
  });
});
