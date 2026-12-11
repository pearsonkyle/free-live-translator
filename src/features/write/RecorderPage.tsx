import { useState, type JSX } from 'react';
import { PageHeader, Section } from '../../design/controls';
import type { Point } from '../../engines/writing/geometry';
import { scoreCharacter } from '../../engines/writing/score';
import { safeLocalStorage } from '../../lib/sessionMarker';
import { useContent, valueOf } from '../words/useContent';
import { DrawSurface, InkStroke } from './DrawSurface';
import { useWriteMessages } from './messages';
import { charModel, OUTLINE_TRANSFORM } from './model';
import { tipText } from './tips';
import './write.css';

const STORAGE_KEY = 'writing-recordings';

interface Recording {
  char: string;
  strokes: Point[][];
  score: number;
  at: string;
}

function readRecordings(): Recording[] {
  try {
    const raw = safeLocalStorage()?.getItem(STORAGE_KEY);
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? (value as Recording[]) : [];
  } catch {
    return [];
  }
}

const round = (strokes: Point[][]): Point[][] =>
  strokes.map((stroke) =>
    stroke.map((p) => ({ x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 })),
  );

/**
 * For calibrating the writing scorer (docs/learning/writing-scorer.md): write
 * characters by hand and keep the strokes, with the score they got, as JSON
 * fixtures. Recordings stay in this browser until copied.
 */
export default function RecorderPage(): JSX.Element {
  const t = useWriteMessages();
  const [char, setChar] = useState('永');
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [recordings, setRecordings] = useState<Recording[]>(readRecordings);
  const [notice, setNotice] = useState('');
  const [showModel, setShowModel] = useState(false);
  const loaded = useContent(async (store) => {
    const data = await store.strokes(char);
    return data ? charModel(char, data) : null;
  }, `recorder:${char}`);
  const model = valueOf(loaded);
  const score = model && strokes.length > 0 ? scoreCharacter(strokes, model.medians) : null;

  const keep = (next: Recording[]): void => {
    setRecordings(next);
    try {
      safeLocalStorage()?.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Kept for this visit only.
    }
  };

  return (
    <main className="page">
      <PageHeader title={t.recorder.title} lead={t.recorder.lead} />
      <div className="write-layout">
        <section className="panel stack">
          <label className="field">
            <span className="field-label">Character</span>
            <input
              className="input hz"
              value={char}
              maxLength={2}
              onChange={(event) => {
                const next = Array.from(event.target.value.trim()).slice(-1)[0] ?? '';
                if (next !== '') {
                  setChar(next);
                  setStrokes([]);
                }
              }}
            />
          </label>
          <label className="row tight">
            <input
              type="checkbox"
              checked={showModel}
              onChange={(event) => {
                setShowModel(event.target.checked);
              }}
            />
            <span>Show the model</span>
          </label>
          <DrawSurface
            label={t.pad(char)}
            onStroke={(stroke) => {
              setStrokes((now) => [...now, stroke]);
            }}
          >
            {showModel && model && (
              <g transform={OUTLINE_TRANSFORM}>
                {model.outlines.map((path, i) => (
                  <path key={i} className="model-stroke" d={path} />
                ))}
              </g>
            )}
            {strokes.map((stroke, i) => (
              <InkStroke key={i} stroke={stroke} />
            ))}
          </DrawSurface>
          <div className="row tight wrap">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setStrokes((now) => now.slice(0, -1));
              }}
            >
              {t.undo}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={strokes.length === 0}
              onClick={() => {
                keep([
                  ...recordings,
                  {
                    char,
                    strokes: round(strokes),
                    score: score?.score ?? 0,
                    at: new Date().toISOString(),
                  },
                ]);
                setStrokes([]);
              }}
            >
              Keep ({recordings.length})
            </button>
          </div>
        </section>
        <div className="stack">
          {score && (
            <Section title={t.score(score.score)}>
              <pre className="small">{JSON.stringify(score.parts, null, 1)}</pre>
              <ul className="tips">
                {score.tips.map((tip, i) => (
                  <li key={i}>{tipText(tip, t)}</li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={`${String(recordings.length)} kept`}>
            <div className="row tight wrap">
              <button
                type="button"
                className="btn"
                disabled={recordings.length === 0}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(JSON.stringify(recordings))
                    .then(() => {
                      setNotice(t.recorder.copied(recordings.length));
                    })
                    .catch(() => {
                      setNotice('Copying was refused.');
                    });
                }}
              >
                {t.recorder.save}
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={recordings.length === 0}
                onClick={() => {
                  keep([]);
                }}
              >
                {t.clear}
              </button>
            </div>
            {notice !== '' && <p role="status">{notice}</p>}
          </Section>
        </div>
      </div>
    </main>
  );
}
