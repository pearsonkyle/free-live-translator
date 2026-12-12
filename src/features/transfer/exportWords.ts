import type { CardRow, SavedWordRow } from '../../data/db';
import type { FlashcardWord } from '../../data/flashcards';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { survivalEntry } from '../review/decks';
import { displayPinyin } from '../words/reading';

/** Most words one import adds, so a pasted book does not flood review. */
export const IMPORT_LIMIT = 2000;

/** The words in review, once each per language, with what is known about them. */
export function exportWords(
  cards: readonly CardRow[],
  saved: ReadonlyMap<string, SavedWordRow>,
  dictionary: Dictionary | null,
): FlashcardWord[] {
  const seen = new Set<string>();
  const out: FlashcardWord[] = [];
  const ordered = [...cards].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  for (const card of ordered) {
    const key = `${card.word}|${card.lang}`;
    if (card.suspended || seen.has(key)) {
      continue;
    }
    seen.add(key);
    const entry =
      (card.lang === 'zh-HK' ? survivalEntry(card.word) : null) ??
      dictionary?.first(card.word) ??
      null;
    const row = saved.get(card.word);
    out.push({
      simplified: card.word,
      traditional: entry?.traditional ?? card.word,
      pinyin: entry?.pinyin
        ? displayPinyin(entry.pinyin)
        : card.lang === 'zh-Hans'
          ? (row?.romanisation ?? '')
          : '',
      jyutping: entry?.jyutping ?? (card.lang === 'zh-HK' ? (row?.romanisation ?? '') : ''),
      gloss: entry ? entry.definitions.slice(0, 3).join('; ') : (row?.gloss ?? ''),
      sentence: row?.sentence ?? '',
      source: row?.source ?? card.decks[0] ?? '',
      tags: [...card.decks, card.lang === 'zh-HK' ? 'cantonese' : 'mandarin'],
    });
  }
  return out;
}
