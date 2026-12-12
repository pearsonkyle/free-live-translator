import type { JSX } from 'react';
import { HEIGHT, WIDTH } from './geometry';

/** Small pieces the scenes are built from: windows, plants, lamps, tables, signs. */

const n = (value: number): string => String(value);

export function Window({
  x,
  y,
  w,
  h,
  curtains = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  curtains?: boolean;
}): JSX.Element {
  return (
    <g>
      <rect
        className="scene-far scene-frame"
        x={x - 4}
        y={y - 4}
        width={w + 8}
        height={h + 8}
        rx={3}
      />
      <rect className="scene-glass" x={x} y={y} width={w} height={h} />
      <path
        className="scene-glare"
        d={`M${n(x + w * 0.15)} ${n(y + h)} l${n(w * 0.3)} ${n(-h)} h${n(w * 0.12)} l${n(-w * 0.3)} ${n(h)} z`}
      />
      <path
        className="scene-far-line"
        d={`M${n(x + w / 2)} ${n(y)} v${n(h)} M${n(x)} ${n(y + h / 2)} h${n(w)}`}
      />
      {curtains && (
        <g>
          <path
            className="scene-far scene-curtain"
            d={`M${n(x - 8)} ${n(y - 8)} h${n(w * 0.26)} q-6 ${n(h * 0.5)} 2 ${n(h + 12)} h${n(-w * 0.26 + 6)} z`}
          />
          <path
            className="scene-far scene-curtain"
            d={`M${n(x + w + 8)} ${n(y - 8)} h${n(-w * 0.26)} q6 ${n(h * 0.5)} -2 ${n(h + 12)} h${n(w * 0.26 - 6)} z`}
          />
        </g>
      )}
    </g>
  );
}

export function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }): JSX.Element {
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${n(s)})`}>
      <path className="scene-far scene-leaf" d="M0 -18 q-20 -16 -16 -40 q14 10 16 40 z" />
      <path className="scene-far scene-leaf" d="M0 -18 q20 -18 18 -44 q-16 12 -18 44 z" />
      <path className="scene-far scene-leaf" d="M0 -18 q-4 -26 4 -52 q8 24 -4 52 z" />
      <path className="scene-far scene-pot" d="M-12 -20 h24 l-3 20 h-18 z" />
    </g>
  );
}

export function Pendant({ x, drop }: { x: number; drop: number }): JSX.Element {
  return (
    <g>
      <path className="scene-far-line" d={`M${n(x)} 0 v${n(drop)}`} />
      <path className="scene-far scene-lamp" d={`M${n(x - 14)} ${n(drop + 14)} q14 -24 28 0 z`} />
      <ellipse className="scene-bulb" cx={x} cy={drop + 15} rx={5} ry={2.5} />
    </g>
  );
}

export function WallClock({ x, y, r = 14 }: { x: number; y: number; r?: number }): JSX.Element {
  return (
    <g>
      <circle className="scene-far scene-paper" cx={x} cy={y} r={r} />
      <path
        className="scene-far-line"
        d={`M${n(x)} ${n(y)} v${n(-r * 0.6)} M${n(x)} ${n(y)} l${n(r * 0.45)} ${n(r * 0.25)}`}
      />
    </g>
  );
}

export function Frame({ x, y, w, h }: { x: number; y: number; w: number; h: number }): JSX.Element {
  return (
    <g>
      <rect className="scene-far scene-wood" x={x} y={y} width={w} height={h} rx={2} />
      <rect className="scene-sky-fill" x={x + 4} y={y + 4} width={w - 8} height={h - 8} />
      <path
        className="scene-far scene-hill"
        d={`M${n(x + 4)} ${n(y + h - 4)} l${n(w * 0.3)} ${n(-h * 0.45)} l${n(w * 0.2)} ${n(h * 0.25)} l${n(w * 0.15)} ${n(-h * 0.15)} l${n(w * 0.35 - 8)} ${n(h * 0.35)} z`}
      />
      <circle className="scene-sun" cx={x + w * 0.72} cy={y + h * 0.32} r={Math.min(w, h) * 0.1} />
    </g>
  );
}

/** Boxes and bottles on a shelf, in the six tone colours. */
export function Shelf({
  x,
  y,
  w,
  seed = 0,
}: {
  x: number;
  y: number;
  w: number;
  seed?: number;
}): JSX.Element {
  const items: JSX.Element[] = [];
  let at = x + 4;
  let i = seed;
  while (at < x + w - 12) {
    const width = 8 + ((i * 7) % 9);
    const height = 12 + ((i * 5) % 12);
    items.push(
      <rect
        key={at}
        className={`scene-far scene-item t${n((i % 6) + 1)}`}
        x={at}
        y={y - height}
        width={width}
        height={height}
        rx={i % 3 === 0 ? 4 : 1.5}
      />,
    );
    at += width + 3;
    i += 1;
  }
  return (
    <g>
      {items}
      <rect className="scene-far scene-wood" x={x} y={y} width={w} height={5} rx={1.5} />
    </g>
  );
}

export function Cup({
  x,
  y,
  steam = false,
}: {
  x: number;
  y: number;
  steam?: boolean;
}): JSX.Element {
  return (
    <g>
      {steam && (
        <path
          className="scene-steam"
          d={`M${n(x + 3)} ${n(y - 4)} q-3 -5 0 -10 M${n(x + 9)} ${n(y - 4)} q-3 -5 0 -10`}
        />
      )}
      <path
        className="scene-near scene-paper"
        d={`M${n(x)} ${n(y)} h13 v8 q0 6 -6.5 6 q-6.5 0 -6.5 -6 z`}
      />
      <path className="scene-near-line" d={`M${n(x + 13)} ${n(y + 2)} q6 1 0 7`} />
    </g>
  );
}

export function Bowl({
  x,
  y,
  fill = 'scene-paper',
}: {
  x: number;
  y: number;
  fill?: string;
}): JSX.Element {
  return (
    <g>
      <path className="scene-near scene-food" d={`M${n(x - 13)} ${n(y)} q13 -9 26 0 z`} />
      <path
        className={`scene-near ${fill}`}
        d={`M${n(x - 15)} ${n(y)} h30 q-2 11 -15 11 q-13 0 -15 -11 z`}
      />
    </g>
  );
}

export function Bush({ x, y, s = 1 }: { x: number; y: number; s?: number }): JSX.Element {
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${n(s)})`}>
      <path
        className="scene-near scene-bush"
        d="M-40 0 q-6 -22 14 -26 q4 -18 24 -14 q12 -16 28 -2 q20 -4 20 18 q14 6 8 24 z"
      />
    </g>
  );
}

export function Tree({
  x,
  y,
  s = 1,
  far = false,
}: {
  x: number;
  y: number;
  s?: number;
  far?: boolean;
}): JSX.Element {
  const layer = far ? 'scene-far' : 'scene-mid';
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${n(s)})`}>
      <path
        className={`${layer} scene-trunk`}
        d="M-5 0 v-36 q-10 -8 -12 -16 l4 -2 q4 8 10 10 v-6 h6 v18 q6 -4 10 -12 l4 2 q-4 10 -12 16 v26 z"
      />
      <circle className={`${layer} scene-canopy`} cx={-14} cy={-58} r={20} />
      <circle className={`${layer} scene-canopy`} cx={14} cy={-60} r={22} />
      <circle className={`${layer} scene-canopy`} cx={0} cy={-80} r={22} />
    </g>
  );
}

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }): JSX.Element {
  return (
    <path
      className="scene-cloud"
      transform={`translate(${n(x)} ${n(y)}) scale(${n(s)})`}
      d="M-24 0 q-8 0 -8 -7 q0 -8 9 -8 q2 -10 13 -10 q9 0 12 8 q4 -3 9 -1 q6 2 6 9 q6 1 6 5 q0 4 -6 4 z"
    />
  );
}

/** A counter or table top along the front, with its edge. */
export function Counter({
  y,
  from = 0,
  to = WIDTH,
  kind = 'scene-wood',
}: {
  y: number;
  from?: number;
  to?: number;
  kind?: string;
}): JSX.Element {
  return (
    <g>
      <rect
        className={`scene-near ${kind}`}
        x={from}
        y={y + 8}
        width={to - from}
        height={HEIGHT - y}
      />
      <rect
        className={`scene-near ${kind} top`}
        x={from - 4}
        y={y}
        width={to - from + 8}
        height={10}
        rx={3}
      />
    </g>
  );
}

export function RoundTable({ cy = 190 }: { cy?: number }): JSX.Element {
  return (
    <g>
      <ellipse className="scene-near scene-cloth" cx={180} cy={cy + 6} rx={168} ry={30} />
      <ellipse className="scene-near scene-cloth top" cx={180} cy={cy} rx={164} ry={26} />
    </g>
  );
}

/** A sign with a word on it. */
export function Sign({
  x,
  y,
  w,
  h,
  text,
  kind = 'scene-board',
  size = 16,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  kind?: string;
  size?: number;
}): JSX.Element {
  return (
    <g>
      <rect className={`scene-far ${kind}`} x={x} y={y} width={w} height={h} rx={4} />
      <text
        className="scene-sign"
        x={x + w / 2}
        y={y + h / 2 + size * 0.36}
        fontSize={size}
        textAnchor="middle"
        lang="zh-Hans"
      >
        {text}
      </text>
    </g>
  );
}
