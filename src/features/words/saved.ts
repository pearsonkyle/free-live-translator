import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db, type CardRow, type SavedWordRow } from '../../data/db';
import { isKnownCard } from '../../engines/srs/cards';

/** How far along a word is, for underlines and suggestions. */
export type WordStatus = 'learning' | 'known';

export interface SaveRequest {
  word: string;
  romanisation: string;
  gloss: string;
  lang: SavedWordRow['lang'];
  sentence?: string | undefined;
  translation?: string | undefined;
  source: string;
  time?: number | undefined;
}

/** Saved words by word; a word unsaved again is kept as "dismissed" so that backups merge. */
export function useSavedWords(): ReadonlyMap<string, SavedWordRow> | undefined {
  return useLiveQuery(async () => {
    const rows = await db().words.toArray();
    return new Map(rows.map((row) => [row.id, row]));
  });
}

/** Every review card, kept up to date. */
export function useCards(): readonly CardRow[] | undefined {
  return useLiveQuery(() => db().cards.toArray());
}

/**
 * Statuses for underlining: a word is known once one of its review cards has
 * left the learning steps, and being learned while it is saved or in review.
 * Words are keyed by their simplified form, as cards and saved words are.
 */
export function statusesOf(
  saved: ReadonlyMap<string, SavedWordRow> | undefined,
  cards: readonly CardRow[] = [],
): ReadonlyMap<string, WordStatus> {
  const out = new Map<string, WordStatus>();
  for (const [word, row] of saved ?? []) {
    if (row.status !== 'dismissed') {
      out.set(word, 'learning');
    }
  }
  for (const card of cards) {
    if (card.suspended) {
      continue;
    }
    if (isKnownCard(card)) {
      out.set(card.word, 'known');
    } else if (!out.has(card.word)) {
      out.set(card.word, 'learning');
    }
  }
  return out;
}

/** Statuses from saved words and review cards together. */
export function useWordStatuses(): ReadonlyMap<string, WordStatus> {
  const saved = useSavedWords();
  const cards = useCards();
  return useMemo(() => statusesOf(saved, cards), [saved, cards]);
}

export function isSaved(row: SavedWordRow | undefined): boolean {
  return row !== undefined && row.status !== 'dismissed';
}

export async function saveWord(request: SaveRequest, now = Date.now()): Promise<void> {
  const existing = await db().words.get(request.word);
  await db().words.put({
    id: request.word,
    romanisation: request.romanisation,
    gloss: request.gloss,
    lang: request.lang,
    sentence: request.sentence ?? existing?.sentence ?? '',
    translation: request.translation ?? existing?.translation ?? '',
    source: request.source,
    time: request.time ?? null,
    status: existing?.status === 'review' ? 'review' : 'inbox',
    savedAt: existing && existing.status !== 'dismissed' ? existing.savedAt : now,
    updatedAt: now,
  });
}

export async function unsaveWord(word: string, now = Date.now()): Promise<void> {
  const existing = await db().words.get(word);
  if (existing) {
    await db().words.put({ ...existing, status: 'dismissed', updatedAt: now });
  }
}

/** Saved words waiting in the inbox ("My words"), newest first. */
export function inboxWords(saved: ReadonlyMap<string, SavedWordRow> | undefined): SavedWordRow[] {
  return [...(saved?.values() ?? [])]
    .filter((row) => row.status === 'inbox')
    .sort((a, b) => b.savedAt - a.savedAt || (a.id < b.id ? -1 : 1));
}
