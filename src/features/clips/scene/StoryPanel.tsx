import type { JSX } from 'react';
import './storyPanel.css';

/** Inset each cell to exclude the painted gutters, including during camera moves. */
export function StoryPanel({ episode, frame }: { episode: string; frame: number }): JSX.Element {
  const x = frame % 2 === 1 ? 16 : 656;
  const y = frame <= 2 ? 16 : 400;
  const moon = episode === 'orbit-15';
  const river = episode === 'river-15';
  return (
    <svg className="story-panel" width="360" height="220" viewBox="0 0 360 220" overflow="hidden">
      <rect width="360" height="220" fill="#151328" />
      <g className="story-lens">
        <svg
          width="360"
          height="220"
          overflow="hidden"
          viewBox={`${String(x)} ${String(y)} 608 352`}
          preserveAspectRatio="xMidYMid slice"
        >
          <image
            href={import.meta.env.BASE_URL + 'scenes/' + episode + '.webp'}
            width="1280"
            height="768"
          />
          {river && frame === 3 && (
            <g transform="translate(307 579) rotate(-14)">
              <rect
                x="-161"
                y="-60"
                width="332"
                height="116"
                rx="6"
                fill="#dfb16e"
                stroke="#835329"
                strokeWidth="3"
              />
              <rect
                x="-154"
                y="-53"
                width="318"
                height="102"
                rx="3"
                fill="none"
                stroke="#a16c36"
                strokeWidth="2"
              />
              <text x="6" y="-2" textAnchor="middle" fontSize="39" fontWeight="bold" fill="#542f1b">
                往返船票
              </text>
              <text x="6" y="34" textAnchor="middle" fontSize="23" letterSpacing="3" fill="#704126">
                水涨了 · 别走桥
              </text>
              {[-132, 141].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy="-14"
                  r="10"
                  fill="#4d321e"
                  stroke="#ffd897"
                  strokeWidth="2.5"
                />
              ))}
            </g>
          )}
        </svg>
      </g>
      {moon && frame === 3 && (
        <g className="impact-lines" fill="#fff6d7" opacity=".72">
          {Array.from({ length: 36 }, (_, i) => (
            <path
              key={i}
              d={`M-2 223L0 ${String(77 + (i % 5) * 14)}L3 223Z`}
              transform={`translate(165 112) rotate(${String(i * 10)})`}
            />
          ))}
        </g>
      )}
      {river && frame === 2 && (
        <g fill="none" stroke="#b1fff0" strokeWidth="1.5">
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="180"
              cy="151"
              rx="90"
              ry="24"
              className="bell-ring"
              style={{ animationDelay: String(i * 0.45) + 's' }}
            />
          ))}
        </g>
      )}
      {(river || moon) && (
        <g fill={river ? '#b8fff4' : '#ffe5ad'}>
          {Array.from({ length: 21 }, (_, i) => (
            <circle
              key={i}
              cx={(43 * i + 11) % 360}
              cy={(79 * i + 23) % 220}
              r={i % 3 === 0 ? 1.5 : 0.8}
              className={river ? 'spirit-light' : 'star-dust'}
              style={{ animationDelay: String(i * -0.38) + 's' }}
            />
          ))}
        </g>
      )}
      {!river && !moon && (
        <g>
          {frame === 1 || frame === 4 ? (
            <g className="city-rain" stroke="#c5daff" opacity=".48" strokeWidth=".8">
              {Array.from({ length: 100 }, (_, i) => (
                <path
                  key={i}
                  d={`M${String((37 * i) % 398)} ${String(((73 * i) % 310) - 86)}l-5 17`}
                />
              ))}
            </g>
          ) : (
            <path
              className="lab-scan"
              d="M0 1H360"
              stroke="#8dffff"
              strokeWidth="1.8"
              opacity=".56"
            />
          )}
        </g>
      )}
      <path d="M0 0H360M0 220H360" stroke="#151328" strokeWidth="12" />
    </svg>
  );
}
