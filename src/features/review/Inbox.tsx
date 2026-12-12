import type { JSX } from 'react';
import { clock } from '../../lib/clock';
import { db, type SavedWordRow } from '../../data/db';
import { addToReview } from '../../data/review';
import type { CardLang } from '../../engines/srs/cards';
import { inboxWords, unsaveWord } from '../words/saved';
import { useWords } from '../words/wordsContext';
import { useReviewMessages } from './messages';

export function Inbox({
  saved,
  lang,
}: {
  saved: ReadonlyMap<string, SavedWordRow> | undefined;
  lang: CardLang;
}): JSX.Element {
  const t = useReviewMessages().inbox;
  const words = useWords();
  const rows = inboxWords(saved);

  const send = (list: readonly SavedWordRow[]): void => {
    void addToReview(
      db(),
      list.map((row) => ({ word: row.id, lang: row.lang, decks: ['saved'] })),
      clock.now(),
    );
  };

  return (
    <section className="stack tight" aria-labelledby="inbox-title">
      <div className="row">
        <h2 className="section-title" id="inbox-title">
          {t.title}
        </h2>
        {rows.length > 0 && <span className="chip new">{rows.length}</span>}
        <span className="spacer" />
        {rows.length > 1 && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              send(rows);
            }}
          >
            {t.addAll(rows.length)}
          </button>
        )}
      </div>
      <p className="muted small">{rows.length > 0 ? t.detail : t.empty}</p>
      {rows.length > 0 && (
        <ul className="panel flush inbox-list">
          {rows.map((row) => (
            <li key={row.id} className="inbox-row">
              <button
                type="button"
                className="inbox-word"
                onClick={() => {
                  words.open({
                    word: row.id,
                    sentence: row.sentence || undefined,
                    translation: row.translation || undefined,
                    source: row.source,
                  });
                }}
              >
                <span className="hz inbox-hanzi" lang={row.lang === 'zh-HK' ? 'zh-HK' : lang}>
                  {row.id}
                </span>
                <span className="stack tight inbox-text">
                  <span className="pinyin small">{row.romanisation}</span>
                  <span className="small inbox-gloss">{row.gloss}</span>
                </span>
              </button>
              <span className="chip">
                {t.sources[row.source] ?? t.sources[row.source.split(':')[0] ?? ''] ?? row.source}
              </span>
              <span className="row tight">
                <button
                  type="button"
                  className="btn small-btn"
                  aria-label={`${t.add}: ${row.id}`}
                  onClick={() => {
                    send([row]);
                  }}
                >
                  {t.add}
                </button>
                <button
                  type="button"
                  className="btn ghost small-btn"
                  aria-label={`${t.dismiss}: ${row.id}`}
                  onClick={() => void unsaveWord(row.id)}
                >
                  {t.dismiss}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
