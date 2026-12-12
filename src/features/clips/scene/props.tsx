import type { JSX } from 'react';
import type { PropId } from '../../../content/clips';

/**
 * Things a scene cuts in to when their word is said, each drawn in a 64×64
 * box in the same flat style as the scenes. Classes give the colours:
 * pa paper, pk ink, pr red, pg green, pb blue, py yellow, pw wood, pl a line.
 */

const steam = (x: number): JSX.Element => (
  <path className="pl soft" d={`M${String(x)} 20 q-4 -5 0 -10 M${String(x + 7)} 20 q-4 -5 0 -10`} />
);

const chopsticks = (): JSX.Element => <path className="pl thick" d="M40 10 L52 38 M46 8 L56 36" />;

export const PROP_ART: Record<PropId, () => JSX.Element> = {
  coffee: () => (
    <g>
      <ellipse className="pa" cx={32} cy={52} rx={20} ry={5} />
      <path className="pa" d="M17 26 h28 v13 q0 11 -14 11 q-14 0 -14 -11 z" />
      <ellipse className="pw" cx={31} cy={26} rx={14} ry={3.2} />
      <path className="pl" d="M45 30 q10 1 0 11" />
      {steam(26)}
    </g>
  ),
  tea: () => (
    <g>
      <path className="pa" d="M16 28 h32 l-4 18 q-12 7 -24 0 z" />
      <ellipse className="pg" cx={32} cy={28} rx={16} ry={3.5} />
      <path className="pl soft" d="M20 38 h24" />
      {steam(27)}
    </g>
  ),
  phone: () => (
    <g>
      <rect className="pk" x={21} y={8} width={22} height={48} rx={5} />
      <rect className="pb" x={24.5} y={14} width={15} height={34} rx={2} />
      <circle className="pa" cx={32} cy={52} r={1.8} />
    </g>
  ),
  menu: () => (
    <g>
      <rect className="pr" x={14} y={8} width={36} height={48} rx={3} />
      <rect className="pa" x={18} y={13} width={28} height={38} rx={2} />
      <path className="pl" d="M22 21 h20 M22 28 h14 M22 35 h18 M22 42 h12" />
    </g>
  ),
  ticket: () => (
    <g>
      <path className="py" d="M8 20 h48 v8 a4 4 0 0 0 0 8 v8 h-48 v-8 a4 4 0 0 0 0 -8 z" />
      <path className="pl dash" d="M42 21 v22" />
      <path className="pl" d="M14 28 h20 M14 35 h14" />
    </g>
  ),
  bag: () => (
    <g>
      <path className="pl thick" d="M24 26 q0 -14 8 -14 q8 0 8 14" />
      <path className="pb" d="M15 24 h34 l3 32 h-40 z" />
      <path className="pl soft" d="M20 32 h24" />
    </g>
  ),
  book: () => (
    <g>
      <path className="pr" d="M8 18 q12 -5 24 1 q12 -6 24 -1 v34 q-12 -5 -24 1 q-12 -6 -24 -1 z" />
      <path className="pa" d="M11 17 q11 -4 21 1 v32 q-10 -5 -21 -1 z" />
      <path className="pa" d="M32 18 q10 -5 21 -1 v32 q-11 -4 -21 1 z" />
      <path className="pl soft" d="M15 25 h12 M15 31 h12 M37 25 h12 M37 31 h12" />
    </g>
  ),
  clock: () => (
    <g>
      <circle className="pa" cx={32} cy={32} r={22} />
      <path className="pl" d="M32 14 v4 M32 46 v4 M14 32 h4 M46 32 h4" />
      <path className="pl thick" d="M32 32 v-12 M32 32 l9 5" />
      <circle className="pk" cx={32} cy={32} r={2} />
    </g>
  ),
  calendar: () => (
    <g>
      <rect className="pa" x={12} y={14} width={40} height={40} rx={4} />
      <path className="pr" d="M12 18 q0 -4 4 -4 h32 q4 0 4 4 v8 h-40 z" />
      <path className="pl thick" d="M22 10 v8 M42 10 v8" />
      <path
        className="pl soft"
        d="M19 33 h4 M30 33 h4 M41 33 h4 M19 41 h4 M30 41 h4 M41 41 h4 M19 48 h4 M30 48 h4"
      />
    </g>
  ),
  map: () => (
    <g>
      <path className="pg" d="M8 18 l15 -5 l17 5 l16 -5 v35 l-16 5 l-17 -5 l-15 5 z" />
      <path className="pl soft" d="M23 13 v35 M40 18 v35" />
      <path className="pl dash red" d="M13 40 q10 -14 20 -6 q8 6 18 -10" />
      <path className="pr" d="M48 16 q-6 0 -6 6 q0 5 6 11 q6 -6 6 -11 q0 -6 -6 -6 z" />
    </g>
  ),
  medicine: () => (
    <g>
      <rect className="pa" x={14} y={20} width={24} height={34} rx={4} />
      <rect className="pr" x={12} y={12} width={28} height={10} rx={3} />
      <path className="pl thick red" d="M26 31 v14 M19 38 h14" />
      <rect
        className="pb"
        x={38}
        y={40}
        width={20}
        height={9}
        rx={4.5}
        transform="rotate(-30 48 44)"
      />
    </g>
  ),
  money: () => (
    <g>
      <rect className="pg" x={6} y={16} width={44} height={26} rx={3} />
      <circle className="pa" cx={28} cy={29} r={7} />
      <path className="pl soft" d="M11 21 h6 M39 37 h6" />
      <circle className="py" cx={46} cy={46} r={10} />
      <path className="pl" d="M43 42 l3 4 l3 -4 M46 46 v6 M42.5 48 h7" />
    </g>
  ),
  rice: () => (
    <g>
      {chopsticks()}
      <path className="pa" d="M12 30 q20 -18 40 0 z" />
      <path className="pb" d="M10 30 h44 q-2 20 -22 20 q-20 0 -22 -20 z" />
      <path className="pl soft" d="M18 38 q14 6 28 0" />
    </g>
  ),
  noodles: () => (
    <g>
      {chopsticks()}
      <path className="py" d="M12 30 q20 -10 40 0 z" />
      <path className="pl" d="M16 29 q3 -6 6 0 q3 -6 6 0 q3 -6 6 0 q3 -6 6 0 q3 -6 6 0" />
      <path className="pr" d="M10 30 h44 q-2 20 -22 20 q-20 0 -22 -20 z" />
      <path className="pl soft" d="M18 38 q14 6 28 0" />
    </g>
  ),
  dumplings: () => (
    <g>
      <ellipse className="pa" cx={32} cy={46} rx={26} ry={8} />
      <path className="pa" d="M10 42 q8 -16 18 0 z" />
      <path className="pa" d="M24 38 q8 -18 18 0 z" />
      <path className="pa" d="M37 42 q8 -16 18 0 z" />
      <path className="pl soft" d="M16 37 v4 M31 32 v5 M44 37 v4" />
    </g>
  ),
  umbrella: () => (
    <g>
      <path className="pl thick" d="M32 32 v17 q0 6 -6 6" />
      <path
        className="pb"
        d="M8 32 q24 -30 48 0 q-6 -5 -12 0 q-6 -5 -12 0 q-6 -5 -12 0 q-6 -5 -12 0 z"
      />
    </g>
  ),
  ball: () => (
    <g>
      <circle className="py" cx={32} cy={32} r={20} />
      <path className="pl" d="M12 32 h40 M32 12 v40 M18 18 q10 14 0 28 M46 18 q-10 14 0 28" />
    </g>
  ),
  cake: () => (
    <g>
      <path className="py" d="M31 12 q-3 4 1 7 q3 -3 -1 -7 z" />
      <path className="pl" d="M32 19 v7" />
      <rect className="pa" x={12} y={26} width={40} height={12} rx={3} />
      <rect className="pr" x={10} y={38} width={44} height={14} rx={3} />
      <path className="pl soft" d="M12 32 q5 4 10 0 q5 4 10 0 q5 4 10 0 q5 4 10 0" />
    </g>
  ),
  gift: () => (
    <g>
      <rect className="pr" x={12} y={26} width={40} height={28} rx={3} />
      <rect className="pr" x={9} y={20} width={46} height={9} rx={2} />
      <path className="py" d="M28 20 h8 v34 h-8 z" />
      <path className="pl" d="M32 20 q-12 -12 -12 -2 q0 4 12 2 q12 2 12 -2 q0 -10 -12 2" />
    </g>
  ),
  computer: () => (
    <g>
      <rect className="pk" x={14} y={12} width={36} height={26} rx={3} />
      <rect className="pb" x={18} y={16} width={28} height={18} rx={1} />
      <path className="pa" d="M8 46 l6 -8 h36 l6 8 z" />
    </g>
  ),
  key: () => (
    <g>
      <circle className="py" cx={20} cy={32} r={11} />
      <circle className="pa" cx={20} cy={32} r={4} />
      <path className="py" d="M30 29 h26 v6 h-4 v6 h-5 v-6 h-4 v4 h-5 v-4 h-8 z" />
    </g>
  ),
  train: () => (
    <g>
      <rect className="pb" x={14} y={8} width={36} height={42} rx={10} />
      <rect className="pa" x={19} y={15} width={26} height={14} rx={3} />
      <circle className="py" cx={22} cy={40} r={3} />
      <circle className="py" cx={42} cy={40} r={3} />
      <path className="pl thick" d="M20 50 l-6 8 M44 50 l6 8 M12 58 h40" />
    </g>
  ),
  car: () => (
    <g>
      <path className="pr" d="M6 42 v-8 q0 -4 4 -5 l8 -2 l8 -10 h16 l8 10 l6 2 q4 1 4 5 v8 z" />
      <path className="pa" d="M24 27 l5 -7 h6 v7 z M38 27 v-7 h3 l5 7 z" />
      <circle className="pk" cx={18} cy={44} r={6} />
      <circle className="pk" cx={46} cy={44} r={6} />
      <circle className="pa" cx={18} cy={44} r={2} />
      <circle className="pa" cx={46} cy={44} r={2} />
    </g>
  ),
  water: () => (
    <g>
      <rect className="pb dark" x={26} y={6} width={12} height={7} rx={2} />
      <path
        className="pb"
        d="M24 13 h16 q4 4 4 10 v28 q0 5 -5 5 h-14 q-5 0 -5 -5 v-28 q0 -6 4 -10 z"
      />
      <rect className="pa" x={20} y={30} width={24} height={12} />
    </g>
  ),
  fruit: () => (
    <g>
      <path className="pl thick" d="M32 20 q1 -6 4 -9" />
      <path className="pg" d="M34 16 q8 -8 14 -2 q-7 6 -14 2 z" />
      <path
        className="pr"
        d="M32 22 q-6 -4 -12 -1 q-9 5 -6 18 q3 14 12 15 q4 0 6 -2 q2 2 6 2 q9 -1 12 -15 q3 -13 -6 -18 q-6 -3 -12 1 z"
      />
    </g>
  ),
  clothes: () => (
    <path className="pg" d="M24 10 q8 6 16 0 l16 8 l-6 12 l-6 -3 v28 h-24 v-28 l-6 3 l-6 -12 z" />
  ),
  pen: () => (
    <g transform="rotate(-40 32 32)">
      <rect className="pb" x={26} y={6} width={12} height={40} rx={3} />
      <path className="pa" d="M26 46 h12 l-6 12 z" />
      <rect className="pk" x={26} y={14} width={12} height={4} />
    </g>
  ),
  thermometer: () => (
    <g>
      <rect className="pa" x={27} y={6} width={10} height={40} rx={5} />
      <circle className="pr" cx={32} cy={50} r={8} />
      <rect className="pr" x={30} y={22} width={4} height={26} />
      <path className="pl soft" d="M37 14 h4 M37 22 h4 M37 30 h4 M37 38 h4" />
    </g>
  ),
  bike: () => (
    <g>
      <circle className="pl thick" cx={16} cy={42} r={11} />
      <circle className="pl thick" cx={48} cy={42} r={11} />
      <path
        className="pl thick blue"
        d="M16 42 l10 -18 h16 l6 18 M26 24 l8 18 l8 -18 M22 18 h8 M42 24 l-2 -8 h6"
      />
    </g>
  ),
  letter: () => (
    <g>
      <rect className="pa" x={8} y={16} width={48} height={34} rx={3} />
      <path className="pl" d="M8 18 l24 18 l24 -18" />
      <rect className="pr" x={42} y={20} width={9} height={10} />
    </g>
  ),
};
