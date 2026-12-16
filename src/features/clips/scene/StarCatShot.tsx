import type { JSX } from 'react';
import type { SceneLine } from '../../../content/clips';
import type { Mouth } from './timing';

type Shot = NonNullable<NonNullable<SceneLine['math']>['shot']>;

// Coordinates in the cropped cels. Cover just the painted open jaw when
// the waveform falls, leaving the original whiskers and fur intact.
const jaws: Partial<Record<Shot, [string, string]>> = {
  professor: ['translate(215 117) rotate(6)', '#1c181a'],
  demand: ['translate(135 147) rotate(40) scale(1 1.26)', '#191518'],
  star: ['translate(166 145) scale(.73 .9)', '#1b1614'],
  birthday: ['translate(207 95) rotate(6) scale(1.2 1.3)', '#281c19'],
  bill: ['translate(193 82) rotate(6) scale(1.15 1.50)', '#181517'],
};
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

export function StarCatShot({ shot, mouth }: { shot: Shot; mouth: Mouth }): JSX.Element {
  const jaw = jaws[shot];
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
      {jaw && (
        <g transform={jaw[0]} data-mouth={mouth}>
          {mouth !== 'open' && (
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
              {mouth === 'mid' && (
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
        <g data-mouth={mouth} transform="translate(219 72) rotate(-13)">
          {mouth !== 'closed' && (
            <g transform={mouth === 'mid' ? 'scale(1 .48)' : undefined}>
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
