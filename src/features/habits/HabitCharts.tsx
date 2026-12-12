import { useCallback, useId, useRef, useState, type JSX, type RefCallback } from 'react';

/**
 * Charts for Me → Your habits, in the style of src/design/charts.tsx: one hue,
 * thin marks with rounded ends on a hairline baseline, text in text colours,
 * a readout line for the pointed mark and a table twin beside each chart.
 */

const GAP = 2;
const LEFT = 26;
const TOP = 14;

/** The width of the element, followed as it changes; `fallback` where it cannot be measured. */
function useWidth(fallback: number): [RefCallback<HTMLElement>, number] {
  const [width, setWidth] = useState(fallback);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }
    observer.current = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width ?? 0;
      if (measured > 0) {
        setWidth(Math.floor(measured));
      }
    });
    observer.current.observe(element);
  }, []);
  return [ref, width];
}

function level(count: number, max: number): number {
  if (count <= 0 || max <= 0) {
    return 0;
  }
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

/** Seven rows (Monday first) of 24 hours. */
export function HourGrid({
  grid,
  weekdays,
  label,
  describe,
  less,
  more,
}: {
  grid: readonly (readonly number[])[];
  /** Short weekday names, Monday first. */
  weekdays: readonly string[];
  label: string;
  describe: (weekday: number, hour: number, count: number) => string;
  less: string;
  more: string;
}): JSX.Element {
  const [pointed, setPointed] = useState<[number, number] | null>(null);
  const [scrollRef, room] = useWidth(LEFT + 24 * 13);
  // Cells fill the width, from 11 px (scrolling on the smallest phones) to 20 px.
  const CELL = Math.max(11, Math.min(20, Math.floor((room - LEFT) / 24) - GAP));
  const counts = grid.flat();
  const max = Math.max(0, ...counts);
  const busiest = counts.indexOf(max);
  const width = LEFT + 24 * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  const shown = pointed ?? (max > 0 ? [Math.floor(busiest / 24), busiest % 24] : null);
  return (
    <figure className="chart hour-grid">
      <div className="chart-scroll" ref={scrollRef}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${String(width)} ${String(height)}`}
          role="img"
          aria-label={label}
          onPointerLeave={() => {
            setPointed(null);
          }}
        >
          {[0, 6, 12, 18].map((hour) => (
            <text key={hour} x={LEFT + hour * (CELL + GAP)} y={9} className="chart-axis">
              {String(hour).padStart(2, '0')}
            </text>
          ))}
          {weekdays.map((name, weekday) => (
            <text
              key={name}
              x={0}
              y={TOP + weekday * (CELL + GAP) + CELL - 2}
              className="chart-axis"
            >
              {name}
            </text>
          ))}
          {grid.map((row, weekday) =>
            row.map((count, hour) => (
              <rect
                key={`${String(weekday)}-${String(hour)}`}
                x={LEFT + hour * (CELL + GAP)}
                y={TOP + weekday * (CELL + GAP)}
                width={CELL}
                height={CELL}
                rx={2}
                className={`heat l${String(level(count, max))}`}
                onPointerEnter={() => {
                  setPointed([weekday, hour]);
                }}
                onClick={() => {
                  setPointed([weekday, hour]);
                }}
              />
            )),
          )}
        </svg>
      </div>
      <figcaption className="chart-foot">
        <span className="chart-readout" aria-live="polite">
          {shown ? describe(shown[0], shown[1], grid[shown[0]]?.[shown[1]] ?? 0) : label}
        </span>
        <span className="heat-scale" aria-hidden="true">
          {less}
          {[0, 1, 2, 3, 4].map((step) => (
            <i key={step} className={`heat-key l${String(step)}`} />
          ))}
          {more}
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Columns from one baseline. A missing value (not enough data) leaves a gap
 * with a short tick, so it is not read as zero.
 */
export function Columns({
  values,
  ticks,
  label,
  describe,
  max,
  format,
  slot = 30,
  widest = 64,
  focus = 'peak',
}: {
  values: readonly (number | null)[];
  /** One short label under each column. */
  ticks: readonly string[];
  label: string;
  describe: (index: number) => string;
  /** The top of the scale; the largest value by default. */
  max?: number;
  /** The value printed over the last column and the tallest one. */
  format: (value: number) => string;
  /** The narrowest and widest place for one column; columns share the width between. */
  slot?: number;
  widest?: number;
  /** The column the readout describes until another is pointed at. */
  focus?: 'peak' | 'last';
}): JSX.Element {
  const [pointed, setPointed] = useState<number | null>(null);
  const titleId = useId();
  const [scrollRef, room] = useWidth(values.length * slot);
  const place = Math.max(slot, Math.min(widest, Math.floor(room / Math.max(1, values.length))));
  const bar = Math.min(24, Math.round(place * 0.45));
  const plot = 84;
  const top = 16;
  const width = values.length * place;
  const height = top + plot + 20;
  const present = values.filter((value): value is number => value !== null);
  const scale = max ?? Math.max(1e-9, ...present);
  const peak = present.length > 0 ? values.indexOf(Math.max(...present)) : -1;
  const last = values.length - 1 - [...values].reverse().findIndex((value) => value !== null);
  const resting = focus === 'last' ? (last < values.length ? last : -1) : peak;
  return (
    <figure className="chart columns">
      <div className="chart-scroll" ref={scrollRef}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${String(width)} ${String(height)}`}
          role="group"
          aria-labelledby={titleId}
          onPointerLeave={() => {
            setPointed(null);
          }}
        >
          <title id={titleId}>{label}</title>
          <line x1={0} x2={width} y1={top + plot} y2={top + plot} className="chart-baseline" />
          {values.map((value, i) => {
            const x = i * place + (place - bar) / 2;
            const h = value === null || value <= 0 ? 0 : Math.max(3, (value / scale) * plot);
            const y = top + plot - h;
            const r = Math.min(4, h);
            const path =
              h === 0
                ? ''
                : `M${String(x)},${String(top + plot)} V${String(y + r)} Q${String(x)},${String(y)} ${String(x + r)},${String(y)} H${String(x + bar - r)} Q${String(x + bar)},${String(y)} ${String(x + bar)},${String(y + r)} V${String(top + plot)} Z`;
            const showValue = value !== null && value > 0 && (i === last || i === peak);
            return (
              <g
                key={i}
                className={`column${pointed === i ? ' pointed' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={describe(i)}
                onPointerEnter={() => {
                  setPointed(i);
                }}
                onFocus={() => {
                  setPointed(i);
                }}
                onBlur={() => {
                  setPointed(null);
                }}
              >
                <rect x={i * place} y={0} width={place} height={height} fill="transparent" />
                {path !== '' && <path d={path} className="bar" />}
                {value === null && (
                  <line
                    x1={x + bar / 2 - 3}
                    x2={x + bar / 2 + 3}
                    y1={top + plot - 3}
                    y2={top + plot - 3}
                    className="chart-missing"
                  />
                )}
                {showValue && (
                  <text x={x + bar / 2} y={y - 4} textAnchor="middle" className="chart-value">
                    {format(value)}
                  </text>
                )}
                <text
                  x={x + bar / 2}
                  y={top + plot + 14}
                  textAnchor="middle"
                  className="chart-axis"
                >
                  {ticks[i] ?? ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="chart-foot">
        <span className="chart-readout" aria-live="polite">
          {pointed !== null ? describe(pointed) : resting >= 0 ? describe(resting) : label}
        </span>
      </figcaption>
    </figure>
  );
}

/** One row per activity: the finished share over what was opened. */
export function FinishBars({
  rows,
}: {
  rows: readonly { label: string; opened: number; finished: number; detail: string }[];
}): JSX.Element {
  const most = Math.max(1, ...rows.map((row) => row.opened));
  return (
    <ul className="finish-bars">
      {rows.map((row) => (
        <li key={row.label}>
          <span className="finish-label">{row.label}</span>
          <span className="finish-track" aria-hidden="true">
            <span style={{ inlineSize: `${String((row.opened / most) * 100)}%` }}>
              {row.finished > 0 && (
                <i style={{ inlineSize: `${String((row.finished / row.opened) * 100)}%` }} />
              )}
            </span>
          </span>
          <span className="finish-detail">{row.detail}</span>
        </li>
      ))}
    </ul>
  );
}
