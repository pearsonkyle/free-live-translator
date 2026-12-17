import { useEffect, useState, type JSX } from 'react';
import type { Point } from '../../engines/writing/geometry';
import {
  closestStroke,
  scoreCharacter,
  type Verdict,
  type WritingScore,
} from '../../engines/writing/score';
import { ScoreView } from './ScoreView';
import { DrawSurface, InkStroke } from './DrawSurface';
import { useWriteMessages } from './messages';
import {
  OUTLINE_TRANSFORM,
  suggestedRating,
  type CharModel,
  type PadMode,
  type PadResult,
} from './model';
import './write.css';

interface PadState {
  /** Drawn strokes; in guided mode, the accepted ones. */
  strokes: Point[][];
  result: WritingScore | null;
  /** Reference indices in drawing order, so undo returns the right stroke. */
  completed: number[];
  misses: Partial<Record<number, number>>;
  flash: number | null;
  pinned: number[];
  totalMisses: number;
  hints: number;

  /** The last missed stroke, shown briefly. */
  missed: Point[] | null;
}

const EMPTY: PadState = {
  strokes: [],
  result: null,
  completed: [],
  misses: {},
  flash: null,
  pinned: [],
  totalMisses: 0,
  hints: 0,

  missed: null,
};

/**
 * The writing square: trace over the model, write stroke by stroke with
 * guidance, or write from memory, then see each stroke marked and tips.
 * Give it a `key` per character and mode so that it starts afresh.
 */
export function WritingPad({
  model,
  mode,
  onResult,
}: {
  model: CharModel;
  mode: PadMode;
  onResult?: (result: PadResult) => void;
}): JSX.Element {
  const t = useWriteMessages();
  const [state, setState] = useState<PadState>(EMPTY);
  const total = model.medians.length;
  const { strokes, result } = state;
  const guided = mode === 'guided';

  useEffect(() => {
    if (state.flash === null) return;
    const timer = window.setTimeout(() => {
      setState((now) => ({ ...now, flash: null, missed: null }));
    }, 1000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state.flash, state.totalMisses]);

  const finish = (next: PadState): PadState => {
    const score = scoreCharacter(next.strokes, model.medians, { gradeOrder: !guided });
    const done = { ...next, result: score, missed: null };
    onResult?.({
      mode,
      score,
      strokes: next.strokes,
      misses: next.totalMisses,
      hints: next.hints,
      rating: suggestedRating(mode, score, next.totalMisses, next.hints),
    });
    return done;
  };

  const onStroke = (stroke: Point[]): void => {
    if (result) {
      return;
    }
    if (!guided) {
      setState((now) => ({ ...now, strokes: [...now.strokes, stroke] }));
      return;
    }
    const match = closestStroke(stroke, model.medians, state.completed);
    if (!match) return;
    const { index, pass } = match;
    if (pass) {
      const next: PadState = {
        ...state,
        strokes: [...strokes, stroke],
        completed: [...state.completed, index],
        pinned: state.pinned.filter((id) => id !== index),
        misses: { ...state.misses, [index]: 0 },
        missed: null,
        flash: null,
      };
      setState(next.strokes.length === total ? finish(next) : next);
      return;
    }
    const count = (state.misses[index] ?? 0) + 1;
    const pin = count >= 2 && !state.pinned.includes(index);
    setState({
      ...state,
      missed: stroke,
      flash: index,
      misses: { ...state.misses, [index]: count },
      totalMisses: state.totalMisses + 1,
      hints: state.hints + (pin ? 1 : 0),
      pinned: pin ? [...state.pinned, index] : state.pinned,
    });
  };

  const undo = (): void => {
    setState((now) => ({
      ...now,
      strokes: now.strokes.slice(0, -1),
      completed: now.completed.slice(0, -1),
      missed: null,
      flash: null,
    }));
  };
  const clear = (): void => {
    setState((now) => ({ ...EMPTY, totalMisses: now.totalMisses, hints: now.hints }));
  };
  const again = (): void => {
    setState(EMPTY);
  };
  const available = (i: number) => !state.completed.includes(i) && !state.pinned.includes(i);
  const target =
    state.flash !== null && available(state.flash)
      ? state.flash
      : model.medians.findIndex((_, i) => available(i));
  const hint = (): void => {
    if (target < 0) return;
    setState((now) => ({
      ...now,
      pinned: [...now.pinned, target],
      hints: now.hints + 1,
      flash: null,
      missed: null,
    }));
  };
  const check = (): void => {
    if (strokes.length > 0) {
      setState(finish(state));
    }
  };

  // How each drawn stroke did, once scored.
  const verdicts = new Map<number, Verdict>();
  for (const stroke of result?.strokes ?? []) {
    if (stroke.drawn !== null) {
      verdicts.set(stroke.drawn, stroke.verdict);
    }
  }
  const highlights = new Set(state.pinned);
  if (state.flash !== null) highlights.add(state.flash);

  const status = result
    ? t.score(result.score)
    : guided
      ? state.flash !== null && !state.pinned.includes(state.flash)
        ? t.missed
        : state.pinned.length > 0
          ? t.hintShown
          : t.guidedProgress(strokes.length, total)
      : t.strokeCount(strokes.length, total);

  return (
    <div className="writing-pad stack tight">
      <DrawSurface
        label={t.pad(model.char)}
        onStroke={onStroke}
        disabled={result !== null}
        className={result ? 'scored' : ''}
      >
        <g transform={OUTLINE_TRANSFORM}>
          {(mode === 'trace' || result) &&
            model.outlines.map((path, i) => <path key={i} className="model-stroke" d={path} />)}
          {guided &&
            !result &&
            state.completed.map((i) => (
              <path key={i} className="model-stroke done" d={model.outlines[i]} />
            ))}
          {guided &&
            !result &&
            Array.from(highlights, (i) => (
              <path key={'hint' + String(i)} className="model-stroke hint" d={model.outlines[i]} />
            ))}
        </g>
        {guided &&
          !result &&
          Array.from(highlights, (i) => {
            const start = model.medians[i]?.[0];
            return start ? (
              <circle key={i} className="hint-start" cx={start.x} cy={start.y} r={0.025} />
            ) : null;
          })}
        {(!guided || result) &&
          strokes.map((stroke, i) => (
            <InkStroke key={i} stroke={stroke} className={verdicts.get(i) ?? ''} />
          ))}
        {state.missed && (
          <InkStroke key={state.totalMisses} stroke={state.missed} className="missed" />
        )}
        {result &&
          model.medians.map((median, i) =>
            median[0] ? (
              <text key={i} className="stroke-number" x={median[0].x} y={median[0].y}>
                {i + 1}
              </text>
            ) : null,
          )}
      </DrawSurface>
      {result && !onResult && <ScoreView score={result} />}
      <p
        className={result && !onResult ? 'visually-hidden' : 'muted small pad-status'}
        role="status"
      >
        {status}
      </p>
      <div className="row tight wrap">
        {result ? (
          <button type="button" className="btn primary" onClick={again}>
            {t.again}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn ghost"
              onClick={undo}
              disabled={strokes.length === 0}
            >
              {t.undo}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={clear}
              disabled={
                strokes.length === 0 &&
                Object.keys(state.misses).length === 0 &&
                highlights.size === 0
              }
            >
              {t.clear}
            </button>
            {guided ? (
              <button type="button" className="btn" onClick={hint} disabled={target < 0}>
                {t.hint}
              </button>
            ) : (
              <button
                type="button"
                className="btn primary"
                onClick={check}
                disabled={strokes.length === 0}
              >
                {t.check}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
