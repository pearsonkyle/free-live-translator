import type { JSX } from 'react';
import type { SceneId, Speaker, Spot } from '../../content/clips';

/**
 * Our own scene drawings, in the Paper & Ink style: flat shapes with ink
 * outlines, coloured from the theme so they follow it (and its dark modes).
 * The speaker of the current line is outlined in the accent colour with a
 * speech bubble.
 */

const WIDTH = 360;
const HEIGHT = 220;
const FLOOR = 168;
const X: Record<Spot, number> = { left: 78, middle: 180, right: 282 };
/** Clothes take the tone colours, softened into the surface. */
const CLOTHES = ['var(--tone-4)', 'var(--tone-2)', 'var(--tone-6)'];

interface Layers {
  back: () => JSX.Element;
  /** In front of the people: counters and tables. */
  front: () => JSX.Element;
}

const PROPS: Record<SceneId, Layers> = {
  cafe: {
    back: () => (
      <g>
        <rect className="scene-prop" x={128} y={30} width={104} height={56} rx={6} />
        <text className="scene-sign" x={180} y={54} textAnchor="middle" lang="zh-Hans">
          咖啡
        </text>
        <text className="scene-sign small" x={180} y={74} textAnchor="middle">
          ¥20 · ¥15 · ¥12
        </text>
      </g>
    ),
    front: () => (
      <g>
        <rect className="scene-prop" x={20} y={136} width={320} height={40} rx={4} />
        <rect className="scene-prop dark" x={150} y={112} width={36} height={24} rx={3} />
        <path className="scene-prop" d="M206 120 h16 v16 h-16 z M222 124 q8 3 0 8" />
        <path className="scene-steam" d="M210 116 q-4 -6 0 -12 M216 116 q-4 -6 0 -12" />
      </g>
    ),
  },
  office: {
    back: () => (
      <g>
        <rect className="scene-prop window" x={24} y={22} width={92} height={64} rx={4} />
        <path className="scene-line" d="M70 22 v64 M24 54 h92" />
        <circle className="scene-prop" cx={300} cy={42} r={20} />
        <path className="scene-line" d="M300 42 v-12 M300 42 h-10" />
        <path className="scene-leaf" d="M180 168 q-14 -30 0 -52 q14 22 0 52" />
      </g>
    ),
    front: () => (
      <g>
        <rect className="scene-prop" x={8} y={146} width={344} height={10} rx={3} />
        <path className="scene-line" d="M24 156 v30 M336 156 v30" />
        <rect className="scene-prop dark" x={110} y={104} width={60} height={38} rx={4} />
        <rect className="scene-screen" x={115} y={109} width={50} height={27} rx={2} />
        <path className="scene-line" d="M140 142 v4" />
      </g>
    ),
  },
  family: {
    back: () => (
      <g>
        <path className="scene-line" d="M180 0 v20" />
        <path className="scene-lamp" d="M158 36 q22 -24 44 0 z" />
        <rect className="scene-prop" x={262} y={24} width={52} height={40} rx={3} />
        <circle className="scene-leaf" cx={278} cy={46} r={6} />
        <circle className="scene-leaf" cx={296} cy={44} r={8} />
      </g>
    ),
    front: () => (
      <g>
        <ellipse className="scene-prop" cx={180} cy={164} rx={160} ry={22} />
        <ellipse className="scene-dish" cx={124} cy={160} rx={18} ry={6} />
        <ellipse className="scene-dish" cx={180} cy={158} rx={22} ry={7} />
        <ellipse className="scene-dish" cx={236} cy={160} rx={18} ry={6} />
      </g>
    ),
  },
  taxi: {
    back: () => (
      <g>
        <path className="scene-prop window" d="M24 14 h312 l-16 70 h-280 z" />
        <path className="scene-road" d="M168 84 l14 -52 h-4 l-24 52 z" />
        <rect className="scene-prop" x={150} y={4} width={60} height={18} rx={4} />
        <text className="scene-sign small" x={180} y={17} textAnchor="middle">
          TAXI
        </text>
        <rect className="scene-seat" x={42} y={90} width={72} height={78} rx={10} />
        <rect className="scene-seat" x={246} y={90} width={72} height={78} rx={10} />
      </g>
    ),
    front: () => <circle className="scene-wheel" cx={96} cy={170} r={22} />,
  },
  dimsum: {
    back: () => (
      <g>
        <path className="scene-line" d="M60 0 v14 M300 0 v14" />
        <ellipse className="scene-lantern" cx={60} cy={30} rx={16} ry={18} />
        <ellipse className="scene-lantern" cx={300} cy={30} rx={16} ry={18} />
      </g>
    ),
    front: () => (
      <g>
        <ellipse className="scene-prop" cx={180} cy={166} rx={160} ry={22} />
        <rect className="scene-basket" x={130} y={142} width={40} height={16} rx={4} />
        <rect className="scene-basket" x={132} y={128} width={36} height={14} rx={4} />
        <rect className="scene-basket" x={180} y={144} width={40} height={16} rx={4} />
        <path className="scene-prop" d="M232 158 q0 -20 16 -20 q16 0 16 20 z M264 146 l10 -6" />
      </g>
    ),
  },
};

function Figure({
  speaker,
  index,
  speaking,
}: {
  speaker: Speaker;
  index: number;
  speaking: boolean;
}): JSX.Element {
  const x = X[speaker.spot];
  return (
    <g className={speaking ? 'scene-figure speaking' : 'scene-figure'}>
      <path
        className="scene-body"
        style={{
          fill: `color-mix(in oklab, ${CLOTHES[index % CLOTHES.length] ?? 'var(--c-soft)'} 45%, var(--c-surface))`,
        }}
        d={`M${String(x - 30)} ${String(FLOOR + 30)} q0 -58 30 -58 q30 0 30 58 z`}
      />
      <circle className="scene-head" cx={x} cy={FLOOR - 52} r={20} />
      <circle className="scene-eye" cx={x - 7} cy={FLOOR - 55} r={2} />
      <circle className="scene-eye" cx={x + 7} cy={FLOOR - 55} r={2} />
      {speaking ? (
        <ellipse className="scene-mouth" cx={x} cy={FLOOR - 44} rx={4} ry={3} />
      ) : (
        <path className="scene-line" d={`M${String(x - 5)} ${String(FLOOR - 44)} h10`} />
      )}
      {speaking && (
        <g className="scene-bubble">
          <path
            d={`M${String(x + 14)} ${String(FLOOR - 96)} h44 q8 0 8 8 v14 q0 8 -8 8 h-30 l-10 8 v-8 h-4 q-8 0 -8 -8 v-14 q0 -8 8 -8 z`}
          />
          <text x={x + 36} y={FLOOR - 80} textAnchor="middle">
            …
          </text>
        </g>
      )}
    </g>
  );
}

export function SceneArt({
  scene,
  speakers,
  speaking,
  label,
}: {
  scene: SceneId;
  speakers: readonly Speaker[];
  /** The id of the speaker of the current line. */
  speaking: string | null;
  /** What the picture shows; without one it is decoration. */
  label?: string | undefined;
}): JSX.Element {
  const { back: Back, front: Front } = PROPS[scene];
  return (
    <svg
      className={`scene-art scene-${scene}`}
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <rect className="scene-wall" x={0} y={0} width={WIDTH} height={FLOOR} />
      <rect className="scene-floor" x={0} y={FLOOR} width={WIDTH} height={HEIGHT - FLOOR} />
      <Back />
      {speakers.map((speaker, i) => (
        <Figure key={speaker.id} speaker={speaker} index={i} speaking={speaker.id === speaking} />
      ))}
      <Front />
    </svg>
  );
}
