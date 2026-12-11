import { describe, expect, it } from 'vitest';
import {
  cardId,
  cardStage,
  formatInterval,
  intervalParts,
  isKnownCard,
  newCardRow,
  previewIntervals,
  rateCard,
  retrievability,
  NEW,
  REVIEW,
} from '../../../src/engines/srs/srs';

const NOW = Date.UTC(2026, 11, 11, 10, 0, 0);
const MINUTE = 60_000;
const DAY = 86_400_000;

function fresh() {
  return newCardRow({ word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] }, NOW);
}

describe('cards', () => {
  it('names a card by word, skill and language', () => {
    expect(cardId('茶', 'listen', 'zh-HK')).toBe('茶|listen|zh-HK');
    const card = fresh();
    expect(card.id).toBe('工作|recognise|zh-Hans');
    expect(card.state).toBe(NEW);
    expect(card.due).toBe(NOW);
    expect(card.lastReview).toBeNull();
    expect(cardStage(card)).toBe('new');
  });

  it('keeps deck names once each, sorted', () => {
    const card = newCardRow(
      { word: '茶', face: 'recognise', lang: 'zh-HK', decks: ['saved', 'cantonese', 'saved'] },
      NOW,
    );
    expect(card.decks).toEqual(['cantonese', 'saved']);
  });

  it('schedules a first answer by its rating', () => {
    const again = rateCard(fresh(), 1, NOW, 'review');
    const good = rateCard(fresh(), 3, NOW, 'review');
    const easy = rateCard(fresh(), 4, NOW, 'review');
    expect(again.card.due).toBe(NOW + MINUTE);
    expect(good.card.due).toBe(NOW + 10 * MINUTE);
    expect(easy.card.state).toBe(REVIEW);
    expect(easy.card.due - NOW).toBeGreaterThanOrEqual(DAY);
    expect(good.card.reps).toBe(1);
    expect(good.card.lastReview).toBe(NOW);
    expect(good.card.updatedAt).toBe(NOW);
    expect(good.log).toEqual({
      id: `工作|recognise|zh-Hans@${String(NOW)}`,
      cardId: '工作|recognise|zh-Hans',
      rating: 3,
      reviewedAt: NOW,
      source: 'review',
      state: NEW,
      updatedAt: NOW,
    });
  });

  it('graduates a card through its learning steps', () => {
    let card = fresh();
    let now = NOW;
    for (let i = 0; i < 3 && card.state !== REVIEW; i += 1) {
      card = rateCard(card, 3, now, 'review').card;
      now = card.due;
    }
    expect(card.state).toBe(REVIEW);
    expect(isKnownCard(card)).toBe(true);
    expect(isKnownCard({ ...card, suspended: true })).toBe(false);
    expect(cardStage(card)).toBe('young');
    expect(cardStage({ ...card, scheduledDays: 30 })).toBe('mature');
  });

  it('sends a forgotten card back to relearning', () => {
    let card = rateCard(fresh(), 4, NOW, 'review').card;
    card = rateCard(card, 1, card.due, 'review').card;
    expect(cardStage(card)).toBe('relearning');
    expect(card.lapses).toBe(1);
  });

  it('previews the same intervals the answer then gets', () => {
    const card = rateCard(fresh(), 4, NOW, 'review').card;
    const later = card.due + DAY;
    const preview = previewIntervals(card, later);
    for (const rating of [1, 2, 3, 4] as const) {
      expect(rateCard(card, rating, later, 'review').card.due - later).toBe(preview[rating]);
    }
    expect(preview[1]).toBeLessThan(preview[3]);
    expect(preview[3]).toBeLessThan(preview[4]);
  });

  it('reports how likely a card is remembered', () => {
    expect(retrievability(fresh(), NOW)).toBe(0);
    const card = rateCard(fresh(), 4, NOW, 'review').card;
    const soon = retrievability(card, NOW + DAY);
    const late = retrievability(card, NOW + 60 * DAY);
    expect(soon).toBeGreaterThan(late);
    expect(soon).toBeLessThanOrEqual(1);
  });
});

describe('intervals', () => {
  it('rounds to one unit', () => {
    expect(intervalParts(30_000)).toEqual({ value: 1, unit: 'minute' });
    expect(intervalParts(10 * MINUTE)).toEqual({ value: 10, unit: 'minute' });
    expect(intervalParts(3 * 3_600_000)).toEqual({ value: 3, unit: 'hour' });
    expect(intervalParts(8 * DAY)).toEqual({ value: 8, unit: 'day' });
    expect(intervalParts(90 * DAY)).toEqual({ value: 3, unit: 'month' });
    expect(intervalParts(548 * DAY)).toEqual({ value: 1.5, unit: 'year' });
  });

  it('formats in the interface language', () => {
    expect(formatInterval(10 * MINUTE, 'en')).toBe('10m');
    expect(formatInterval(8 * DAY, 'en')).toBe('8d');
    expect(formatInterval(8 * DAY, 'zh-Hans')).toMatch(/8\s*天/);
  });
});
