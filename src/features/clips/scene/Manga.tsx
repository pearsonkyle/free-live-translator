import { CatPanel } from './ProfessorMo';
import type { Mouth } from './timing';
import { useId, useState, type JSX } from 'react';
import type { SceneLine } from '../../../content/clips';
import { useLocale } from '../../../i18n/context';
import './manga.css';

type Cue = NonNullable<SceneLine['math']>;
const isClass = (id: string) => ['count-07', 'count-08', 'count-09'].includes(id);
type Quiz = NonNullable<Cue['quiz']>;

export function NumberCheck({ quiz, onAnswer }: { quiz: Quiz; onAnswer: () => void }): JSX.Element {
  const [choice, choose] = useState<string | null>(null);
  const locale = useLocale();
  const prompt = locale === 'en' ? 'Your turn' : locale === 'zh-Hans' ? '你来算一算' : '你來算一算';
  const retry = locale === 'en' ? 'Try again' : locale === 'zh-Hans' ? '再试一次' : '再試一次';
  const result = choice === quiz.answer;
  return (
    <div className="number-check">
      <div className="row wrap">
        <strong>{prompt}</strong>
        <span className="number-equation">
          {quiz.question} = {result ? quiz.answer : '?'}
        </span>
      </div>
      <div className="row wrap">
        {quiz.options.map((n) => (
          <button
            key={n}
            type="button"
            className="btn"
            aria-pressed={choice === n}
            onClick={() => {
              onAnswer();
              choose(n);
            }}
          >
            {n}
          </button>
        ))}
        <strong role="status">{choice && (result ? '✓ ' + quiz.answer : retry)}</strong>
      </div>
    </div>
  );
}

// Each chapter is a single contact sheet. Sample inside the gutters so
// neighbouring panels never bleed into the frame during a cut.
function Panel({
  episode,
  panel,
  mouth,
  caption,
}: {
  episode: string;
  panel: number;
  mouth: Mouth;
  caption: string;
}): JSX.Element {
  const maskId = useId();
  if (episode === 'count-01' || isClass(episode))
    return <CatPanel episode={episode} panel={panel} mouth={mouth} label={caption} />;
  const href = import.meta.env.BASE_URL + 'scenes/' + episode + '.webp';
  // Fit two crops of the painted worlds to the lesson's exact diameter ratio.
  if (episode === 'count-05' && panel === 3)
    return (
      <svg width="100%" height="100%" viewBox="0 0 360 220">
        <rect width="360" height="220" fill="#060e20" />
        {Array.from({ length: 55 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 71) % 360}
            cy={(i * i * 29) % 220}
            r={i % 4 === 0 ? 1 : 0.5}
            fill="#cee7ff"
          />
        ))}
        {[35, 70].map((radius, i) => (
          <g key={radius} transform={`translate(${i === 0 ? '80' : '240'} 97)`}>
            <clipPath id={maskId + String(i)}>
              <circle r={radius} />
            </clipPath>
            <g clipPath={'url(#' + maskId + String(i) + ')'}>
              <svg
                overflow="hidden"
                x={-radius}
                y={-radius}
                width={radius * 2}
                height={radius * 2}
                viewBox={i === 0 ? '41 439 261 261' : '412 459 203 203'}
              >
                <image href={href} width="1280" height="768" />
              </svg>
            </g>
            <circle
              r={radius}
              fill="none"
              stroke={i === 0 ? '#72f0ff' : '#ffb264'}
              strokeWidth="1.5"
            />
            <path d={`M-${String(radius)} 0H${String(radius)}`} stroke="white" strokeWidth="2" />
            <circle r="3" fill="#fff" stroke="#251927" />
            <text y="-10" textAnchor="middle" fontWeight="bold" fontSize="18" fill="white">
              {i === 0 ? 'A' : 'B'}
            </text>
          </g>
        ))}
      </svg>
    );
  const x = ((panel - 1) % 2) * 640 + 12;
  const y = panel > 2 ? 396 : 12;
  return (
    <svg
      viewBox={`${String(x)} ${String(y)} 616 360`}
      width="100%"
      height="100%"
      overflow="hidden"
      preserveAspectRatio="xMidYMid slice"
    >
      <image href={href} width="1280" height="768" />
      {episode === 'count-06' && panel === 2 && (
        <g transform="translate(786 181)">
          <circle r="12" fill="#18172c" className="transit-dot" />
        </g>
      )}
      {episode === 'count-05' && panel === 4 && (
        <g>
          <rect x="1060" y="405" width="208" height="128" fill="#192e25" />
          <text x="1164" y="477" fontSize="32" textAnchor="middle" fill="#f1ffe6">
            4 ÷ 2 = 2
          </text>
        </g>
      )}
    </svg>
  );
}

function Diagram({ episode, label }: { episode: string; label: string }): JSX.Element | null {
  const n = Number(label.replace('¥', '').split(' ').at(-1));
  if (episode === 'count-04') {
    const rain = label.includes('÷') || label === '3 + ?';
    const pieces = rain ? 3 : label.includes('2') ? 2 : 0;
    return (
      <g transform="translate(233 10)">
        <rect width="116" height="56" rx="9" fill="#1d182b" stroke="white" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${String(22 + i * 36)} 7)`}>
            <path
              d="M-7 0H7V6H5V10Q14 12 14 20V36Q14 42 8 42H-8Q-14 42 -14 36V20Q-14 12 -5 10V6H-7Z"
              fill="#413565"
              stroke="#c1bfff"
              strokeWidth="1.5"
            />
            {Array.from({ length: pieces }, (_, j) => (
              <g
                key={j}
                transform={`translate(${String(rain ? (j - 1) * 8 : 0)} ${String(rain ? 26 : 19 + j * 14)})`}
              >
                <g
                  className="count-piece"
                  style={{ animationDelay: String((j * 3 + i) * 0.11) + 's' }}
                >
                  {rain ? (
                    <path d="M0 -6Q7 5 0 5Q-7 5 0 -6" fill="#74eaff" />
                  ) : (
                    <path d="M0 -7L2 -2L7 -2L3 1L4 6L0 3L-4 6L-3 1L-7 -2L-2 -2Z" fill="#ffdf68" />
                  )}
                </g>
              </g>
            ))}
          </g>
        ))}
      </g>
    );
  }
  if (!Number.isInteger(n) || n < 1 || n > 10 || episode === 'count-06' || episode === 'count-05')
    return null;
  return (
    <g transform={`translate(${String(348 - Math.min(n, 5) * 21)} 10)`}>
      <rect
        width={Math.min(n, 5) * 21}
        height={n > 5 ? 44 : 23}
        rx="9"
        fill="#1d182b"
        stroke="#fff"
      />
      {Array.from({ length: n }, (_, i) => (
        <g
          key={i}
          transform={`translate(${String((i % 5) * 21 + 10)} ${String(Math.floor(i / 5) * 21 + 11)})`}
        >
          <g className="count-piece" style={{ animationDelay: String(i * 0.085) + 's' }}>
            {episode === 'count-01' && label.includes(' ') ? (
              <path d="M-9 -5L-4 -2Q2 -9 9 0Q2 9 -4 2L-9 5Z" fill="#75ddff" />
            ) : (
              <circle r="7" fill="#ffd24d" stroke="#fff3ab" strokeWidth="1.5" />
            )}
          </g>
        </g>
      ))}
    </g>
  );
}

export function Manga({
  mouth,
  episode,
  math,
  label,
  playing,
}: {
  episode: string;
  mouth: Mouth;
  math: Cue | undefined;
  label: string | undefined;
  playing: boolean;
}): JSX.Element {
  const panel = math?.panel ?? 1;
  const recap = !!math?.quiz;
  const caption = math?.label ?? '';
  const width = Math.max(47, caption.length * 11 + 24);
  return (
    <svg
      className={'scene-art manga' + (playing ? ' playing' : '')}
      viewBox="0 0 360 220"
      {...(label ? { role: 'img', 'aria-label': label + ' ' + caption } : { 'aria-hidden': true })}
    >
      <rect width="360" height="220" fill="#191728" />
      {recap ? (
        [1, 2, 3, 4].map((n, i) => (
          <g
            key={n}
            transform={`translate(${String((i % 2) * 179 + 3)} ${String(Math.floor(i / 2) * 109 + 3)})`}
          >
            <g className="recap-frame" style={{ animationDelay: String(i * 0.105) + 's' }}>
              <rect x="-1" y="-1" width="177" height="107" fill="white" />
              <svg width="175" height="105">
                <Panel
                  episode={episode}
                  panel={n}
                  caption={episode === 'count-01' && n === 1 ? '0' : ''}
                  mouth={n === 4 ? mouth : 'closed'}
                />
              </svg>
            </g>
          </g>
        ))
      ) : (
        <g key={panel} className="manga-panel">
          <Panel episode={episode} panel={panel} caption={caption} mouth={mouth} />
        </g>
      )}
      {math && !recap && !isClass(episode) && (
        <Diagram key={caption} episode={episode} label={caption} />
      )}
      {math && (
        <g transform={recap ? `translate(${String(180 - width / 2)},92)` : 'translate(12 172)'}>
          <g key={caption} className="math-burst">
            <rect x="3" y="4" rx="6" width={width} height="35" fill="#21182b" />
            <rect
              rx="6"
              width={width}
              height="35"
              fill="#fff6d6"
              stroke="#21182b"
              strokeWidth="2.5"
            />
            <text
              x={width / 2}
              y="24"
              fill="#241725"
              textAnchor="middle"
              fontWeight="900"
              fontSize="18"
            >
              {caption}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
