import { memo, type CSSProperties, type JSX } from 'react';
import type { Face, Gesture } from '../../../content/clips';
import type { FullLook, Mouth } from './timing';

/**
 * A person in a soft storybook style: a big round head on a small body,
 * large eyes with highlights, blush, full hair with a shine, and gentle
 * shading from a light above and to the left. The rig is simple (head,
 * body, two arms, legs), with five faces, three mouth shapes and five
 * gestures. Drawn standing with the feet at (0, 0); the scene moves and
 * sizes it. Colours are fixed, so people look the same in every theme.
 */

/** Skin tones, lightest first. */
const SKIN = ['#fbe3cf', '#f1c9a5', '#d39d72', '#9a6544'] as const;
const HAIR_COLOUR = { child: '#3a2a24', adult: '#3a2a24', older: '#b9b2aa' } as const;
const ADULT_HAIR = ['#3a2a24', '#6a4330', '#26201f', '#8a5a3c'] as const;

const SHOULDER_Y = -64;
const SHOULDER_X = 18;
const HEAD_Y = -98;
const HEAD_RX = 29;
const HEAD_RY = 27;
const TOP = HEAD_Y - HEAD_RY;
const EYE_Y = HEAD_Y + 5;
const EYE_X = 11;
const MOUTH_Y = HEAD_Y + 16;

/** Numbers in path data, kept short. */
const n = (value: number): string => String(Math.round(value * 10) / 10);

/** Arm turns (degrees) for the arm on the right of the drawing; the left one mirrors it. */
interface Arms {
  left: number;
  right: number;
}

const REST: Arms = { left: 10, right: -10 };

function armsFor(gesture: Gesture | null, facing: 1 | -1): Arms {
  switch (gesture) {
    case 'wave':
      // The arm nearer the other speaker goes up beside the head.
      return facing === 1 ? { left: 10, right: -150 } : { left: 150, right: -10 };
    case 'point':
      return facing === 1 ? { left: 10, right: -80 } : { left: 80, right: -10 };
    case 'hold':
      return { left: -42, right: 42 };
    case 'shrug':
      return { left: 46, right: -46 };
    case 'nod':
    case null:
      return REST;
  }
}

function Arm({ side, turn }: { side: 1 | -1; turn: number }): JSX.Element {
  const x = SHOULDER_X * side;
  const hand = { x: 22 * side, y: -33 };
  const d = `M${n(x)} ${n(SHOULDER_Y + 2)} Q${n(x + 4 * side)} ${n(SHOULDER_Y + 16)} ${n(hand.x)} ${n(hand.y)}`;
  return (
    <g
      className="scene-arm"
      style={{
        transform: `rotate(${String(turn)}deg)`,
        transformOrigin: `${String(x)}px ${String(SHOULDER_Y)}px`,
      }}
    >
      <path className="scene-sleeve-outline" d={d} />
      <path className="scene-sleeve" d={d} />
      <circle className="scene-skin" cx={hand.x} cy={hand.y} r={5.6} />
    </g>
  );
}

/** The outer dome of hair over the top of the head, a little bigger than the head. */
const DOME = `M${n(-HEAD_RX - 2)} ${n(HEAD_Y + 2)} C${n(-HEAD_RX - 4)} ${n(TOP - 9)} ${n(HEAD_RX + 4)} ${n(TOP - 9)} ${n(HEAD_RX + 2)} ${n(HEAD_Y + 2)}`;

function HairBack({ hair }: { hair: FullLook['hair'] }): JSX.Element | null {
  switch (hair) {
    case 'bob':
      return (
        <path
          className="scene-hair"
          d={`${DOME} L${n(HEAD_RX + 4)} ${n(HEAD_Y + 22)} Q${n(HEAD_RX - 2)} ${n(HEAD_Y + 30)} ${n(HEAD_RX - 9)} ${n(HEAD_Y + 22)} L${n(-HEAD_RX + 9)} ${n(HEAD_Y + 22)} Q${n(-HEAD_RX + 2)} ${n(HEAD_Y + 30)} ${n(-HEAD_RX - 4)} ${n(HEAD_Y + 22)} Z`}
        />
      );
    case 'long':
      return (
        <path
          className="scene-hair"
          d={`${DOME} C${n(HEAD_RX + 6)} ${n(HEAD_Y + 20)} ${n(HEAD_RX + 8)} ${n(HEAD_Y + 40)} ${n(HEAD_RX + 2)} ${n(HEAD_Y + 50)} Q${n(HEAD_RX - 6)} ${n(HEAD_Y + 54)} ${n(HEAD_RX - 12)} ${n(HEAD_Y + 44)} L${n(-HEAD_RX + 12)} ${n(HEAD_Y + 44)} Q${n(-HEAD_RX + 6)} ${n(HEAD_Y + 54)} ${n(-HEAD_RX - 2)} ${n(HEAD_Y + 50)} C${n(-HEAD_RX - 8)} ${n(HEAD_Y + 40)} ${n(-HEAD_RX - 6)} ${n(HEAD_Y + 20)} ${n(-HEAD_RX - 2)} ${n(HEAD_Y + 2)} Z`}
        />
      );
    case 'bun':
      return (
        <g>
          <circle className="scene-hair" cx={0} cy={TOP - 8} r={12} />
          <path className="scene-hair-shine" d={`M-6 ${n(TOP - 14)} q5 -4 10 -1`} />
        </g>
      );
    case 'curly':
      return (
        <path
          className="scene-hair"
          d={`M${n(-HEAD_RX - 3)} ${n(HEAD_Y + 10)} C${n(-HEAD_RX - 12)} ${n(HEAD_Y)} ${n(-HEAD_RX - 6)} ${n(TOP - 14)} 0 ${n(TOP - 14)} C${n(HEAD_RX + 6)} ${n(TOP - 14)} ${n(HEAD_RX + 12)} ${n(HEAD_Y)} ${n(HEAD_RX + 3)} ${n(HEAD_Y + 10)} Z`}
        />
      );
    case 'none':
      // A little hair left over the ears.
      return (
        <g>
          <ellipse className="scene-hair" cx={-HEAD_RX + 1} cy={HEAD_Y - 2} rx={6} ry={9} />
          <ellipse className="scene-hair" cx={HEAD_RX - 1} cy={HEAD_Y - 2} rx={6} ry={9} />
        </g>
      );
    case 'short':
    case 'side':
    case 'cap':
      return null;
  }
}

/** A curved highlight across the hair, where the light catches it. */
function Shine({ y = TOP + 9, width = 15 }: { y?: number; width?: number }): JSX.Element {
  return (
    <path
      className="scene-hair-shine"
      d={`M${n(-width)} ${n(y + 2)} Q${n(-width / 3)} ${n(y - 3)} ${n(width / 3)} ${n(y - 2)}`}
    />
  );
}

function HairFront({ hair }: { hair: FullLook['hair'] }): JSX.Element | null {
  const y = HEAD_Y;
  switch (hair) {
    case 'short':
      // Short hair with a few soft points over the forehead.
      return (
        <g>
          <path
            className="scene-hair"
            d={`${DOME} L${n(HEAD_RX - 2)} ${n(y - 4)} Q${n(22)} ${n(y - 8)} ${n(17)} ${n(y - 15)} Q${n(13)} ${n(y - 7)} ${n(6)} ${n(y - 9)} Q${n(2)} ${n(y - 17)} ${n(-4)} ${n(y - 11)} Q${n(-10)} ${n(y - 7)} ${n(-14)} ${n(y - 15)} Q${n(-19)} ${n(y - 6)} ${n(-HEAD_RX + 2)} ${n(y - 4)} Z`}
          />
          <Shine />
        </g>
      );
    case 'side':
      // Swept to one side in one big lock.
      return (
        <g>
          <path
            className="scene-hair"
            d={`${DOME} L${n(HEAD_RX - 1)} ${n(y - 2)} Q${n(24)} ${n(y - 12)} ${n(14)} ${n(y - 15)} C${n(4)} ${n(y - 13)} ${n(-8)} ${n(y - 6)} ${n(-16)} ${n(y + 2)} Q${n(-22)} ${n(y - 2)} ${n(-HEAD_RX + 1)} ${n(y + 4)} Z`}
          />
          <Shine />
        </g>
      );
    case 'long':
      // Parted in the middle, falling either side of the face.
      return (
        <g>
          <path
            className="scene-hair"
            d={`${DOME} L${n(HEAD_RX - 3)} ${n(y + 12)} C${n(20)} ${n(y - 2)} ${n(12)} ${n(y - 14)} 0 ${n(y - 19)} C${n(-12)} ${n(y - 14)} ${n(-20)} ${n(y - 2)} ${n(-HEAD_RX + 3)} ${n(y + 12)} Z`}
          />
          <Shine />
        </g>
      );
    case 'bob':
      // A full fringe with a soft wavy edge.
      return (
        <g>
          <path
            className="scene-hair"
            d={`${DOME} L${n(HEAD_RX - 1)} ${n(y + 6)} Q${n(25)} ${n(y - 4)} ${n(18)} ${n(y - 8)} Q${n(12)} ${n(y - 5)} ${n(6)} ${n(y - 9)} Q${n(0)} ${n(y - 5)} ${n(-6)} ${n(y - 9)} Q${n(-12)} ${n(y - 5)} ${n(-18)} ${n(y - 8)} Q${n(-25)} ${n(y - 4)} ${n(-HEAD_RX + 1)} ${n(y + 6)} Z`}
          />
          <Shine />
        </g>
      );
    case 'bun':
      // Pulled back, with a small lock at each temple.
      return (
        <g>
          <path
            className="scene-hair"
            d={`${DOME} L${n(HEAD_RX)} ${n(y + 4)} Q${n(23)} ${n(y - 8)} ${n(12)} ${n(y - 15)} Q0 ${n(y - 19)} ${n(-12)} ${n(y - 15)} Q${n(-23)} ${n(y - 8)} ${n(-HEAD_RX)} ${n(y + 4)} Z`}
          />
          <Shine y={TOP + 8} width={13} />
        </g>
      );
    case 'curly': {
      // Soft round curls across the top.
      const curls = [
        [-22, y - 10, 9],
        [-14, y - 18, 9.5],
        [-4, y - 21, 10],
        [7, y - 20, 10],
        [17, y - 15, 9.5],
        [24, y - 7, 8],
      ] as const;
      return (
        <g>
          {curls.map(([x, cy, r]) => (
            <circle key={x} className="scene-hair-outline" cx={x} cy={cy} r={r} />
          ))}
          {curls.map(([x, cy, r]) => (
            <circle key={x} className="scene-hair-fill" cx={x} cy={cy} r={r} />
          ))}
          <path className="scene-hair-shine" d={`M-12 ${n(y - 22)} q5 -4 11 -3`} />
        </g>
      );
    }
    case 'cap':
      return (
        <g>
          <path className="scene-hair" d={`${DOME} Z`} />
          <path
            className="scene-cap"
            d={`M${n(-HEAD_RX - 1)} ${n(y - 4)} C${n(-HEAD_RX - 2)} ${n(TOP - 10)} ${n(HEAD_RX + 2)} ${n(TOP - 10)} ${n(HEAD_RX + 1)} ${n(y - 4)} Q0 ${n(y - 9)} ${n(-HEAD_RX - 1)} ${n(y - 4)} Z`}
          />
          <path
            className="scene-cap"
            d={`M${n(-4)} ${n(y - 7)} Q${n(20)} ${n(y - 11)} ${n(40)} ${n(y - 2)} Q${n(20)} ${n(y + 1)} ${n(-4)} ${n(y - 3)} Z`}
          />
          <circle className="scene-cap" cx={0} cy={TOP - 6} r={2.6} />
        </g>
      );
    case 'none':
      return null;
  }
}

function Eye({ x, face }: { x: number; face: Face }): JSX.Element {
  const y = EYE_Y;
  const out = Math.sign(x);
  if (face === 'happy') {
    // Smiling eyes close into arcs.
    return (
      <path
        className="scene-lid"
        d={`M${n(x - 5)} ${n(y + 1.5)} Q${n(x)} ${n(y - 5)} ${n(x + 5)} ${n(y + 1.5)}`}
      />
    );
  }
  const tall = face === 'surprised' ? 6.6 : 6;
  return (
    <g>
      <g transform={`translate(${n(x)} ${n(y)}) scale(${n(out)} 1)`}>
        <path fill="#fffaf5" d="M-6 1 Q-5 -6 1 -6 Q6 -6 6 0 Q5 6 0 6 Q-5 6 -6 1Z" />
        <ellipse className="scene-eye" cx={0} cy={0} rx={4.35} ry={tall} />
        <path fill="#352433" d="M-6 -1 Q-3 -9 5 -6 L8 -7 L5 -4 Q-2 -6 -6 -1Z" />
      </g>
      <ellipse className="scene-iris" cx={x} cy={y + 2} rx={3.3} ry={3.4} />
      <ellipse cx={x} cy={y - 0.6} rx={2.3} ry={3.8} fill="#231b30" />
      <path
        d={`M${n(x - 2.7)} ${n(y + 3)} q2.7 2.6 5.4 0`}
        fill="none"
        stroke="#ffcd88"
        strokeWidth="1"
      />
      <circle className="scene-glint" cx={x + 1.6} cy={y - 2.4} r={face === 'sad' ? 1.4 : 2} />
      <circle className="scene-glint" cx={x - 1.7} cy={y + 2.8} r={0.9} />
      {/* The upper lid: a soft arc, a little heavier at the outer corner. */}
      <path
        className="scene-lid"
        d={`M${n(x - 5.2 * out)} ${n(y - tall + 2.4)} Q${n(x)} ${n(y - tall - 2.4)} ${n(x + 5.4 * out)} ${n(y - tall + 2.6)}`}
      />
      {face === 'sad' && (
        <path
          className="scene-skin-lid"
          d={`M${n(x - 6)} ${n(y - tall - 1.5)} L${n(x + 6)} ${n(y - tall - 1.5)} L${n(x + 6 * out)} ${n(y - tall + 2.5)} Z`}
        />
      )}
    </g>
  );
}

/**
 * Short, soft brows set high. Each face gives how far the inner and outer
 * ends sit above their rest line (positive is higher), and how much the brow arches.
 */
const BROW: Record<Face, { inner: number; outer: number; arch: number }> = {
  neutral: { inner: 0.6, outer: 0, arch: 1.6 },
  happy: { inner: 0.8, outer: 0, arch: 2.4 },
  asking: { inner: 1.6, outer: 1.2, arch: 2.2 },
  surprised: { inner: 3, outer: 2.4, arch: 2.4 },
  sad: { inner: 2.6, outer: -0.8, arch: 0.8 },
};

function Brows({ face }: { face: Face }): JSX.Element {
  const y = EYE_Y - 13;
  const { inner, outer, arch } = BROW[face];
  const brow = (side: 1 | -1): string => {
    const innerX = 7 * side;
    const outerX = 14.5 * side;
    const midY = y - (inner + outer) / 2 - arch;
    return `M${n(innerX)} ${n(y - inner)} Q${n((innerX + outerX) / 2)} ${n(midY)} ${n(outerX)} ${n(y - outer)}`;
  };
  return (
    <g className="scene-brow">
      <path d={brow(-1)} />
      <path d={brow(1)} />
    </g>
  );
}

function MouthShape({ mouth, face }: { mouth: Mouth; face: Face }): JSX.Element {
  const y = MOUTH_Y;
  if (mouth === 'open') {
    return (
      <g>
        <path
          className="scene-mouth"
          d={`M-4.6 ${n(y - 1.6)} Q0 ${n(y - 2.8)} 4.6 ${n(y - 1.6)} Q4.2 ${n(y + 5.4)} 0 ${n(y + 5.6)} Q-4.2 ${n(y + 5.4)} -4.6 ${n(y - 1.6)} Z`}
        />
        <ellipse className="scene-tongue" cx={0} cy={y + 3.6} rx={2.5} ry={1.4} />
      </g>
    );
  }
  if (mouth === 'mid') {
    return <ellipse className="scene-mouth" cx={0} cy={y + 0.6} rx={3.4} ry={2.3} />;
  }
  switch (face) {
    case 'happy':
      // A small cat-like smile.
      return <path className="scene-lip" d={`M-4.4 ${n(y - 1)} q2.2 2.8 4.4 0 q2.2 2.8 4.4 0`} />;
    case 'sad':
      return <path className="scene-lip" d={`M-3.4 ${n(y + 1.6)} q3.4 -2.6 6.8 0`} />;
    case 'asking':
      return <ellipse className="scene-mouth" cx={1} cy={y} rx={1.7} ry={2} />;
    case 'surprised':
      return <ellipse className="scene-mouth" cx={0} cy={y + 0.5} rx={2.7} ry={3.4} />;
    case 'neutral':
      return <path className="scene-lip" d={`M-3.2 ${n(y - 0.4)} q3.2 2.4 6.4 0`} />;
  }
}

export interface CharacterProps {
  look: FullLook;
  /** Where the other speakers are: 1 to the right, -1 to the left. */
  facing: 1 | -1;
  mouth: Mouth;
  face: Face;
  gesture: Gesture | null;
  speaking: boolean;
}

function headTurn(gesture: Gesture | null, face: Face, facing: 1 | -1): string {
  if (gesture === 'nod') {
    return 'translateY(3px) rotate(4deg)';
  }
  // A question tips the head towards the person asked.
  return face === 'asking' ? `rotate(${String(6 * facing)}deg)` : 'none';
}

export const Character = memo(function Character({
  look,
  facing,
  mouth,
  face,
  gesture,
  speaking,
}: CharacterProps): JSX.Element {
  const arms = armsFor(gesture, facing);
  const hairColour =
    look.age === 'adult'
      ? (ADULT_HAIR[(look.skin + look.top) % ADULT_HAIR.length] ?? HAIR_COLOUR.adult)
      : HAIR_COLOUR[look.age];
  // Eyes glance towards whoever the person is talking with.
  const glance = 0.9 * facing;
  return (
    <g
      className={speaking ? 'scene-person speaking' : 'scene-person'}
      style={
        {
          '--skin': SKIN[look.skin - 1] ?? SKIN[0],
          '--hair': hairColour,
          '--top': `var(--tone-${String(look.top)})`,
          // People blink out of step with each other.
          '--blink': `${String(-((look.top * 7 + look.skin * 3) % 40) / 10)}s`,
        } as CSSProperties
      }
    >
      <ellipse className={speaking ? 'scene-spot' : 'scene-shadow'} cx={0} cy={0} rx={28} ry={5} />
      <g className="scene-body">
        {/* Legs and shoes */}
        <path
          className="scene-legs"
          d="M-12 -24 h9 v19 q0 3 -3 3 h-3 q-3 0 -3 -3 z M3 -24 h9 v19 q0 3 -3 3 h-3 q-3 0 -3 -3 z"
        />
        <ellipse className="scene-shoe" cx={-7.5} cy={-2.5} rx={7.5} ry={4} />
        <ellipse className="scene-shoe" cx={7.5} cy={-2.5} rx={7.5} ry={4} />
        {/* The body: a soft bell shape, shaded on the side away from the light */}
        <path
          className="scene-top"
          d="M-17 -70 C-25 -60 -29 -38 -27 -22 Q0 -15 27 -22 C29 -38 25 -60 17 -70 Q0 -76 -17 -70 Z"
        />
        <path
          className="scene-shade"
          d="M12 -71 C20 -60 24 -40 22 -20 Q25 -21 27 -22 C29 -38 25 -60 17 -70 Q15 -71 12 -71 Z"
        />
        <path className="scene-collar" d="M-11 -72 Q-7 -61 0 -67 Q7 -61 11 -72 Q0 -75 -11 -72 Z" />
        <Arm side={-1} turn={arms.left} />
        <Arm side={1} turn={arms.right} />
        {/* The head */}
        <g
          className="scene-head-group"
          style={{
            transform: headTurn(gesture, face, facing),
            transformOrigin: `0px ${String(HEAD_Y + HEAD_RY)}px`,
          }}
        >
          <HairBack hair={look.hair} />
          <ellipse className="scene-skin" cx={-HEAD_RX + 1} cy={HEAD_Y + 4} rx={5} ry={6} />
          <ellipse className="scene-skin" cx={HEAD_RX - 1} cy={HEAD_Y + 4} rx={5} ry={6} />
          <ellipse className="scene-skin" cx={0} cy={HEAD_Y} rx={HEAD_RX} ry={HEAD_RY} />
          <path
            className="scene-shade"
            d={`M14 ${n(HEAD_Y - 23)} A${n(HEAD_RX)} ${n(HEAD_RY)} 0 0 1 4 ${n(HEAD_Y + HEAD_RY - 0.5)} A${n(HEAD_RX + 2)} ${n(HEAD_RY + 4)} 0 0 0 14 ${n(HEAD_Y - 23)} Z`}
          />
          <HairFront hair={look.hair} />
          {look.hair !== 'cap' && (
            <path
              fill="var(--hair)"
              d="M-25 -110 Q-20 -97 -11 -96 L-15 -103 Q-6 -97 4 -98 L-3 -104 Q8 -98 18 -99 L12 -108 Z"
            />
          )}
          <g className="scene-cheeks">
            <ellipse cx={-18} cy={HEAD_Y + 12} rx={6.4} ry={4} />
            <ellipse cx={18} cy={HEAD_Y + 12} rx={6.4} ry={4} />
            <ellipse cx={-18} cy={HEAD_Y + 12} rx={3.8} ry={2.3} />
            <ellipse cx={18} cy={HEAD_Y + 12} rx={3.8} ry={2.3} />
          </g>
          <g className="scene-eyes" style={{ transform: `translateX(${String(glance)}px)` }}>
            <g className="scene-blink">
              <Eye x={-EYE_X} face={face} />
              <Eye x={EYE_X} face={face} />
            </g>
          </g>
          <circle className="scene-nose" cx={glance * 0.6} cy={HEAD_Y + 11} r={1.1} />
          <Brows face={face} />
          <MouthShape mouth={mouth} face={face} />
          {look.glasses && (
            <g className="scene-glasses">
              <circle cx={-EYE_X + glance} cy={EYE_Y} r={7.6} />
              <circle cx={EYE_X + glance} cy={EYE_Y} r={7.6} />
              <path d={`M${n(-EYE_X + 7.6 + glance)} ${n(EYE_Y - 1)} h${n(2 * EYE_X - 15.2)}`} />
            </g>
          )}
        </g>
      </g>
    </g>
  );
});
