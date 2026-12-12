import { memo, type CSSProperties, type JSX } from 'react';
import type { Face, Gesture } from '../../../content/clips';
import type { FullLook, Mouth } from './timing';

/**
 * A friendly, rounded person drawn in the Paper & Ink style: flat shapes
 * with ink outlines. The rig is simple (head, torso, two arms, legs), with a
 * few faces, three mouth shapes and five gestures. Drawn standing with the
 * feet at (0, 0); the scene moves and sizes it.
 */

/** Skin tones, lightest first. Fixed, so they do not change with the theme. */
const SKIN = ['#f6dcc2', '#ecc39e', '#cf9a6c', '#98633f'] as const;
const HAIR_COLOUR = { child: '#2b2420', adult: '#2f2622', older: '#a9a39b' } as const;
const ADULT_HAIR = ['#2f2622', '#4b3428', '#1f1c1b'] as const;

const SHOULDER_Y = -78;
const SHOULDER_X = 23;
const HEAD_Y = -106;
const HEAD_R = 21;

/** Arm turns (degrees) for the arm on the right of the drawing; the left one mirrors it. */
interface Arms {
  left: number;
  right: number;
}

const REST: Arms = { left: 8, right: -8 };

function armsFor(gesture: Gesture | null, facing: 1 | -1): Arms {
  switch (gesture) {
    case 'wave':
      // The arm nearer the other speaker goes up beside the head.
      return facing === 1 ? { left: 8, right: -150 } : { left: 150, right: -8 };
    case 'point':
      return facing === 1 ? { left: 8, right: -78 } : { left: 78, right: -8 };
    case 'hold':
      return { left: -38, right: 38 };
    case 'shrug':
      return { left: 42, right: -42 };
    case 'nod':
    case null:
      return REST;
  }
}

function Arm({ side, turn }: { side: 1 | -1; turn: number }): JSX.Element {
  const x = SHOULDER_X * side;
  const hand = { x: 30 * side, y: -42 };
  const d = `M${String(x)} ${String(SHOULDER_Y + 2)} L${String(hand.x)} ${String(hand.y)}`;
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
      <circle className="scene-skin" cx={hand.x} cy={hand.y} r={6.5} />
    </g>
  );
}

function Hair({
  hair,
  part,
}: {
  hair: FullLook['hair'];
  part: 'back' | 'front';
}): JSX.Element | null {
  const top = HEAD_Y - HEAD_R;
  if (part === 'back') {
    switch (hair) {
      case 'bob':
        return (
          <path
            className="scene-hair"
            d={`M-24 ${String(HEAD_Y - 2)} C-25 ${String(top - 6)} 25 ${String(top - 6)} 24 ${String(HEAD_Y - 2)} L25 ${String(HEAD_Y + 18)} Q19 ${String(HEAD_Y + 23)} 14 ${String(HEAD_Y + 17)} L-14 ${String(HEAD_Y + 17)} Q-19 ${String(HEAD_Y + 23)} -25 ${String(HEAD_Y + 18)} Z`}
          />
        );
      case 'long':
        return (
          <path
            className="scene-hair"
            d={`M-23 ${String(HEAD_Y)} C-25 ${String(top - 6)} 25 ${String(top - 6)} 23 ${String(HEAD_Y)} L27 ${String(HEAD_Y + 30)} Q15 ${String(HEAD_Y + 37)} 11 ${String(HEAD_Y + 24)} L-11 ${String(HEAD_Y + 24)} Q-15 ${String(HEAD_Y + 37)} -27 ${String(HEAD_Y + 30)} Z`}
          />
        );
      case 'bun':
        return <circle className="scene-hair" cx={0} cy={top - 5} r={9} />;
      default:
        return null;
    }
  }
  switch (hair) {
    case 'short':
      return (
        <path
          className="scene-hair"
          d={`M-21 ${String(HEAD_Y)} C-23 ${String(top - 4)} 23 ${String(top - 4)} 21 ${String(HEAD_Y)} C16 ${String(HEAD_Y - 9)} 8 ${String(HEAD_Y - 12)} -2 ${String(HEAD_Y - 11)} C-10 ${String(HEAD_Y - 10)} -17 ${String(HEAD_Y - 6)} -21 ${String(HEAD_Y)} Z`}
        />
      );
    case 'side':
    case 'long':
      return (
        <path
          className="scene-hair"
          d={`M-21 ${String(HEAD_Y + 2)} C-24 ${String(top - 4)} 22 ${String(top - 5)} 21 ${String(HEAD_Y + 2)} C18 ${String(HEAD_Y - 7)} 12 ${String(HEAD_Y - 11)} 6 ${String(HEAD_Y - 12)} C0 ${String(HEAD_Y - 6)} -12 ${String(HEAD_Y - 4)} -21 ${String(HEAD_Y + 2)} Z`}
        />
      );
    case 'bob':
    case 'bun':
      return (
        <path
          className="scene-hair"
          d={`M-21 ${String(HEAD_Y)} C-23 ${String(top - 4)} 23 ${String(top - 4)} 21 ${String(HEAD_Y)} L14 ${String(HEAD_Y - 7)} L5 ${String(HEAD_Y - 9)} L-5 ${String(HEAD_Y - 9)} L-14 ${String(HEAD_Y - 7)} Z`}
        />
      );
    case 'curly': {
      const bumps = [
        [-17, HEAD_Y - 9],
        [-10, HEAD_Y - 17],
        [0, HEAD_Y - 20],
        [10, HEAD_Y - 17],
        [17, HEAD_Y - 9],
      ] as const;
      return (
        <g>
          {bumps.map(([x, y]) => (
            <circle key={x} className="scene-hair-outline" cx={x} cy={y} r={8} />
          ))}
          {bumps.map(([x, y]) => (
            <circle key={x} className="scene-hair-fill" cx={x} cy={y} r={8} />
          ))}
        </g>
      );
    }
    case 'cap':
      return (
        <g>
          <path
            className="scene-cap"
            d={`M-22 ${String(HEAD_Y - 2)} C-22 ${String(top - 6)} 22 ${String(top - 6)} 22 ${String(HEAD_Y - 2)} Z`}
          />
          <path
            className="scene-cap"
            d={`M-2 ${String(HEAD_Y - 4)} Q16 ${String(HEAD_Y - 6)} 31 ${String(HEAD_Y)} Q16 ${String(HEAD_Y + 2)} -2 ${String(HEAD_Y)} Z`}
          />
        </g>
      );
    case 'none':
      return null;
  }
}

function Brows({ face }: { face: Face }): JSX.Element {
  const y = HEAD_Y - 8;
  const paths: Record<Face, [string, string]> = {
    neutral: [`M-11 ${String(y)} h7`, `M4 ${String(y)} h7`],
    happy: [`M-11 ${String(y + 1)} q3.5 -3 7 0`, `M4 ${String(y + 1)} q3.5 -3 7 0`],
    asking: [`M-11 ${String(y)} h7`, `M4 ${String(y - 1)} q3.5 -3.5 7 1`],
    surprised: [`M-11 ${String(y - 2)} q3.5 -3.5 7 0`, `M4 ${String(y - 2)} q3.5 -3.5 7 0`],
    sad: [`M-11 ${String(y + 1)} l7 -2.5`, `M4 ${String(y - 1.5)} l7 2.5`],
  };
  const [left, right] = paths[face];
  return (
    <g className="scene-brow">
      <path d={left} />
      <path d={right} />
    </g>
  );
}

function MouthShape({ mouth, face }: { mouth: Mouth; face: Face }): JSX.Element {
  const y = HEAD_Y + 10;
  if (mouth === 'open') {
    return (
      <g>
        <ellipse className="scene-mouth" cx={0} cy={y} rx={4.8} ry={4.4} />
        <ellipse className="scene-tongue" cx={0} cy={y + 2.2} rx={2.8} ry={1.5} />
      </g>
    );
  }
  if (mouth === 'mid') {
    return <ellipse className="scene-mouth" cx={0} cy={y} rx={4} ry={2.4} />;
  }
  switch (face) {
    case 'happy':
      return <path className="scene-lip" d={`M-6 ${String(y - 1)} q6 5.5 12 0`} />;
    case 'sad':
      return <path className="scene-lip" d={`M-5 ${String(y + 1.5)} q5 -3.5 10 0`} />;
    case 'asking':
      return <path className="scene-lip" d={`M-4 ${String(y)} h8`} />;
    case 'surprised':
      return <ellipse className="scene-mouth" cx={0} cy={y} rx={2.6} ry={3.2} />;
    case 'neutral':
      return <path className="scene-lip" d={`M-4.5 ${String(y - 0.5)} q4.5 2.6 9 0`} />;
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
  const nod = gesture === 'nod';
  return (
    <g
      className={speaking ? 'scene-person speaking' : 'scene-person'}
      style={
        {
          '--skin': SKIN[look.skin - 1] ?? SKIN[0],
          '--hair': hairColour,
          '--top': `var(--tone-${String(look.top)})`,
        } as CSSProperties
      }
    >
      <ellipse
        className={speaking ? 'scene-spot' : 'scene-shadow'}
        cx={0}
        cy={0}
        rx={32}
        ry={5.5}
      />
      {/* Legs and shoes */}
      <path className="scene-legs" d="M-15 -26 h12 v24 h-12 z M3 -26 h12 v24 h-12 z" />
      <ellipse className="scene-shoe" cx={-9} cy={-2} rx={9} ry={4} />
      <ellipse className="scene-shoe" cx={9} cy={-2} rx={9} ry={4} />
      {/* Neck, then the torso over it */}
      <rect className="scene-skin" x={-6} y={-92} width={12} height={12} />
      <path
        className="scene-top"
        d="M-28 -22 C-31 -52 -25 -84 0 -84 C25 -84 31 -52 28 -22 Q0 -16 -28 -22 Z"
      />
      <path className="scene-skin" d="M-8 -83.5 L0 -73 L8 -83.5 Z" />
      <Arm side={-1} turn={arms.left} />
      <Arm side={1} turn={arms.right} />
      {/* The head */}
      <g
        className="scene-head-group"
        style={{
          transform: nod ? 'translateY(3px) rotate(4deg)' : 'none',
          transformOrigin: `0px ${String(HEAD_Y + HEAD_R)}px`,
        }}
      >
        <Hair hair={look.hair} part="back" />
        <circle className="scene-skin" cx={-HEAD_R} cy={HEAD_Y + 2} r={5} />
        <circle className="scene-skin" cx={HEAD_R} cy={HEAD_Y + 2} r={5} />
        <circle className="scene-skin" cx={0} cy={HEAD_Y} r={HEAD_R} />
        <Hair hair={look.hair} part="front" />
        <circle className="scene-cheek" cx={-13} cy={HEAD_Y + 7} r={3.4} />
        <circle className="scene-cheek" cx={13} cy={HEAD_Y + 7} r={3.4} />
        <ellipse className="scene-eye" cx={-7.5} cy={HEAD_Y} rx={2.4} ry={3} />
        <ellipse className="scene-eye" cx={7.5} cy={HEAD_Y} rx={2.4} ry={3} />
        <circle className="scene-glint" cx={-6.7} cy={HEAD_Y - 1} r={0.8} />
        <circle className="scene-glint" cx={8.3} cy={HEAD_Y - 1} r={0.8} />
        <path className="scene-nose" d={`M0.5 ${String(HEAD_Y + 2)} q1.6 2.6 -0.8 3.2`} />
        <Brows face={face} />
        <MouthShape mouth={mouth} face={face} />
        {look.glasses && (
          <g className="scene-glasses">
            <circle cx={-7.5} cy={HEAD_Y} r={5.2} />
            <circle cx={7.5} cy={HEAD_Y} r={5.2} />
            <path d={`M-2.3 ${String(HEAD_Y)} h4.6`} />
          </g>
        )}
      </g>
    </g>
  );
});
