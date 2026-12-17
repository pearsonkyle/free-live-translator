import { useId, type JSX } from 'react';
import type { Face } from '../../../content/clips';
import type { Mouth } from './timing';

export function TalkingMouth({ mouth, face }: { mouth: Mouth; face: Face }): JSX.Element {
  const smile = face === 'happy',
    round = face === 'asking' || face === 'surprised';
  return (
    <g data-mouth={mouth} stroke="#361c26" strokeWidth="2.5" strokeLinecap="round" fill="#692536">
      {mouth === 'closed' ? (
        <path
          fill="none"
          d={smile ? 'M-14 -1Q0 8 14 -1' : face === 'sad' ? 'M-11 3Q0 -3 11 3' : 'M-9 0H9'}
        />
      ) : (
        <g transform={mouth === 'mid' ? 'scale(.85 .48)' : undefined}>
          {round ? (
            <ellipse cy="9" rx="10" ry="15" />
          ) : (
            <path
              d={
                smile
                  ? 'M-22 -5 Q0 4 22 -5 Q15 25 0 25 Q-15 25 -22 -5'
                  : 'M-16 0Q0 -7 16 0Q12 21 0 21 Q-12 21 -16 0'
              }
            />
          )}
          <ellipse cy={smile ? 17 : 14} rx={round ? 6 : 9} ry="4.8" fill="#ed8582" stroke="none" />
        </g>
      )}
    </g>
  );
}

const portraits = {
  lu: [209, 240, '#f9ae73'],
  'lu-smile': [208, 232, '#fcb479'],
  hex: [215, 248, '#fab36e'],
  mo: [201, 228, '#161416'],
} as const;

/** A reaction inset for off-camera lines. The board keeps the left side for maths. */
export function MathSpeaker({
  speaker,
  face,
  mouth,
  x,
  y,
  radius,
}: {
  speaker: string;
  face: Face;
  mouth: Mouth;
  x: number;
  y: number;
  radius: number;
}): JSX.Element {
  const id = useId();
  const portrait =
    speaker === 'mo' ? 'mo' : speaker === 'hex' ? 'hex' : face === 'happy' ? 'lu-smile' : 'lu';
  const [mx, my, skin] = portraits[portrait];
  return (
    <g
      className="math-speaker"
      data-speaker={speaker}
      data-face={face}
      transform={`translate(${String(x)} ${String(y)}) scale(${String(radius / 200)})`}
    >
      <defs>
        <radialGradient id={id + '-skin'}>
          <stop offset=".65" stopColor={skin} />
          <stop offset="1" stopColor={skin} stopOpacity="0" />
        </radialGradient>
      </defs>
      <clipPath id={id}>
        <circle r="200" />
      </clipPath>
      <circle r="206" fill="#211927" stroke="#ffe5ac" strokeWidth="13" />
      <g clipPath={`url(#${id})`}>
        <g className="speaker-pose">
          <image
            x="-205"
            y="-205"
            width="410"
            height="410"
            href={import.meta.env.BASE_URL + 'scenes/math-' + portrait + '.webp'}
          />
          <g transform={`translate(${String((mx - 200) * 1.025)} ${String((my - 200) * 1.025)})`}>
            <ellipse cy="4" rx="23" ry="14" fill={`url(#${id}-skin)`} />
            <TalkingMouth mouth={mouth} face={face} />
          </g>
        </g>
      </g>
    </g>
  );
}
