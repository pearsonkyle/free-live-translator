import { useId, type JSX } from 'react';
import { TalkingMouth } from './MathSpeaker';
import type { Face } from '../../../content/clips';
import type { Mouth } from './timing';

import { jaws, lulu, type Shot } from './shotMouth';
const glints: Partial<Record<Shot, [number, number]>> = {
  professor: [68, 75],
  star: [96, 45],
  crystal: [151, 149],
  flight: [304, 56],
  worlds: [344, 80],
  inspect: [172, 158],
};
const wide = new Set<Shot>([
  'basket',
  'dishes',
  'crystal',
  'flight',
  'worlds',
  'paw',
  'stretch',
  'feast',
]);

export function StarCatShot({
  shot,
  mouth,
  speaker,
  face = 'neutral',
}: {
  shot: Shot;
  mouth: Mouth;
  speaker?: string | null;
  face?: Face;
}): JSX.Element {
  const jaw = jaws[shot];
  const moMouth = speaker === 'mo' ? mouth : 'closed';
  const lu = lulu[shot];
  const patch = useId();
  // Match the light on Lulu's cheeks in each cel. Feather only the perimeter
  // so the underlying mouth ink never shines through on a quiet syllable.
  const skin =
    shot === 'star'
      ? '#f2a167'
      : shot === 'demand'
        ? '#f6a976'
        : shot === 'crystal'
          ? '#f4aa78'
          : '#efa978';
  const glint = glints[shot];
  const width = wide.has(shot) ? 518 : 386;
  const height = wide.has(shot) ? 318 : 236;
  return (
    <svg
      className="star-cat-shot"
      data-shot={shot}
      width="100%"
      height="100%"
      overflow="hidden"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <image
        href={import.meta.env.BASE_URL + 'scenes/mo-' + shot + '.webp'}
        width={width}
        height={height}
      />
      {lu && speaker === 'lu' && (
        <g transform={lu}>
          <defs>
            <radialGradient id={patch}>
              <stop offset=".78" stopColor={skin} />
              <stop offset="1" stopColor={skin} stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse
            rx="19"
            cy={shot === 'box' ? 3 : 11}
            ry={shot === 'box' ? 10 : 26}
            fill={`url(#${patch})`}
          />
          <g transform={mouth === 'closed' && shot !== 'box' ? 'translate(0 8)' : undefined}>
            <TalkingMouth mouth={mouth} face={face} />
          </g>
        </g>
      )}
      {jaw && (
        <g transform={jaw[0]} data-mouth={moMouth}>
          {moMouth !== 'open' && (
            <>
              <path
                d={
                  shot === 'bill'
                    ? 'M-12 -2 Q0 4 12 -1 L11 28 Q9 32 1 30 Q-15 35 -13 29Z'
                    : 'M-15 -1 Q0 3 15 -1 Q13 35 0 34 Q-14 35 -15 -1'
                }
                fill={jaw[1]}
              />
              <path d="M-12 0Q-5 4 0 0Q5 4 12 0" stroke="#100e14" strokeWidth="1.8" fill="none" />
              {moMouth === 'mid' && (
                <path
                  d="M-10 1Q0 -1 10 1Q0 21 -10 1"
                  fill="#c35a55"
                  stroke="#140e15"
                  strokeWidth="1.5"
                />
              )}
            </>
          )}
        </g>
      )}
      {shot === 'roof' && (
        <g data-mouth={moMouth} transform="translate(219 72) rotate(-13)">
          {moMouth !== 'closed' && (
            <g transform={moMouth === 'mid' ? 'scale(1 .48)' : undefined}>
              <path
                d="M-15 5 Q-6 2 5 0 L17 5 Q9 24 0 22 Q-10 20 -15 5"
                fill="#59252a"
                stroke="#150f17"
                strokeWidth="1.6"
              />
              <path d="M-8 15Q0 9 10 15Q1 27 -8 15" fill="#da7564" />
            </g>
          )}
        </g>
      )}
      {glint && (
        <g transform={`translate(${glint.join(' ')})`}>
          <path
            className="mo-glint"
            d="M0 -28 Q2 -2 22 0 Q2 2 0 28 Q-2 2 -22 0 Q-2 -2 0 -28"
            fill="#fffbd3"
          />
        </g>
      )}
      {shot === 'cold' &&
        Array.from({ length: 22 }, (_, i) => (
          <circle
            key={i}
            className="mo-frost"
            cx={(i * 73) % 386}
            cy={((i * 37) % 280) - 44}
            r={1 + (i % 3)}
            fill="#d6f5ff"
            style={{ animationDelay: String(-i * 0.36) + 's' }}
          />
        ))}
      {['bill', 'stretch', 'dishes', 'paw', 'surprise'].includes(shot) && (
        <g
          className="mo-impact"
          transform={`translate(${String(width / 2)} ${String(height / 2)}) scale(${String(width / 386)})`}
          fill="#fff7da"
        >
          {Array.from({ length: 44 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${String((i * 360) / 44)})`}
              d={`M-5 -240 L0 -${String(86 + (i % 5) * 14)} L4 -240Z`}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
