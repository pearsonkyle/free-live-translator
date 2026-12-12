import { useCallback, useEffect, useId, useMemo, useState, type JSX } from 'react';
import { useSearchParams } from 'react-router';
import { useSettings } from '../../app/settings';
import { looksCantonese } from '../../asr/language';
import { PageHeader, Pills } from '../../design/controls';
import { safeLocalStorage } from '../../lib/sessionMarker';
import { useWordsMessages } from '../words/messages';
import { chineseLang, displayPinyin, writtenForm } from '../words/reading';
import { RubyText } from '../words/RubyText';
import { useWordStatuses } from '../words/saved';
import { useDictionary, valueOf } from '../words/useContent';
import { useVoice, type ChineseVoice } from '../words/voiceContext';
import { useWords } from '../words/wordsContext';
import { useActivity } from '../activity/useActivity';
import { paragraphsOf, suggestWords } from './analyse';
import { textOfFile } from './textFile';

const STORAGE_KEY = 'reader-text';
const MAX_STORED = 200_000;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;
type Speed = (typeof SPEEDS)[number];

/** Text shared to the app (Android share sheet), else the text read last time. */
function initialText(params: URLSearchParams): string {
  const shared = [params.get('title'), params.get('text')]
    .filter((part): part is string => part !== null && part.trim() !== '')
    .join('\n');
  if (shared !== '') {
    return shared;
  }
  return safeLocalStorage()?.getItem(STORAGE_KEY) ?? '';
}

function storeText(text: string): void {
  try {
    const storage = safeLocalStorage();
    if (text === '' || text.length > MAX_STORED) {
      storage?.removeItem(STORAGE_KEY);
    } else {
      storage?.setItem(STORAGE_KEY, text);
    }
  } catch {
    // Storage full or blocked: the text just is not kept for next time.
  }
}

export default function ReaderPage(): JSX.Element {
  const t = useWordsMessages();
  const r = t.reader;
  const settings = useSettings();
  const lang = chineseLang(settings);
  const [params] = useSearchParams();
  const [text, setText] = useState(() => initialText(params));
  const [reading, setReading] = useState(() => text.trim() !== '');
  const [notice, setNotice] = useState('');
  const loaded = useDictionary();
  const dictionary = valueOf(loaded);
  const statuses = useWordStatuses();
  const words = useWords();
  const voice = useVoice();
  const fileId = useId();
  // Reading has no end; the log keeps how long the text was open.
  useActivity('reader', '');
  const textId = useId();

  const paragraphs = useMemo(() => paragraphsOf(text), [text]);
  const total = paragraphs.reduce((sum, paragraph) => sum + paragraph.sentences.length, 0);
  const sentenceText = useMemo(
    () => paragraphs.flatMap((paragraph) => paragraph.sentences.map((s) => s.text)),
    [paragraphs],
  );
  const analysis = useMemo(
    () =>
      dictionary && reading ? suggestWords(text, dictionary, (word) => statuses.has(word)) : null,
    [dictionary, reading, text, statuses],
  );

  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const at = Math.min(current, Math.max(total - 1, 0));

  const { track } = settings;
  const languageOf = useCallback(
    (sentence: string): ChineseVoice =>
      track === 'cantonese' || (track === 'both' && looksCantonese(sentence))
        ? 'cantonese'
        : 'mandarin',
    [track],
  );
  const canRead = voice.canSpeak(languageOf(sentenceText[at] ?? ''));

  // Speak the current sentence whenever it changes while playing; when it
  // ends by itself, move on to the next one, and stop after the last.
  const { speak, stop } = voice;
  useEffect(() => {
    if (!playing) {
      return;
    }
    const sentence = sentenceText[at];
    if (sentence === undefined) {
      return;
    }
    speak(sentence, languageOf(sentence), speed, () => {
      if (at + 1 < total) {
        setCurrent(at + 1);
      } else {
        setPlaying(false);
      }
    });
  }, [playing, at, total, sentenceText, speed, speak, languageOf]);

  useEffect(
    () => () => {
      stop();
    },
    [stop],
  );

  const startReading = (next: string): void => {
    setText(next);
    storeText(next);
    setCurrent(0);
    setReading(next.trim() !== '');
  };

  const pause = (): void => {
    if (playing) {
      setPlaying(false);
      stop();
    }
  };

  const go = (delta: number): void => {
    setCurrent(Math.max(0, Math.min(total - 1, at + delta)));
  };

  if (!reading) {
    return (
      <main className="page narrow">
        <PageHeader title={r.title} lead={r.lead} />
        <div className="field">
          <label className="field-label" htmlFor={textId}>
            {r.textLabel}
          </label>
          <textarea
            id={textId}
            className="reader-input hz"
            lang={lang}
            placeholder={r.placeholder}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </div>
        <div className="row tight wrap">
          <button
            type="button"
            className="btn primary"
            disabled={text.trim() === ''}
            onClick={() => {
              startReading(text);
            }}
          >
            {r.read}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setNotice('');
              const clipboard = navigator.clipboard as Clipboard | undefined;
              if (!clipboard?.readText) {
                setNotice(r.pasteDenied);
                return;
              }
              clipboard.readText().then(
                (pasted) => {
                  if (pasted.trim() !== '') {
                    startReading(pasted);
                  }
                },
                () => {
                  setNotice(r.pasteDenied);
                },
              );
            }}
          >
            {r.paste}
          </button>
          <label className="btn file-button" htmlFor={fileId}>
            {r.openFile}
          </label>
          <input
            id={fileId}
            className="visually-hidden"
            type="file"
            accept=".txt,.srt,.vtt,text/plain,text/vtt"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) {
                return;
              }
              setNotice('');
              file.text().then(
                (content) => {
                  startReading(textOfFile(file.name, content));
                },
                () => {
                  setNotice(r.fileUnreadable);
                },
              );
            }}
          />
          {text !== '' && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                startReading('');
              }}
            >
              {r.clear}
            </button>
          )}
        </div>
        {notice !== '' && (
          <p className="muted" role="status">
            {notice}
          </p>
        )}
      </main>
    );
  }

  return (
    <main className="page">
      <PageHeader title={r.title}>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            pause();
            setReading(false);
          }}
        >
          {r.edit}
        </button>
      </PageHeader>

      <div className="reader-bar panel">
        <div className="row tight wrap">
          <button
            type="button"
            className={playing ? 'btn primary' : 'btn accent'}
            disabled={!canRead || total === 0}
            aria-pressed={playing}
            onClick={() => {
              if (playing) {
                pause();
              } else {
                setPlaying(true);
              }
            }}
          >
            {playing ? r.stop : r.readAloud}
          </button>
          <button
            type="button"
            className="btn"
            aria-label={r.previous}
            disabled={at === 0}
            onClick={() => {
              go(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            className="btn"
            aria-label={r.next}
            disabled={at >= total - 1}
            onClick={() => {
              go(1);
            }}
          >
            ›
          </button>
          <span className="mono-label" aria-live="polite">
            {r.sentence(at + 1, total)}
          </span>
        </div>
        <div className="reader-speed">
          <span className="mono-label">{r.speed}</span>
          <Pills
            label={r.speed}
            value={speed}
            options={SPEEDS.map((value) => ({ value, label: `${String(value)}×` }))}
            onChange={setSpeed}
          />
        </div>
        {!canRead && <p className="muted small">{t.noVoice}</p>}
      </div>

      <div className="reader-layout">
        <article className="reader-text panel" aria-label={r.textLabel}>
          {loaded.status === 'loading' && <p className="muted">{t.loading}</p>}
          {loaded.status === 'missing' && <p className="muted">{t.missing}</p>}
          {loaded.status === 'error' && <p className="muted">{t.loadFailed}</p>}
          {dictionary &&
            paragraphs.map((paragraph) => (
              <p key={paragraph.sentences[0]?.index} className="reader-paragraph">
                {paragraph.sentences.map((sentence) => (
                  <span
                    key={sentence.index}
                    className={sentence.index === at ? 'sentence current' : 'sentence'}
                    aria-current={sentence.index === at ? 'true' : undefined}
                  >
                    <RubyText
                      text={sentence.text}
                      dictionary={dictionary}
                      statuses={statuses}
                      source="reader"
                      lang={lang}
                      onOpenWord={() => {
                        pause();
                        setCurrent(sentence.index);
                      }}
                    />
                  </span>
                ))}
              </p>
            ))}
          <p className="muted small">{r.tapHint}</p>
        </article>

        {analysis && (
          <aside className="stack tight reader-side" aria-labelledby={`${textId}-suggested`}>
            <h2 className="section-title" id={`${textId}-suggested`}>
              {r.suggested}
            </h2>
            <div className="panel stack tight">
              <span className="muted small">{r.stats(analysis.distinct, analysis.unknown)}</span>
              <span className="muted small">{r.suggestedDetail}</span>
              {analysis.suggestions.length === 0 ? (
                <p className="muted">{r.noSuggestions}</p>
              ) : (
                <ul className="suggestions">
                  {analysis.suggestions.map(({ entry, count }) => (
                    <li key={entry.simplified}>
                      <button
                        type="button"
                        className="suggestion"
                        onClick={() => {
                          pause();
                          words.open({ word: entry.simplified, source: 'reader' });
                        }}
                      >
                        <span className="hz suggestion-word" lang={lang}>
                          {writtenForm(entry, settings.script)}
                        </span>
                        <span className="stack tight suggestion-text">
                          <span className="pinyin">{displayPinyin(entry.pinyin)}</span>
                          <span className="small muted">{entry.definitions[0] ?? ''}</span>
                        </span>
                        <span className="chip">{r.times(count)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
