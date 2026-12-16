import { useState, type JSX } from 'react';
import type { Point } from '../../engines/writing/geometry';
import {
  checkStroke,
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
  /** Guided mode: misses on the current stroke, in all, and hints shown. */
  misses: number;
  totalMisses: number;
  hints: number;
  hinted: boolean;
  /** The last missed stroke, shown briefly. */
  missed: Point[] | null;
}

const EMPTY: PadState = {
  strokes: [],
  result: null,
  misses: 0,
  totalMisses: 0,
  hints: 0,
  hinted: false,
  missed: null,
};

/** Misses on one stroke before guided mode shows it. */
export const MISSES_BEFORE_HINT = 2;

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

  const finish = (next: PadState): PadState => {
    const score = scoreCharacter(next.strokes, model.medians);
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
    const expected = model.medians[strokes.length];
    if (!expected) {
      return;
    }
    if (checkStroke(stroke, expected).pass) {
      const next: PadState = {
        ...state,
        strokes: [...strokes, stroke],
        misses: 0,
        hinted: false,
        missed: null,
      };
      setState(next.strokes.length === total ? finish(next) : next);
      return;
    }
    const misses = state.misses + 1;
    const showHint = misses >= MISSES_BEFORE_HINT && !state.hinted;
    setState({
      ...state,
      misses,
      totalMisses: state.totalMisses + 1,
      hinted: state.hinted || showHint,
      hints: state.hints + (showHint ? 1 : 0),
      missed: stroke,
    });
  };

  const undo = (): void => {
    setState((now) => ({ ...now, strokes: now.strokes.slice(0, -1), missed: null }));
  };
  const clear = (): void => {
    setState((now) => ({ ...EMPTY, totalMisses: now.totalMisses, hints: now.hints }));
  };
  const again = (): void => {
    setState(EMPTY);
  };
  const hint = (): void => {
    setState((now) => (now.hinted ? now : { ...now, hinted: true, hints: now.hints + 1 }));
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
  const next = guided && !result ? model.outlines[strokes.length] : undefined;
  const nextMedian = guided && !result ? model.medians[strokes.length] : undefined;

  const status = result
    ? t.score(result.score)
    : guided
      ? state.missed
        ? state.hinted
          ? t.hintShown
          : t.missed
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
            model.outlines
              .slice(0, strokes.length)
              .map((path, i) => <path key={i} className="model-stroke done" d={path} />)}
          {next !== undefined && state.hinted && <path className="model-stroke hint" d={next} />}
        </g>
        {nextMedian && state.hinted && nextMedian[0] && (
          <circle className="hint-start" cx={nextMedian[0].x} cy={nextMedian[0].y} r={0.025} />
        )}
        {!guided &&
          strokes.map((stroke, i) => (
            <InkStroke key={i} stroke={stroke} className={verdicts.get(i) ?? ''} />
          ))}
        {guided &&
          result &&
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
              disabled={strokes.length === 0 && !state.missed}
            >
              {t.clear}
            </button>
            {guided ? (
              <button type="button" className="btn" onClick={hint} disabled={state.hinted}>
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
