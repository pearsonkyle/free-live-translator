import { glosses } from '../words/gloss';
import { useRef, useDeferredValue, useId, useMemo, type JSX } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useSettings } from '../../app/settings';
import { PageHeader } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import { search, wordsContaining } from '../../engines/dictionary/search';
import type { WordEntry } from '../../engines/dictionary/types';
import { DrawSearch } from '../lookalikes/DrawSearch';
import { useWordsMessages } from '../words/messages';
import { chineseLang, displayPinyin, writtenForm } from '../words/reading';
import { useWordStatuses } from '../words/saved';
import { useDictionary, valueOf } from '../words/useContent';
import { WordDetails } from '../words/WordDetails';
import { useWords } from '../words/wordsContext';

const EXAMPLES = ['工作', 'gongzuo', 'coffee', '饮茶', 'ni3hao3'];

function ResultRow({ entry, onOpen }: { entry: WordEntry; onOpen: () => void }): JSX.Element {
  const t = useWordsMessages();
  const settings = useSettings();
  const lang = chineseLang(settings);
  return (
    <li>
      <button type="button" className="result-row" onClick={onOpen}>
        <span className="result-word hz" lang={lang}>
          {writtenForm(entry, settings.script)}
        </span>
        <span className="stack tight result-text">
          <span className="pinyin">
            {displayPinyin(entry.pinyin)}
            {settings.track !== 'mandarin' && entry.jyutping !== '' ? ` · ${entry.jyutping}` : ''}
          </span>
          <span className="small result-gloss">
            {glosses(entry.definitions).slice(0, 3).join('; ')}
          </span>
        </span>
        {entry.hsk > 0 && <span className="chip">{t.hsk(entry.hsk)}</span>}
      </button>
    </li>
  );
}

/** Search by characters, pinyin or English. */
function SearchView(): JSX.Element {
  const t = useWordsMessages().dictionary;
  const common = useWordsMessages();
  const settings = useSettings();
  const loaded = useDictionary();
  const dictionary = valueOf(loaded);
  const [params, setParams] = useSearchParams();
  const box = useRef<HTMLInputElement>(null);
  const query = params.get('q') ?? '';
  const deferred = useDeferredValue(query);
  const words = useWords();
  const inputId = useId();
  const results = useMemo(
    () => (dictionary ? search(dictionary, deferred, 60) : []),
    [dictionary, deferred],
  );

  return (
    <main className="page narrow">
      <PageHeader title={t.title} lead={t.lead} />
      <div className="field">
        <label className="field-label" htmlFor={inputId}>
          {t.search}
        </label>
        <input
          id={inputId}
          className="input"
          type="search"
          inputMode="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={t.placeholder}
          ref={box}
          defaultValue={query}
          onChange={(event) => {
            const next = event.target.value;
            setParams(next === '' ? {} : { q: next }, { replace: true });
          }}
        />
      </div>
      {loaded.status === 'loading' && <p className="muted">{common.loading}</p>}
      {loaded.status === 'missing' && <p className="muted">{common.missing}</p>}
      {loaded.status === 'error' && <p className="muted">{common.loadFailed}</p>}
      {dictionary && query.trim() === '' && (
        <div className="stack tight">
          <p className="muted">{t.hint}</p>
          <div className="row tight wrap">
            <span className="mono-label">{t.tryThese}</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                className="word-chip"
                onClick={() => {
                  if (box.current) box.current.value = example;
                  setParams({ q: example }, { replace: true });
                }}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}
      {dictionary && deferred.trim() !== '' && (
        <section className="stack tight" aria-live="polite">
          <span className="mono-label">
            {results.length === 0 ? t.noResults(deferred.trim()) : t.results(results.length)}
          </span>
          {results.length > 0 && (
            <ul className="result-list panel flush">
              {results.map((result, i) => (
                <ResultRow
                  key={`${result.entry.simplified}-${result.entry.pinyin}-${String(i)}`}
                  entry={result.entry}
                  onOpen={() => {
                    words.open({ word: result.entry.simplified, source: 'dictionary' });
                  }}
                />
              ))}
            </ul>
          )}
          <p className="muted small">{t.fullPackHint}</p>
        </section>
      )}
      {query.trim() === '' && <DrawSearch lang={chineseLang(settings)} />}
    </main>
  );
}

/** One word on its own page: everything in the sheet, plus longer words that contain it. */
function EntryView({ word }: { word: string }): JSX.Element {
  const t = useWordsMessages();
  const settings = useSettings();
  const dictionary = valueOf(useDictionary());
  const words = useWords();
  const statuses = useWordStatuses();
  const lang = chineseLang(settings);
  const longer = useMemo(
    () => (dictionary ? wordsContaining(dictionary, word, 16) : []),
    [dictionary, word],
  );
  return (
    <main className="page narrow">
      <PageHeader title={<span lang={lang}>{word}</span>} tabTitle={word}>
        <Link className="btn ghost" to="/dictionary">
          {t.dictionary.title}
        </Link>
      </PageHeader>
      <div className="panel">
        <WordDetails
          request={{ word, source: 'dictionary' }}
          showEntryLink={false}
          onWord={(next) => {
            words.open({ word: next, source: 'dictionary' });
          }}
          onEnlarge={words.enlarge}
        />
      </div>
      {longer.length > 0 && (
        <section className="stack tight">
          <h2 className="section-title">{t.dictionary.examples}</h2>
          <ul className="link-list panel flush">
            {longer.map((entry) => (
              <li key={entry.simplified}>
                <Link
                  className="link-row"
                  to={`/dictionary/${encodeURIComponent(entry.simplified)}`}
                >
                  <span className="stack tight">
                    <span
                      className={`hz result-word${statusClass(statuses.get(entry.simplified))}`}
                      lang={lang}
                    >
                      {writtenForm(entry, settings.script)}
                    </span>
                    <span className="small muted">
                      {displayPinyin(entry.pinyin)} ·{' '}
                      {glosses(entry.definitions).slice(0, 2).join('; ')}
                    </span>
                  </span>
                  <ChevronIcon />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function statusClass(status: string | undefined): string {
  return status === undefined ? '' : ` word s-${status}`;
}

export default function DictionaryPage(): JSX.Element {
  const { word } = useParams();
  return word ? <EntryView key={word} word={word} /> : <SearchView />;
}
