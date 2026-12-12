import { useEffect, useId, useMemo, useRef, type JSX } from 'react';
import { barSyllables, liveBars, WAVE_BARS, type WaveLine } from './waveLine';

const WIDTH = 560;
const HEIGHT = 96;
/** The midline sits low: bars rise above it, and a softer echo hangs below. */
const MID = 62;
const RISE = 56;
const ECHO = 0.45;
const SLOT = WIDTH / WAVE_BARS;
const BAR = SLOT * 0.58;
/** Readings closer than this share of the width take turns instead of all showing. */
const CROWDED = 0.085;

const toneColour = (tone: number): string => `var(--tone-${String(tone)})`;

function Bars({
  bars,
  colours,
  className,
}: {
  bars: readonly number[];
  colours: readonly string[];
  className: string;
}): JSX.Element {
  return (
    <g className={className}>
      {bars.map((value, i) => {
        const x = i * SLOT + (SLOT - BAR) / 2;
        const up = Math.max(2, value * RISE);
        const down = Math.max(1.5, up * ECHO);
        const fill = colours[i] ?? 'currentColor';
        return (
          <g key={i} fill={fill}>
            <rect x={x} y={MID - up} width={BAR} height={up} rx={BAR / 2} />
            <rect className="wave-echo" x={x} y={MID + 2} width={BAR} height={down} rx={BAR / 2} />
          </g>
        );
      })}
    </g>
  );
}

/**
 * A spoken line as an asymmetric waveform: tall bars above the line, a soft
 * echo below. While the other person speaks, the bars fill in from left to
 * right, each syllable in its tone colour with its reading beneath; while
 * the learner speaks, the bars follow the microphone. At rest it lies flat
 * and still. With reduced motion nothing sweeps: the whole line is shown.
 */
export function VoiceWave({
  line,
  live,
  toneColours,
  reduceMotion,
  label,
}: {
  line: WaveLine | null;
  /** Microphone loudness while the learner speaks, oldest first; null when not recording. */
  live: readonly number[] | null;
  toneColours: boolean;
  reduceMotion: boolean;
  label: string;
}): JSX.Element {
  const clipId = `wave-clip-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const reveal = useRef<SVGRectElement | null>(null);
  const readings = useRef<HTMLDivElement | null>(null);

  const owners = useMemo(() => (line ? barSyllables(line) : []), [line]);
  const colours = useMemo(
    () =>
      owners.map((owner) => {
        if (owner < 0) {
          return 'var(--c-line)';
        }
        return toneColours ? toneColour(line?.syllables[owner]?.tone ?? 0) : 'var(--c-accent)';
      }),
    [owners, line, toneColours],
  );

  const centres = useMemo(
    () =>
      line
        ? line.syllables.map((syllable) => (syllable.start + syllable.end) / 2 / line.duration)
        : [],
    [line],
  );
  const crowded = centres.some((centre, i) => i > 0 && centre - (centres[i - 1] ?? 0) < CROWDED);

  // Sweep the bright bars across as the line is said, and mark the syllable being said.
  useEffect(() => {
    const rect = reveal.current;
    if (!line || !rect) {
      return;
    }
    const mark = (current: number): void => {
      const row = readings.current;
      if (!row) {
        return;
      }
      Array.from(row.children).forEach((child, i) => {
        child.classList.toggle('now', i === current);
      });
    };
    if (reduceMotion) {
      rect.setAttribute('width', String(WIDTH));
      mark(-1);
      return;
    }
    let frame = 0;
    const step = (): void => {
      const seconds = (performance.now() - line.startedAt) / 1000;
      const share = Math.max(0, Math.min(1, seconds / line.duration));
      rect.setAttribute('width', String(share * WIDTH));
      mark(
        share >= 1
          ? -1
          : line.syllables.findIndex(
              (syllable) => seconds >= syllable.start && seconds < syllable.end,
            ),
      );
      if (share < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    step();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [line, reduceMotion]);

  const mode = live ? 'listening' : line ? 'speaking' : 'idle';
  const bars = live
    ? liveBars(live)
    : line
      ? line.bars
      : Array.from({ length: WAVE_BARS }, () => 0.035);

  return (
    <figure className={`voice-wave ${mode}`}>
      <svg
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        role="img"
        aria-label={label}
        preserveAspectRatio="xMidYMid meet"
      >
        <line className="wave-mid" x1="0" x2={WIDTH} y1={MID + 0.5} y2={MID + 0.5} />
        {line && !live ? (
          <>
            <defs>
              <clipPath id={clipId}>
                <rect ref={reveal} x="0" y="0" width="0" height={HEIGHT} />
              </clipPath>
            </defs>
            <Bars bars={bars} colours={colours} className="wave-ahead" />
            <g clipPath={`url(#${clipId})`}>
              <Bars bars={bars} colours={colours} className="wave-said" />
            </g>
          </>
        ) : (
          <Bars bars={bars} colours={[]} className={live ? 'wave-live' : 'wave-rest'} />
        )}
      </svg>
      {line && !live && (
        <div
          ref={readings}
          className={`wave-readings${crowded ? ' crowded' : ''}${reduceMotion ? ' still' : ''}`}
          aria-hidden="true"
        >
          {line.syllables.map((syllable, i) => (
            <span
              key={i}
              className={toneColours && syllable.tone > 0 ? `t${String(syllable.tone)}` : ''}
              style={{ left: `${String((centres[i] ?? 0) * 100)}%` }}
            >
              {syllable.reading}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}

/** A small still waveform, for cards that lead to Talk. */
export function WaveGlyph({ size = 44 }: { size?: number }): JSX.Element {
  const bars = [0.35, 0.7, 1, 0.55, 0.85, 0.4, 0.65, 0.3];
  const tones = [1, 1, 3, 3, 4, 4, 2, 2];
  return (
    <svg
      className="wave-glyph"
      width={size}
      height={size}
      viewBox="0 0 44 44"
      aria-hidden="true"
      focusable="false"
    >
      {bars.map((value, i) => {
        const up = value * 22;
        const x = 4 + i * 4.6;
        return (
          <g key={i} fill={toneColour(tones[i] ?? 0)}>
            <rect x={x} y={28 - up} width="3" height={up} rx="1.5" />
            <rect x={x} y={29.5} width="3" height={up * ECHO} rx="1.5" opacity="0.45" />
          </g>
        );
      })}
    </svg>
  );
}
