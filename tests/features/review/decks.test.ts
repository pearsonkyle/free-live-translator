import { describe, expect, it } from 'vitest';
import type { CardRow } from '../../../src/data/db';
import { cardInfo } from '../../../src/features/review/cardInfo';
import {
  deckHealth,
  deckWords,
  defaultDecks,
  freshSpecs,
  parseDecks,
  SURVIVAL,
  survivalEntry,
} from '../../../src/features/review/decks';
import { activeFaces } from '../../../src/features/review/faces';
import { newCardRow, REVIEW } from '../../../src/engines/srs/srs';
import { fixtureDictionary } from '../../engines/fixtures';
import { word } from '../../data/rows';

const dictionary = fixtureDictionary();
const NOW = Date.UTC(2026, 11, 11);

function card(text: string, patch: Partial<CardRow> = {}): CardRow {
  return {
    ...newCardRow({ word: text, face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] }, NOW),
    ...patch,
  };
}

describe('Cantonese survival list', () => {
  it('has a Jyutping syllable for every character and no repeats', () => {
    expect(SURVIVAL.length).toBeGreaterThan(100);
    expect(new Set(SURVIVAL.map((entry) => entry.key)).size).toBe(SURVIVAL.length);
    for (const entry of SURVIVAL) {
      expect(entry.jyutping.split(' ')).toHaveLength(Array.from(entry.traditional).length);
      expect(entry.jyutping).toMatch(/^([a-z]+[1-6])( [a-z]+[1-6])*$/);
      expect(Array.from(entry.key)).toHaveLength(Array.from(entry.traditional).length);
    }
  });

  it('keys words by their simplified form, like the rest of the app', () => {
    expect(survivalEntry('唔该')).toMatchObject({ traditional: '唔該', jyutping: 'm4 goi1' });
    expect(survivalEntry('nothing')).toBeNull();
  });
});

describe('decks', () => {
  it('starts with the decks for the learner’s track', () => {
    expect(defaultDecks('mandarin')).toEqual(['hsk1']);
    expect(defaultDecks('cantonese')).toEqual(['cantonese']);
    expect(defaultDecks('both')).toEqual(['hsk1', 'cantonese']);
    expect(parseDecks(undefined, 'both')).toEqual(['hsk1', 'cantonese']);
    expect(parseDecks(['cantonese', 'nonsense', 'hsk2'], 'mandarin')).toEqual([
      'hsk2',
      'cantonese',
    ]);
  });

  it('lists HSK words by frequency, each once', () => {
    const hsk1 = deckWords('hsk1', dictionary);
    expect(hsk1.slice(0, 3)).toEqual(['我', '在', '中国']);
    expect(hsk1.filter((text) => text === '行')).toHaveLength(1);
    expect(deckWords('hsk2', dictionary)).toEqual(['日', '银行', '咖啡']);
    expect(deckWords('hsk1', null)).toEqual([]);
  });

  it('offers extra skills for known words first, then takes turns between decks', () => {
    const known = card('工作', { state: REVIEW, scheduledDays: 3 });
    const specs = freshSpecs({
      decks: ['hsk2', 'cantonese'],
      dictionary,
      cards: [known],
      faces: ['recognise', 'listen'],
    });
    expect(specs[0]).toEqual({ word: '工作', face: 'listen', lang: 'zh-Hans', decks: ['hsk1'] });
    expect(specs.slice(1, 5).map((spec) => `${spec.word}:${spec.lang}`)).toEqual([
      '日:zh-Hans',
      '你好:zh-HK',
      '银行:zh-Hans',
      '早晨:zh-HK',
    ]);
  });

  it('measures how far along a deck is', () => {
    const cards = [
      card('我', { state: REVIEW, scheduledDays: 30 }),
      card('在', { state: REVIEW, scheduledDays: 3 }),
      card('好', { state: 1 }),
      card('你', { state: 3 }),
      card('她', { suspended: true, state: REVIEW }),
    ];
    expect(deckHealth('hsk1', cards, deckWords('hsk1', dictionary), 'zh-Hans')).toEqual({
      id: 'hsk1',
      total: 13,
      notStarted: 9,
      learning: 1,
      young: 1,
      mature: 1,
      relearning: 1,
    });
    const saved = [
      card('咖啡', { decks: ['saved'] }),
      card('茶', { decks: ['saved'], state: REVIEW }),
    ];
    expect(deckHealth('saved', saved, null, null)).toMatchObject({
      total: 2,
      notStarted: 1,
      young: 1,
    });
  });
});

describe('cardInfo', () => {
  it('keeps word readings aligned inside a saved conversation', () => {
    const phrase = '我们在银行工作。';
    const saved = word(phrase, 1, {
      sentence: phrase,
      source: 'translator',
      gloss: 'We work at a bank.',
    });
    const info = cardInfo(phrase, 'zh-Hans', dictionary, saved, 'simplified');
    expect(info.readings.map((item) => item.text).join('')).toBe(phrase);
    expect(info.romanisation).toContain('yín háng');
    expect(info.sentence).toBe('');
    expect(info.meanings).toEqual([saved.gloss]);
  });
  it('writes the word in the learner’s script with its readings', () => {
    const info = cardInfo('银行', 'zh-Hans', dictionary, undefined, 'traditional');
    expect(info).toMatchObject({
      written: '銀行',
      other: '银行',
      spoken: '银行',
      hsk: 2,
      found: true,
    });
    expect(info.readings.map((reading) => reading.reading)).toEqual(['yín', 'háng']);
    expect(info.romanisation).toBe('yín háng');
  });

  it('uses the Cantonese list and Jyutping for Hong Kong cards', () => {
    const info = cardInfo('唔该', 'zh-HK', dictionary, undefined, 'traditional');
    expect(info).toMatchObject({ written: '唔該', spoken: '唔該', romanisation: 'm4 goi1' });
    expect(info.readings.map((reading) => reading.tone)).toEqual([4, 1]);
  });

  it('falls back on what was saved with the word', () => {
    const saved = word('嘅', 1, { romanisation: 'ge3', gloss: 'possessive particle; of' });
    const info = cardInfo('嘅', 'zh-HK', dictionary, saved, 'simplified');
    expect(info.meanings).toEqual(['possessive particle', 'of']);
    expect(info.romanisation).toBe('ge3');
    expect(cardInfo('嘅', 'zh-HK', dictionary, undefined, 'simplified').found).toBe(false);
  });
});

describe('activeFaces', () => {
  it('keeps listening cards to languages a voice can read', () => {
    const { faces, usable } = activeFaces(
      { faceRecall: true, faceListen: true, faceWrite: true },
      { canSpeak: (language) => language === 'mandarin' },
    );
    expect(faces).toEqual(['recognise', 'recall', 'listen', 'write']);
    expect(usable({ face: 'listen', lang: 'zh-Hans' })).toBe(true);
    expect(usable({ face: 'listen', lang: 'zh-HK' })).toBe(false);
    expect(usable({ face: 'write', lang: 'zh-Hans' })).toBe(true);
    expect(usable({ face: 'speak', lang: 'zh-Hans' })).toBe(false);
  });
});
