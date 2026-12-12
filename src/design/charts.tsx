import { useId, useState, type JSX, type ReactNode } from 'react';
import { addDays, dayDate, daysBetween, weekdayOf } from '../engines/progress/days';

/**
 * Small hand-drawn SVG charts in the Paper & Ink style: thin marks, hairline
 * axes, a readout line for whatever is pointed at, and a table twin for every
 * chart so no value hides behind a hover.
 */

/** A ring that fills towards a goal, with the numbers in the middle. */
export function GoalRing({
  value,
  goal,
  label,
  size = 84,
}: {
  value: number;
  goal: number;
  label: string;
  size?: number;
}): JSX.Element {
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const share = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <svg
      className={`goal-ring${share >= 1 ? ' met' : ''}`}
      width={size}
      height={size}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      role="img"
      aria-label={label}
    >
      <circle
        className="goal-track"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
      />
      {share > 0 && (
        <circle
          className="goal-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${String(share * circumference)} ${String(circumference)}`}
          transform={`rotate(-90 ${String(size / 2)} ${String(size / 2)})`}
        />
      )}
      <text x="50%" y="47%" textAnchor="middle" dominantBaseline="central" className="goal-value">
        {value}
      </text>
      <text x="50%" y="70%" textAnchor="middle" dominantBaseline="central" className="goal-of">
        / {goal}
      </text>
    </svg>
  );
}

export interface Segment {
  key: string;
  value: number;
  label: string;
  /** A class from the state palette: mastered, learning, due, lapsed, track. */
  tone: 'mastered' | 'learning' | 'due' | 'lapsed' | 'track';
}

/** One whole split into parts: a thin bar with gaps between the parts. */
export function StackBar({ segments, label }: { segments: Segment[]; label: string }): JSX.Element {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div className="stack-bar" role="img" aria-label={label}>
      {total > 0 &&
        segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <span
              key={segment.key}
              className={`seg ${segment.tone}`}
              style={{ flexGrow: segment.value }}
              title={`${segment.label}: ${String(segment.value)}`}
            />
          ))}
    </div>
  );
}

export function Legend({
  items,
}: {
  items: { tone: Segment['tone']; label: string }[];
}): JSX.Element {
  return (
    <ul className="chart-legend">
      {items.map((item) => (
        <li key={item.tone + item.label}>
          <i className={`key ${item.tone}`} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** A table that says the same as the chart above it, closed by default. */
export function TableView({
  summary,
  head,
  rows,
}: {
  summary: string;
  head: string[];
  rows: (string | number)[][];
}): JSX.Element {
  return (
    <details className="table-view">
      <summary>{summary}</summary>
      {/* Wide tables scroll on their own rather than pushing the page sideways. */}
      <div className="table-scroll" role="region" aria-label={summary} tabIndex={0}>
        <table>
          <thead>
            <tr>
              {head.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export interface HeatDay {
  xp: number;
  frozen?: boolean;
}

/** XP needed for each shade: some study, half the goal, the goal, twice the goal. */
function heatLevels(goal: number): [number, number, number, number] {
  return goal > 0 ? [1, Math.max(2, Math.ceil(goal / 2)), goal, goal * 2] : [1, 10, 20, 40];
}

function levelOf(xp: number, levels: readonly number[]): number {
  let level = 0;
  for (const [i, threshold] of levels.entries()) {
    if (xp >= threshold) {
      level = i + 1;
    }
  }
  return level;
}

const CELL = 13;
const GAP = 3;
const LEFT = 28;
const TOP = 18;

/** A calendar of study days: one column per week, Monday at the top. */
export function Heatmap({
  days,
  today,
  weeks,
  goal,
  locale,
  label,
  describe,
  describeFrozen,
  less,
  more,
}: {
  days: ReadonlyMap<string, HeatDay>;
  today: string;
  weeks: number;
  goal: number;
  locale: string;
  label: string;
  describe: (date: string, xp: number) => string;
  describeFrozen: (date: string) => string;
  less: string;
  more: string;
}): JSX.Element {
  const [pointed, setPointed] = useState<string | null>(null);
  const levels = heatLevels(goal);
  const start = addDays(today, -(weekdayOf(today) + (weeks - 1) * 7));
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const width = LEFT + weeks * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  const cells: ReactNode[] = [];
  const months: ReactNode[] = [];
  let lastMonth = '';
  for (let week = 0; week < weeks; week += 1) {
    const monday = addDays(start, week * 7);
    const month = monday.slice(0, 7);
    if (month !== lastMonth) {
      if (week < weeks - 1) {
        months.push(
          <text key={month} x={LEFT + week * (CELL + GAP)} y={11} className="chart-axis">
            {monthFormat.format(dayDate(monday))}
          </text>,
        );
      }
      lastMonth = month;
    }
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const day = addDays(monday, weekday);
      if (daysBetween(day, today) < 0) {
        continue;
      }
      const entry = days.get(day);
      const level = levelOf(entry?.xp ?? 0, levels);
      cells.push(
        <rect
          key={day}
          x={LEFT + week * (CELL + GAP)}
          y={TOP + weekday * (CELL + GAP)}
          width={CELL}
          height={CELL}
          rx={3}
          className={`heat l${String(level)}${entry?.frozen ? ' frozen' : ''}${day === today ? ' today' : ''}`}
          onPointerEnter={() => {
            setPointed(day);
          }}
          onClick={() => {
            setPointed(day);
          }}
        />,
      );
    }
  }
  const pointedEntry = pointed ? days.get(pointed) : undefined;
  const readout = pointed
    ? pointedEntry?.frozen
      ? describeFrozen(dateFormat.format(dayDate(pointed)))
      : describe(dateFormat.format(dayDate(pointed)), pointedEntry?.xp ?? 0)
    : label;
  return (
    <figure className="chart heatmap">
      <div className="chart-scroll">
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
          {months}
          {[0, 2, 4].map((weekday) => (
            <text
              key={weekday}
              x={0}
              y={TOP + weekday * (CELL + GAP) + CELL - 2}
              className="chart-axis"
            >
              {weekdayFormat.format(dayDate(addDays(start, weekday)))}
            </text>
          ))}
          {cells}
        </svg>
      </div>
      <figcaption className="chart-foot">
        <span className="chart-readout" aria-live="polite">
          {readout}
        </span>
        <span className="heat-scale" aria-hidden="true">
          {less}
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} className={`heat-key l${String(level)}`} />
          ))}
          {more}
        </span>
      </figcaption>
    </figure>
  );
}

/** Cards due on each of the next days, as columns from a single baseline. */
export function Forecast({
  counts,
  today,
  locale,
  label,
  todayLabel,
  describe,
}: {
  counts: readonly number[];
  today: string;
  locale: string;
  label: string;
  todayLabel: string;
  describe: (date: string, count: number) => string;
}): JSX.Element {
  const [pointed, setPointed] = useState<number | null>(null);
  const titleId = useId();
  const slot = 26;
  const bar = 16;
  const plot = 84;
  const top = 16;
  const width = counts.length * slot;
  const height = top + plot + 20;
  const max = Math.max(1, ...counts);
  const peak = counts.indexOf(Math.max(...counts));
  const dateFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' });
  const shortDay = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const dateOf = (i: number): string => dateFormat.format(dayDate(addDays(today, i)));
  return (
    <figure className="chart forecast">
      <div className="chart-scroll">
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
          {counts.map((count, i) => {
            const h = count === 0 ? 0 : Math.max(4, (count / max) * plot);
            const x = i * slot + (slot - bar) / 2;
            const y = top + plot - h;
            const r = Math.min(4, h);
            const path =
              h === 0
                ? ''
                : `M${String(x)},${String(top + plot)} V${String(y + r)} Q${String(x)},${String(y)} ${String(x + r)},${String(y)} H${String(x + bar - r)} Q${String(x + bar)},${String(y)} ${String(x + bar)},${String(y + r)} V${String(top + plot)} Z`;
            const showValue = count > 0 && (i === 0 || i === peak);
            return (
              <g
                key={i}
                className={`forecast-col${pointed === i ? ' pointed' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={describe(i === 0 ? todayLabel : dateOf(i), count)}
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
                <rect x={i * slot} y={0} width={slot} height={height} fill="transparent" />
                {path !== '' && <path d={path} className={i === 0 ? 'bar today' : 'bar'} />}
                {showValue && (
                  <text x={x + bar / 2} y={y - 4} textAnchor="middle" className="chart-value">
                    {count}
                  </text>
                )}
                <text
                  x={x + bar / 2}
                  y={top + plot + 14}
                  textAnchor="middle"
                  className="chart-axis"
                >
                  {i === 0 ? '•' : shortDay.format(dayDate(addDays(today, i)))}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="chart-foot">
        <span className="chart-readout" aria-live="polite">
          {pointed === null
            ? label
            : describe(pointed === 0 ? todayLabel : dateOf(pointed), counts[pointed] ?? 0)}
        </span>
      </figcaption>
    </figure>
  );
}
