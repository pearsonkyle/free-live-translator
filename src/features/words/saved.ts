import { useLiveQuery } from 'dexie-react-hooks';
import { db, type SavedWordRow } from '../../data/db';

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

/** Statuses for underlining: saved words are being learned. Review cards add "known" later. */
export function statusesOf(
  saved: ReadonlyMap<string, SavedWordRow> | undefined,
): ReadonlyMap<string, WordStatus> {
  const out = new Map<string, WordStatus>();
  for (const [word, row] of saved ?? []) {
    if (row.status !== 'dismissed') {
      out.set(word, 'learning');
    }
  }
  return out;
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
