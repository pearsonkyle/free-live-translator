import { useLiveQuery } from 'dexie-react-hooks';
import type { JSX } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { db, type NoteRow } from '../../data/db';
import { deleteNote, noteDiagrams, noteMarkdown } from '../../data/notes';
import { PageHeader } from '../../design/controls';
import { download } from '../../lib/download';
import { ReplyText } from '../assistant/ReplyText';
import { useDictionary, valueOf } from '../words/useContent';
import { WordsProvider } from '../words/WordsProvider';
import { DiagramView } from './DiagramView';
import { useNotesMessages } from './messages';
import './notes.css';

function day(time: number): string {
  return new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

function fileName(note: Pick<NoteRow, 'title' | 'createdAt'>): string {
  const slug = note.title
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${new Date(note.createdAt).toISOString().slice(0, 10)}-${slug || 'note'}.md`;
}

function NoteView({ note }: { note: NoteRow }): JSX.Element {
  const t = useNotesMessages();
  const navigate = useNavigate();
  const dictionary = valueOf(useDictionary());
  return (
    <article className="panel note-view stack" aria-labelledby={`title-${note.id}`}>
      <header className="stack tight">
        <h2 id={`title-${note.id}`} className="note-title">
          {note.title}
        </h2>
        <span className="muted small">
          {day(note.createdAt)} · {t.from[note.source]}
        </span>
      </header>
      {note.body && <ReplyText text={note.body} dictionary={dictionary} />}
      {noteDiagrams(note).map((diagram, index) => (
        <DiagramView key={`${diagram.type}${String(index)}`} diagram={diagram} />
      ))}
      <div className="row wrap">
        <button
          type="button"
          className="btn small-btn"
          onClick={() => {
            download(new File([noteMarkdown(note)], fileName(note), { type: 'text/markdown' }));
          }}
        >
          {t.exportOne}
        </button>
        <button
          type="button"
          className="btn ghost small-btn"
          onClick={() => {
            if (window.confirm(t.confirmDelete(note.title))) {
              void deleteNote(db(), note.id).then(() => {
                void navigate('/notes', { replace: true });
              });
            }
          }}
        >
          {t.delete}
        </button>
      </div>
    </article>
  );
}

/** /notes: what the helper explained, kept on this device. */
export default function NotesPage(): JSX.Element {
  const t = useNotesMessages();
  const location = useLocation();
  const notes = useLiveQuery(() => db().notes.orderBy('createdAt').reverse().toArray());
  const id = decodeURIComponent(location.hash.slice(1));
  const open = notes?.find((note) => note.id === id) ?? null;

  const list =
    notes && notes.length > 0 ? (
      <ul className="link-list panel flush notes-list">
        {notes.map((note) => (
          <li key={note.id}>
            <Link
              className="link-row"
              to={`/notes#${encodeURIComponent(note.id)}`}
              aria-current={note.id === open?.id ? 'page' : undefined}
            >
              <span className="stack tight">
                <span className="field-label">{note.title}</span>
                <span className="muted small note-snippet">
                  {day(note.createdAt)}
                  {note.body ? ` · ${note.body.replace(/[#*`]/g, '').slice(0, 90)}` : ''}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <WordsProvider>
      <main className={notes?.length ? 'page split notes-page' : 'page narrow notes-page'}>
        <PageHeader title={t.title} lead={t.lead} />
        <div className="split-main">
          {notes === undefined ? null : open ? (
            <>
              <p className="back-link">
                <Link to="/notes">← {t.back}</Link>
              </p>
              <NoteView note={open} />
            </>
          ) : notes.length === 0 ? (
            <div className="panel empty-state stack tight">
              <p>{t.empty}</p>
              <Link className="btn" to="/me/ai">
                {t.emptyAction}
              </Link>
            </div>
          ) : (
            list
          )}
        </div>
        <div className="split-side">
          {open && list}
          {notes && notes.length > 0 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                const text = notes.map((note) => noteMarkdown(note)).join('\n---\n\n');
                download(
                  new File([text], `notes-${new Date().toISOString().slice(0, 10)}.md`, {
                    type: 'text/markdown',
                  }),
                );
              }}
            >
              {t.exportAll}
            </button>
          )}
        </div>
      </main>
    </WordsProvider>
  );
}
