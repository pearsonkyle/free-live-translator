import { useId, useState, type JSX } from 'react';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import {
  flashcardFileName,
  parseWordList,
  toAnkiTsv,
  toPlecoText,
  type ImportedWord,
} from '../../data/flashcards';
import { addToReview } from '../../data/review';
import { Pills } from '../../design/controls';
import type { CardLang } from '../../engines/srs/cards';
import { clock } from '../../lib/clock';
import { download } from '../../lib/download';
import { useReviewMessages } from '../review/messages';
import { displayPinyin } from '../words/reading';
import { saveWord } from '../words/saved';
import { useDictionary, valueOf } from '../words/useContent';
import { exportWords, IMPORT_LIMIT } from './exportWords';

function textFile(text: string, name: string): File {
  return new File([text], name, { type: 'text/plain;charset=utf-8' });
}

/** Anki and Pleco files out, word lists in. */
export function Flashcards(): JSX.Element {
  const t = useReviewMessages().flashcards;
  const settings = useSettings();
  const dictionary = valueOf(useDictionary());
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const [found, setFound] = useState<ImportedWord[] | null>(null);
  const [lang, setLang] = useState<CardLang>(settings.track === 'cantonese' ? 'zh-HK' : 'zh-Hans');
  const fileId = useId();
  const pasteId = useId();

  const exportAs = async (kind: 'anki' | 'pleco'): Promise<void> => {
    const [cards, savedRows] = await Promise.all([db().cards.toArray(), db().words.toArray()]);
    const words = exportWords(cards, new Map(savedRows.map((row) => [row.id, row])), dictionary);
    if (words.length === 0) {
      setStatus(t.nothing);
      return;
    }
    const text = kind === 'anki' ? toAnkiTsv(words) : toPlecoText(words, t.category);
    download(textFile(text, flashcardFileName(kind, new Date())));
    setStatus(t.exported(words.length));
  };

  const read = (text: string): void => {
    const words = parseWordList(text).slice(0, IMPORT_LIMIT);
    setFound(words);
    setStatus(words.length === 0 ? t.none : '');
  };

  /** The simplified form, the key cards and saved words use. */
  const keyOf = (word: ImportedWord): string =>
    dictionary?.first(word.word)?.simplified ?? word.word;
  const known = found?.filter((word) => dictionary?.has(word.word) ?? false).length ?? 0;

  const add = async (): Promise<void> => {
    if (!found || found.length === 0) {
      return;
    }
    setBusy(true);
    try {
      const now = clock.now();
      for (const [i, word] of found.entries()) {
        const entry = dictionary?.first(word.word) ?? null;
        await saveWord(
          {
            word: keyOf(word),
            romanisation:
              word.reading ??
              (entry
                ? lang === 'zh-HK' && entry.jyutping
                  ? entry.jyutping
                  : displayPinyin(entry.pinyin)
                : ''),
            gloss: word.gloss ?? entry?.definitions.slice(0, 3).join('; ') ?? '',
            lang,
            source: 'import',
          },
          now + i,
        );
      }
      const added = await addToReview(
        db(),
        found.map((word) => ({ word: keyOf(word), lang, decks: ['import'] })),
        now + found.length,
      );
      setStatus(t.added(added));
      setFound(null);
      setPasted('');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="stack" aria-labelledby="flashcards-title">
      <h2 className="section-title" id="flashcards-title">
        {t.title}
      </h2>
      <div className="panel stack">
        <p className="muted">{t.detail}</p>
        <div className="option-pair">
          <div className="stack tight">
            <button type="button" className="btn" onClick={() => void exportAs('anki')}>
              {t.anki}
            </button>
            <span className="muted small">{t.ankiDetail}</span>
          </div>
          <div className="stack tight">
            <button type="button" className="btn" onClick={() => void exportAs('pleco')}>
              {t.pleco}
            </button>
            <span className="muted small">{t.plecoDetail}</span>
          </div>
        </div>

        <div className="stack tight">
          <span className="field-label">{t.importTitle}</span>
          <span className="muted small">{t.importDetail}</span>
        </div>
        <div className="row">
          <label className="btn file-button" htmlFor={fileId}>
            {t.choose}
          </label>
          <input
            id={fileId}
            className="visually-hidden"
            type="file"
            accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) {
                void file.text().then(read);
              }
            }}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={pasteId}>
            {t.paste}
          </label>
          <textarea
            id={pasteId}
            lang="zh"
            rows={3}
            value={pasted}
            placeholder={t.pastePlaceholder}
            onChange={(event) => {
              setPasted(event.target.value);
            }}
          />
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={pasted.trim() === '' || busy}
              onClick={() => {
                read(pasted);
              }}
            >
              {t.read}
            </button>
          </div>
        </div>

        {found && found.length > 0 && (
          <div className="panel flat highlight stack">
            <p>{t.found(found.length, known)}</p>
            <p className="import-preview hz" lang={lang}>
              {found.slice(0, 24).map((word) => (
                <span key={word.word} className="chip">
                  {word.word}
                </span>
              ))}
              {found.length > 24 && (
                <span className="muted small">{t.more(found.length - 24)}</span>
              )}
            </p>
            <div className="field">
              <span className="field-label">{t.language}</span>
              <Pills
                label={t.language}
                value={lang}
                options={[
                  { value: 'zh-Hans', label: t.mandarin },
                  { value: 'zh-HK', label: t.cantonese },
                ]}
                onChange={setLang}
              />
            </div>
            <div className="row">
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => void add()}
              >
                {t.add(found.length)}
              </button>
            </div>
          </div>
        )}
        <p className="sr-status" role="status" aria-live="polite">
          {status}
        </p>
      </div>
    </section>
  );
}
