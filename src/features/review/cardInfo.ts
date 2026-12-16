import type { Settings } from '../../app/settings';
import type { SavedWordRow } from '../../data/db';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import type { WordEntry } from '../../engines/dictionary/types';
import type { CardLang } from '../../engines/srs/cards';
import { displayPinyin, readingsFor, type CharReading } from '../words/reading';
import { segment } from '../../engines/dictionary/segment';
import { survivalEntry } from './decks';

/** What a review card shows about its word. */
export interface CardInfo {
  /** The card's key: the simplified form. */
  key: string;
  lang: CardLang;
  /** The word in the learner's script. */
  written: string;
  /** The other script's form, or "" when it is the same. */
  other: string;
  /** The form to read aloud: Hong Kong characters for Cantonese, simplified for Mandarin. */
  spoken: string;
  /** Characters paired with Pinyin (Mandarin) or Jyutping (Cantonese). */
  readings: CharReading[];
  /** Readings joined for screen readers and lists: "gōng zuò", "m4 goi1". */
  romanisation: string;
  meanings: string[];
  hsk: number;
  sentence: string;
  translation: string;
  /** False when nothing is known about the word but its characters. */
  found: boolean;
}

function entryFor(key: string, lang: CardLang, dictionary: Dictionary | null): WordEntry | null {
  if (lang === 'zh-HK') {
    const survival = survivalEntry(key);
    if (survival) {
      return survival;
    }
  }
  return dictionary?.first(key) ?? null;
}

export function cardInfo(
  key: string,
  lang: CardLang,
  dictionary: Dictionary | null,
  saved: SavedWordRow | undefined,
  script: Settings['script'],
): CardInfo {
  const entry = entryFor(key, lang, dictionary);
  const traditional = entry?.traditional ?? key;
  const written = script === 'traditional' ? traditional : key;
  const other = traditional === key ? '' : script === 'traditional' ? key : traditional;
  const kind = lang === 'zh-HK' ? 'jyutping' : 'pinyin';
  let readings = entry ? readingsFor(written, entry, kind) : [];
  // A saved conversation usually spans multiple dictionary entries. Keep
  // each syllable next to its character and let long lines wrap on phones.
  if (!entry && dictionary && saved?.source === 'translator') {
    readings = segment(written, dictionary).flatMap((token) =>
      readingsFor(token.text, token.entry, kind),
    );
  }
  const joined = readings.map((reading) => reading.reading).join(' ');
  if (joined.trim() === '' && saved?.romanisation) {
    readings = [{ text: written, reading: saved.romanisation, tone: 0 }];
  }
  const romanisation =
    readings.length > 0
      ? readings.map((reading) => reading.reading).join(' ')
      : saved?.romanisation
        ? displayPinyin(saved.romanisation)
        : '';
  const meanings =
    saved?.source === 'translator' && saved.gloss
      ? [saved.gloss]
      : entry?.definitions.length
        ? entry.definitions.slice(0, 4)
        : saved?.gloss
          ? saved.gloss.split('; ')
          : [];
  return {
    key,
    lang,
    written,
    other,
    spoken: lang === 'zh-HK' ? traditional : key,
    readings: readings.length > 0 ? readings : [{ text: written, reading: '', tone: 0 }],
    romanisation,
    meanings,
    hsk: entry?.hsk ?? 0,
    sentence: saved?.sentence === key ? '' : (saved?.sentence ?? ''),
    translation: saved?.translation ?? '',
    found: entry !== null || Boolean(saved?.gloss),
  };
}
