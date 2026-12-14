import { useMemo, useState, type JSX } from 'react';
import { Link } from 'react-router';
import type { Point } from '../../engines/writing/geometry';
import { useChars, useShapes, valueOf } from '../words/useContent';
import { DrawSurface, InkStroke, PadGrid } from '../write/DrawSurface';
import { useWriteMessages } from '../write/messages';
import '../write/write.css';
import { usePeek } from './usePeek';
import './lookalikes.css';

const RESULTS = 20;

/** Draw a character you cannot type; the closest shapes appear as you go. */
export function DrawSearch({ lang }: { lang: string }): JSX.Element | null {
  const write = useWriteMessages();
  const t = write.search;
  const index = valueOf(useShapes());
  const peek = usePeek({ table: valueOf(useChars()), lang });
  const [strokes, setStrokes] = useState<readonly Point[][]>([]);
  const results = useMemo(
    () => (index && strokes.length > 0 ? index.search(strokes, { limit: RESULTS }) : []),
    [index, strokes],
  );
  if (!index) {
    return null;
  }
  return (
    <section className="stack tight" aria-labelledby="draw-search">
      <h2 className="section-title" id="draw-search">
        {t.title}
      </h2>
      <div className="panel stack">
        <p className="muted small">{t.detail}</p>
        <DrawSurface
          className="search-pad"
          label={t.pad}
          onStroke={(stroke) => {
            setStrokes((now) => [...now, stroke]);
          }}
        >
          <PadGrid />
          {strokes.map((stroke, i) => (
            <InkStroke key={i} stroke={stroke} />
          ))}
        </DrawSurface>
        <div className="row tight wrap">
          <button
            type="button"
            className="btn ghost"
            disabled={strokes.length === 0}
            onClick={() => {
              setStrokes((now) => now.slice(0, -1));
            }}
          >
            {write.undo}
          </button>
          <button
            type="button"
            className="btn ghost"
            disabled={strokes.length === 0}
            onClick={() => {
              setStrokes([]);
            }}
          >
            {write.clear}
          </button>
        </div>
        <div className="stack tight" aria-live="polite">
          <span className="mono-label">{results.length > 0 ? t.results : t.nothing}</span>
          {results.length > 0 && (
            <div className="search-results">
              {results.map((result) => (
                <Link
                  key={result.char}
                  {...peek.hold(result.char)}
                  className="char-cell hz holdable"
                  lang={lang}
                  to={`/char/${encodeURIComponent(result.char)}`}
                >
                  {result.char}
                </Link>
              ))}
            </div>
          )}
        </div>
        {peek.tip}
      </div>
    </section>
  );
}
