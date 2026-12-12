import { describe, expect, it } from 'vitest';
import {
  flashcardFileName,
  parseWordList,
  splitLine,
  toAnkiTsv,
  toPlecoText,
  type FlashcardWord,
} from '../../src/data/flashcards';

const words: FlashcardWord[] = [
  {
    simplified: '工作',
    traditional: '工作',
    pinyin: 'gōng zuò',
    jyutping: 'gung1 zok3',
    gloss: 'work; job',
    sentence: '我在\t公司工作。',
    source: 'reader',
    tags: ['hsk1', 'at work'],
  },
  {
    simplified: '学习',
    traditional: '學習',
    pinyin: 'xué xí',
    jyutping: 'hok6 zaap6',
    gloss: 'to study',
    sentence: '',
    source: 'translator',
    tags: [],
  },
];

describe('Anki export', () => {
  it('writes Anki headers and one clean row per word', () => {
    const lines = toAnkiTsv(words).trimEnd().split('\n');
    expect(lines.slice(0, 4)).toEqual([
      '#separator:tab',
      '#html:false',
      '#columns:Simplified\tTraditional\tPinyin\tJyutping\tMeaning\tSentence\tSource\tTags',
      '#tags column:8',
    ]);
    expect(lines[4]?.split('\t')).toEqual([
      '工作',
      '工作',
      'gōng zuò',
      'gung1 zok3',
      'work; job',
      '我在 公司工作。',
      'reader',
      'hsk1 at_work',
    ]);
  });

  it('reads its own export back', () => {
    expect(parseWordList(toAnkiTsv(words))).toEqual([
      { word: '工作', traditional: '工作', reading: 'gōng zuò', gloss: 'work; job' },
      { word: '学习', traditional: '學習', reading: 'xué xí', gloss: 'to study' },
    ]);
  });
});

describe('Pleco export', () => {
  it('writes a category and simplified[traditional] forms', () => {
    expect(toPlecoText(words, 'Learn Chinese')).toBe(
      '//Learn Chinese\n工作\tgōng zuò\twork; job\n学习[學習]\txué xí\tto study\n',
    );
  });

  it('reads Pleco files back', () => {
    expect(parseWordList('//Chapter 1\n学习[學習]\txue2 xi2\tto study\n喝茶\the1 cha2\t')).toEqual([
      { word: '学习', traditional: '學習', reading: 'xue2 xi2', gloss: 'to study' },
      { word: '喝茶', reading: 'he1 cha2' },
    ]);
  });
});

describe('parseWordList', () => {
  it('reads plain lists, one or many words a line', () => {
    expect(parseWordList('工作\n学习 喝茶、咖啡\n\nhello\n工作')).toEqual([
      { word: '工作' },
      { word: '学习' },
      { word: '喝茶' },
      { word: '咖啡' },
    ]);
  });

  it('reads CSV with quotes and HTML from other Anki decks', () => {
    const csv = '"<b>老板</b>","lǎo bǎn","boss, owner"\n"同事",tóng shì,"colleague"';
    expect(parseWordList(csv)).toEqual([
      { word: '老板', reading: 'lǎo bǎn', gloss: 'boss, owner' },
      { word: '同事', reading: 'tóng shì', gloss: 'colleague' },
    ]);
  });

  it('reads Jyutping and skips rows with no Chinese', () => {
    expect(parseWordList('Front\tBack\n唔該\tm4 goi1\tthank you; please')).toEqual([
      { word: '唔該', reading: 'm4 goi1', gloss: 'thank you; please' },
    ]);
  });

  it('honours an Anki separator header and a byte order mark', () => {
    expect(parseWordList('﻿#separator:semicolon\n上班;shàng bān;to go to work')).toEqual([
      { word: '上班', reading: 'shàng bān', gloss: 'to go to work' },
    ]);
  });
});

describe('helpers', () => {
  it('splits quoted CSV fields', () => {
    expect(splitLine('a,"b,c","d ""e"""', ',')).toEqual(['a', 'b,c', 'd "e"']);
  });

  it('names export files by date', () => {
    expect(flashcardFileName('pleco', new Date(Date.UTC(2026, 11, 11)))).toBe(
      'chinese-words-pleco-2026-12-11.txt',
    );
  });
});
