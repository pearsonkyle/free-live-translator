import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useRef, useState, type JSX } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { checkFound } from '../../ai/facts';
import { useAiMessages } from '../../ai/messages';
import { db } from '../../data/db';
import { noteDiagrams } from '../../data/notes';
import { useLocale } from '../../i18n/context';
import { DiagramView } from '../notes/DiagramView';
import '../notes/notes.css';
import { useDictionary, valueOf } from '../words/useContent';
import { WordsProvider } from '../words/WordsProvider';
import { useAssistantMessages } from './messages';
import { Playground } from './Playground';
import { PracticeCard } from './PracticeCard';
import { ReplyText } from './ReplyText';
import { type AssistantItem, useAssistant } from './store';
import { useAssistantUi } from './ui';
import './assistant.css';

const NARROW = 720;

/** The diagrams of a note the helper just saved, drawn in the chat. */
function NoteDiagrams({ id }: { id: string }): JSX.Element | null {
  const note = useLiveQuery(() => db().notes.get(id), [id]);
  if (!note) {
    return null;
  }
  return (
    <div className="stack tight">
      {noteDiagrams(note).map((diagram, index) => (
        <DiagramView key={`${diagram.type}${String(index)}`} diagram={diagram} />
      ))}
    </div>
  );
}

function ActionItem({ item }: { item: Extract<AssistantItem, { kind: 'action' }> }): JSX.Element {
  const t = useAssistantMessages();
  const undo = useAssistant((state) => state.undo);
  const { action } = item;
  if (action.kind === 'practice') {
    return <PracticeCard practice={action.practice} />;
  }
  if (action.kind === 'playground') {
    return <Playground title={action.title} html={action.html} />;
  }
  const text =
    action.kind === 'navigated'
      ? t.actions.navigated(action.path)
      : action.kind === 'added'
        ? action.words.length > 0
          ? t.actions.added(action.words.join('、'))
          : t.actions.addedNone
        : t.actions.note(action.title);
  return (
    <div className="stack tight">
      <div className="assistant-action">
        <span>{text}</span>
        {action.kind === 'note' && !item.undone && (
          <Link className="tap-link" to={`/notes#${action.noteId}`}>
            {t.openNote}
          </Link>
        )}
        {item.undo &&
          (item.undone ? (
            <span className="muted small">{t.undone}</span>
          ) : (
            <button
              type="button"
              className="btn ghost small-btn"
              onClick={() => void undo(item.id)}
            >
              {t.undo}
            </button>
          ))}
      </div>
      {action.kind === 'note' && !item.undone && <NoteDiagrams id={action.noteId} />}
    </div>
  );
}

function ReplyItem({ item }: { item: Extract<AssistantItem, { kind: 'reply' }> }): JSX.Element {
  const t = useAssistantMessages();
  const dictionary = valueOf(useDictionary());
  const check = item.check;
  return (
    <div className="assistant-reply">
      <ReplyText text={item.text} dictionary={dictionary} />
      {check && checkFound(check) && (
        <div className="assistant-check" role="note">
          <ul>
            {check.readings.map((slip) => (
              <li key={`${slip.text}${slip.said}`}>
                {t.reading(slip.text, slip.said, slip.expected)}
              </li>
            ))}
            {check.guesses.length > 0 && <li>{t.guesses(check.guesses.join('、'))}</li>}
            {check.notWords.length > 0 && <li>{t.notWords(check.notWords.join('、'))}</li>}
            {check.numbers.length > 0 && <li>{t.numbers(check.numbers.join('; '))}</li>}
          </ul>
        </div>
      )}
      <span className="muted small">
        {item.fallback ? `${t.fromTools} · ` : ''}
        {t.answeredBy(item.label, item.seconds.toFixed(1))}
        {check && !checkFound(check) && /\p{Script=Han}/u.test(item.text) ? ` · ${t.checked}` : ''}
      </span>
    </div>
  );
}

/** The helper's chat: a side panel on wide screens, a sheet on phones. */
export default function AssistantPanel(): JSX.Element {
  const t = useAssistantMessages();
  const errors = useAiMessages().errors;
  const locale = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const path = useRef(location.pathname);
  useEffect(() => {
    path.current = location.pathname;
  }, [location.pathname]);
  const assistant = useAssistant();
  const [text, setText] = useState('');
  const inputId = useId();
  const titleId = useId();
  const input = useRef<HTMLTextAreaElement | null>(null);
  const log = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        useAssistantUi.getState().setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Items there when the panel opened; only a page opened since then closes it.
  const seen = useRef(assistant.items.length);
  useEffect(() => {
    const box = log.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
    const fresh = assistant.items.slice(seen.current);
    seen.current = assistant.items.length;
    // On a phone the panel covers the page: get out of the way of a page the helper opened.
    if (
      window.innerWidth < NARROW &&
      fresh.some((item) => item.kind === 'action' && item.action.kind === 'navigated')
    ) {
      useAssistantUi.getState().setOpen(false);
    }
  }, [assistant.items, assistant.draft]);

  function send(question: string): void {
    setText('');
    void assistant.send(question, {
      navigate: (to) => {
        void navigate(to);
      },
      currentPath: () => path.current,
      locale,
    });
  }

  return (
    <WordsProvider>
      <aside className="assistant-panel" aria-labelledby={titleId}>
        <header className="assistant-head">
          <h2 id={titleId}>{t.title}</h2>
          <div className="row tight">
            <Link className="btn ghost small-btn" to="/me/ai" title={t.settings}>
              ⚙<span className="visually-hidden">{t.settings}</span>
            </Link>
            <button
              type="button"
              className="btn ghost small-btn"
              disabled={assistant.items.length === 0 && !assistant.busy}
              onClick={assistant.clear}
            >
              {t.clear}
            </button>
            <button
              type="button"
              className="btn ghost small-btn"
              aria-label={t.close}
              onClick={() => {
                useAssistantUi.getState().setOpen(false);
              }}
            >
              ✕
            </button>
          </div>
        </header>
        <div className="assistant-log" ref={log} aria-live="polite">
          {assistant.items.length === 0 && !assistant.busy && (
            <div className="stack">
              <p className="muted">{t.intro}</p>
              <div className="assistant-suggestions">
                {t.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="pill"
                    onClick={() => {
                      send(suggestion);
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          {assistant.items.map((item) => {
            switch (item.kind) {
              case 'user':
                return (
                  <p key={item.id} className="assistant-user">
                    {item.text}
                  </p>
                );
              case 'reply':
                return <ReplyItem key={item.id} item={item} />;
              case 'action':
                return <ActionItem key={item.id} item={item} />;
              case 'error':
                return (
                  <div key={item.id} className="assistant-error" role="alert">
                    <p>{errors[item.error]}</p>
                    {item.detail && item.error === 'server' && (
                      <p className="muted small">{item.detail}</p>
                    )}
                    <Link className="tap-link" to="/me/ai">
                      {t.settings}
                    </Link>
                  </div>
                );
              default:
                return null;
            }
          })}
          {assistant.busy && (
            <div className="assistant-reply assistant-draft">
              {assistant.draft ? (
                <ReplyText text={assistant.draft} dictionary={null} />
              ) : (
                <span className="muted">{t.working}</span>
              )}
            </div>
          )}
        </div>
        <form
          className="assistant-form"
          onSubmit={(event) => {
            event.preventDefault();
            send(text);
          }}
        >
          <label htmlFor={inputId} className="visually-hidden">
            {t.placeholder}
          </label>
          <textarea
            id={inputId}
            ref={input}
            className="input"
            rows={2}
            maxLength={2000}
            placeholder={t.placeholder}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send(text);
              }
            }}
          />
          {assistant.busy ? (
            <button type="button" className="btn" onClick={assistant.stop}>
              {t.stop}
            </button>
          ) : (
            <button type="submit" className="btn primary" disabled={text.trim() === ''}>
              {t.send}
            </button>
          )}
        </form>
      </aside>
    </WordsProvider>
  );
}
