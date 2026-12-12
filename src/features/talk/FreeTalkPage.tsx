import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useMemo, useRef, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { aiConfigOf, aiReady, useAi } from '../../ai/config';
import { fitHistory } from '../../ai/conversation';
import {
  freeTalkPrompt,
  newWords,
  parseFreeReply,
  TOPICS,
  type FreeReply,
  type Topic,
} from '../../ai/freeTalk';
import { useAiMessages } from '../../ai/messages';
import { providerFor } from '../../ai/providers';
import { AiError, type AiErrorKind, type ChatMessage } from '../../ai/types';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { addToReview } from '../../data/review';
import { PageHeader, PillField } from '../../design/controls';
import { SpeakerGlyph } from '../../design/SpeakerGlyph';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { markedWord } from '../../engines/romanise/pinyin';
import { isKnownCard } from '../../engines/srs/cards';
import { RubyText } from '../words/RubyText';
import { useDictionary, valueOf } from '../words/useContent';
import { useVoice } from '../words/voiceContext';
import { useTalkMessages } from './messages';
import '../../design/learn.css';
import './talk.css';

type Turn =
  | { id: number; who: 'you'; text: string }
  | { id: number; who: 'them'; reply: FreeReply; label: string };

/** Asked of the model to open the conversation; not shown to the learner. */
const OPENING = 'Start the conversation: greet me and ask one simple question.';

function NewWords({
  text,
  dictionary,
  known,
}: {
  text: string;
  dictionary: Dictionary;
  known: ReadonlySet<string>;
}): JSX.Element | null {
  const t = useTalkMessages().free;
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const words = useMemo(() => newWords(text, dictionary, known), [text, dictionary, known]);
  if (words.length === 0) {
    return null;
  }
  return (
    <div className="free-new stack tight">
      <span className="mono-label">{t.newWords}</span>
      <ul className="free-new-list">
        {words.map(({ word, entry }) => (
          <li key={word} className="row tight wrap">
            <span className="hz" lang="zh-Hans">
              {word}
            </span>
            <span className="mono-label">{markedWord(entry.pinyin)}</span>
            <span className="small">{entry.definitions[0] ?? ''}</span>
            <button
              type="button"
              className="btn ghost small-btn"
              disabled={added.has(word)}
              onClick={() => {
                void addToReview(
                  db(),
                  [{ word, lang: 'zh-Hans', decks: ['saved'] }],
                  Date.now(),
                ).then(() => {
                  setAdded((now) => new Set([...now, word]));
                });
              }}
            >
              {added.has(word) ? t.added : t.add}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TheirTurn({
  turn,
  dictionary,
  known,
}: {
  turn: Extract<Turn, { who: 'them' }>;
  dictionary: Dictionary | null;
  known: ReadonlySet<string>;
}): JSX.Element {
  const t = useTalkMessages().free;
  const voice = useVoice();
  const [english, setEnglish] = useState(false);
  const { reply } = turn;
  return (
    <li className="free-turn them stack tight">
      <div className="row tight free-line">
        {dictionary ? (
          <RubyText
            text={reply.zh}
            dictionary={dictionary}
            source="talk"
            lang="zh-Hans"
            translation={reply.en || undefined}
          />
        ) : (
          <span className="hz" lang="zh-Hans">
            {reply.zh}
          </span>
        )}
        <button
          type="button"
          className="btn speak-btn"
          aria-label={t.from(turn.label)}
          title={t.from(turn.label)}
          disabled={!voice.canSpeak('mandarin')}
          onClick={() => {
            voice.speak(reply.zh, 'mandarin');
          }}
        >
          <SpeakerGlyph />
        </button>
      </div>
      {reply.en && (
        <div>
          <button
            type="button"
            className="tap-link small"
            aria-expanded={english}
            onClick={() => {
              setEnglish((now) => !now);
            }}
          >
            {english ? t.hideEnglish : t.showEnglish}
          </button>
          {english && <p className="muted">{reply.en}</p>}
        </div>
      )}
      {reply.fix && (
        <div className="free-fix">
          <span className="small">{t.fix}</span>{' '}
          {dictionary ? (
            <RubyText text={reply.fix} dictionary={dictionary} source="talk" lang="zh-Hans" />
          ) : (
            <span className="hz">{reply.fix}</span>
          )}
        </div>
      )}
      {dictionary && <NewWords text={reply.zh} dictionary={dictionary} known={known} />}
    </li>
  );
}

/** Talk → Chat freely: an open conversation with the learner's own model. */
export default function FreeTalkPage(): JSX.Element {
  const t = useTalkMessages().free;
  const errors = useAiMessages().errors;
  const ai = useAi();
  const settings = useSettings();
  const dictionary = valueOf(useDictionary());
  const cards = useLiveQuery(() => db().cards.toArray());
  const known = useMemo(
    () => new Set((cards ?? []).filter(isKnownCard).map((card) => card.word)),
    [cards],
  );
  const [topic, setTopic] = useState<Topic>('free');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<AiErrorKind | 'empty' | null>(null);
  const controller = useRef<AbortController | null>(null);
  const counter = useRef(0);
  const inputId = useId();

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  async function say(message: string, shown: boolean): Promise<void> {
    if (busy || message.trim() === '') {
      return;
    }
    controller.current?.abort();
    const signal = (controller.current = new AbortController()).signal;
    const asked: ChatMessage = { role: 'user', content: message.trim() };
    if (shown) {
      counter.current += 1;
      setTurns((now) => [...now, { id: counter.current, who: 'you', text: message.trim() }]);
    }
    setBusy(true);
    setProblem(null);
    try {
      const store = useAi.getState();
      const config = aiConfigOf(store);
      const provider = await providerFor(config, store.apiKey);
      const words = dictionary
        ? [...known].sort((a, b) => dictionary.frequency(b) - dictionary.frequency(a))
        : [...known];
      const system = freeTalkPrompt({ knownWords: words, script: settings.script, topic });
      const budget = Math.min(config.context, 8192) - 600;
      const result = await provider.chat({
        messages: [{ role: 'system', content: system }, ...fitHistory([...history, asked], budget)],
        temperature: 0.7,
        // A thinking model needs room to think before it answers.
        ...(config.thinking ? {} : { maxTokens: 300 }),
        signal,
      });
      const reply = parseFreeReply(result.content, dictionary);
      if (!reply.zh) {
        setProblem('empty');
        return;
      }
      counter.current += 1;
      setHistory((now) => [...now, asked, { role: 'assistant', content: result.content }]);
      setTurns((now) => [
        ...now,
        { id: counter.current, who: 'them', reply, label: provider.label },
      ]);
    } catch (error) {
      const kind: AiErrorKind = error instanceof AiError ? error.kind : 'server';
      if (kind !== 'aborted') {
        setProblem(kind);
      }
    } finally {
      setBusy(false);
    }
  }

  const ready = aiReady(ai);
  return (
    <main className="page narrow free-talk-page">
      <p className="back-link">
        <Link to="/talk">← {useTalkMessages().talk.all}</Link>
      </p>
      <PageHeader title={t.title} lead={t.lead} />
      {!ready ? (
        <div className="panel empty-state stack tight">
          <p>{t.setup}</p>
          <Link className="btn" to="/me/ai">
            {t.setupLink}
          </Link>
        </div>
      ) : (
        <>
          {settings.track === 'cantonese' && <p className="notice">{t.mandarinOnly}</p>}
          {turns.length === 0 ? (
            <div className="stack">
              <PillField
                label={t.topic}
                value={topic}
                options={TOPICS.map((value) => ({ value, label: t.topics[value] }))}
                onChange={setTopic}
              />
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => void say(OPENING, false)}
              >
                {busy ? t.thinking : t.start}
              </button>
            </div>
          ) : (
            <ol className="free-turns" aria-live="polite">
              {turns.map((turn) =>
                turn.who === 'you' ? (
                  <li key={turn.id} className="free-turn you">
                    <span className="hz" lang="zh-Hans">
                      {turn.text}
                    </span>
                  </li>
                ) : (
                  <TheirTurn key={turn.id} turn={turn} dictionary={dictionary} known={known} />
                ),
              )}
              {busy && <li className="muted">{t.thinking}</li>}
            </ol>
          )}
          {problem && (
            <p className="notice" role="alert">
              {problem === 'empty' ? t.empty : errors[problem]}
            </p>
          )}
          {turns.length > 0 && (
            <form
              className="free-form"
              onSubmit={(event) => {
                event.preventDefault();
                const message = text;
                setText('');
                void say(message, true);
              }}
            >
              <label htmlFor={inputId} className="visually-hidden">
                {t.placeholder}
              </label>
              <input
                id={inputId}
                className="input"
                lang="zh-Hans"
                placeholder={t.placeholder}
                value={text}
                maxLength={300}
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
              {busy ? (
                <button type="button" className="btn" onClick={() => controller.current?.abort()}>
                  {t.stop}
                </button>
              ) : (
                <button type="submit" className="btn primary" disabled={text.trim() === ''}>
                  {t.send}
                </button>
              )}
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  controller.current?.abort();
                  setTurns([]);
                  setHistory([]);
                  setProblem(null);
                }}
              >
                {t.newChat}
              </button>
            </form>
          )}
        </>
      )}
    </main>
  );
}
