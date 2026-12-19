import { checkDiagram, type Diagram } from '../ai/diagram';
import type { LearnDatabase, NoteRow } from './db';

/** Notes: what the assistant explained, kept to read again later. */

export const MAX_TITLE = 80;
export const MAX_BODY = 6000;
export const MAX_DIAGRAMS = 4;

export interface NewNote {
  title: string;
  body: string;
  diagrams: readonly Diagram[];
  source: NoteRow['source'];
}

export async function saveNote(
  database: LearnDatabase,
  note: NewNote,
  now: number,
  suffix = Math.random().toString(36).slice(2, 7),
): Promise<NoteRow> {
  const row: NoteRow = {
    id: `note-${now.toString(36)}-${suffix}`,
    title: note.title.trim().slice(0, MAX_TITLE) || 'Note',
    body: note.body.trim().slice(0, MAX_BODY),
    diagrams: note.diagrams.slice(0, MAX_DIAGRAMS),
    source: note.source,
    createdAt: now,
    updatedAt: now,
  };
  await database.notes.put(row);
  return row;
}

export async function deleteNote(database: LearnDatabase, id: string): Promise<void> {
  await database.notes.delete(id);
}

/** The diagrams of a stored note that still pass the checks (a backup may hold anything). */
export function noteDiagrams(note: Pick<NoteRow, 'diagrams'>): Diagram[] {
  const out: Diagram[] = [];
  for (const value of note.diagrams) {
    const checked = checkDiagram(value);
    if (checked.ok) {
      out.push(checked.diagram);
    }
  }
  return out;
}

function diagramMarkdown(diagram: Diagram): string {
  switch (diagram.type) {
    case 'breakdown':
      return `*Characters of ${diagram.word}*`;
    case 'tones':
      return `*Tones of ${diagram.text}*`;
    case 'structure': {
      const parts = diagram.parts
        .map((part) => `${part.text} (${part.role}${part.gloss ? `: ${part.gloss}` : ''})`)
        .join(' · ');
      return diagram.translation ? `${parts}\n\n> ${diagram.translation}` : parts;
    }
    case 'table': {
      const cells = (row: readonly string[]): string =>
        `| ${row.map((cell) => cell.replace(/\|/g, '\\|')).join(' | ')} |`;
      return [
        cells(diagram.columns),
        cells(diagram.columns.map(() => '---')),
        ...diagram.rows.map((row) => cells(diagram.columns.map((_, i) => row[i] ?? ''))),
      ].join('\n');
    }
    case 'steps':
      return diagram.items
        .map(
          (item, i) => `${String(i + 1)}. ${item.label}${item.detail ? ` — ${item.detail}` : ''}`,
        )
        .join('\n');
  }
}

/** A note as a Markdown file, diagrams written out as text and tables. */
export function noteMarkdown(note: NoteRow): string {
  const day = new Date(note.createdAt).toISOString().slice(0, 10);
  const parts = [`# ${note.title}`, `_${day}_`, note.body];
  for (const diagram of noteDiagrams(note)) {
    parts.push(diagramMarkdown(diagram));
  }
  return `${parts.filter(Boolean).join('\n\n')}\n`;
}
