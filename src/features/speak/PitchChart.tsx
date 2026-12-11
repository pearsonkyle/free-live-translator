import type { JSX } from 'react';
import { resampleValues } from '../../engines/pitch/dtw';
import { TONE_SHAPES, type ToneSystem } from '../../engines/pitch/tones';

/**
 * Pitch on the five-level tone scale: for each syllable, the tone's shape
 * dashed in its tone colour and the learner's voice solid on top. While
 * recording, the voice so far is drawn across the whole width instead.
 */

const WIDTH = 320;
const HEIGHT = 180;
const LEFT = 30;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 22;
const PLOT_W = WIDTH - LEFT - RIGHT;
const PLOT_H = HEIGHT - TOP - BOTTOM;

const y = (value: number): number => {
  const clamped = Math.max(0.5, Math.min(5.5, value));
  return TOP + ((5.5 - clamped) / 5) * PLOT_H;
};

const points = (values: readonly number[], x0: number, width: number): string =>
  values
    .map((value, i) => {
      const x = x0 + (values.length === 1 ? width / 2 : (i / (values.length - 1)) * width);
      return `${x.toFixed(1)},${y(value).toFixed(1)}`;
    })
    .join(' ');

export interface ChartSyllable {
  /** The tone asked for, as said; 0 or 5 for neutral (no shape drawn). */
  expected: number;
  /** The voice on the 1–5 scale; empty when nothing was heard. */
  contour: readonly number[];
  label: string;
}

export function PitchChart({
  system,
  syllables,
  live,
  label,
}: {
  system: ToneSystem;
  syllables: readonly ChartSyllable[];
  /** While recording: the voice so far on the 1–5 scale, null for unvoiced frames. */
  live?: readonly (number | null)[] | undefined;
  label: string;
}): JSX.Element {
  const slot = PLOT_W / Math.max(1, syllables.length);
  const pad = Math.min(14, slot * 0.12);
  return (
    <svg
      className="pitch-chart"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      role="img"
      aria-label={label}
    >
      {[1, 2, 3, 4, 5].map((level) => (
        <g key={level} className="pitch-level">
          <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(level)} y2={y(level)} />
          <text x={LEFT - 8} y={y(level)}>
            {level}
          </text>
        </g>
      ))}
      {live
        ? (() => {
            // Unvoiced frames break the line into pieces.
            const pieces: { start: number; values: number[] }[] = [];
            live.forEach((value, i) => {
              if (value === null) {
                return;
              }
              const last = pieces[pieces.length - 1];
              if (last && last.start + last.values.length === i) {
                last.values.push(value);
              } else {
                pieces.push({ start: i, values: [value] });
              }
            });
            const span = Math.max(live.length, 200);
            return pieces.map((piece) => (
              <polyline
                key={piece.start}
                className="pitch-voice"
                points={points(
                  piece.values,
                  LEFT + (piece.start / span) * PLOT_W,
                  ((piece.values.length - 1) / span) * PLOT_W,
                )}
              />
            ));
          })()
        : syllables.map((syllable, i) => {
            const x0 = LEFT + i * slot + pad;
            const width = slot - 2 * pad;
            const shape = TONE_SHAPES[system][syllable.expected];
            return (
              <g key={i}>
                {shape && (
                  <polyline
                    className={`pitch-target tone-line-${String(syllable.expected)}`}
                    points={points(resampleValues(shape, 20), x0, width)}
                  />
                )}
                {syllable.contour.length > 1 && (
                  <polyline className="pitch-voice" points={points(syllable.contour, x0, width)} />
                )}
                <text className="pitch-label" x={x0 + width / 2} y={HEIGHT - 6}>
                  {syllable.label}
                </text>
              </g>
            );
          })}
    </svg>
  );
}
