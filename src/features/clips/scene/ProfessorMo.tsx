import { LinearBoard } from './LinearBoard';
import { useId, type JSX } from 'react';
import type { Mouth } from './timing';

const ink = '#140f20';

/** Mo's jaw follows the same audio envelope as the portrait cast. */
function Mo({ mouth, teacher }: { mouth: Mouth; teacher: boolean }): JSX.Element {
  return (
    <g
      stroke={ink}
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="#252236"
      data-mouth={mouth}
    >
      <path
        className="mo-tail"
        d="M39 141C82 143 51 95 65 93Q73 91 71 83"
        stroke="#201d30"
        strokeWidth="14"
        fill="none"
      />
      <path d="M-44 149Q-46 87 -17 85H22Q47 94 44 149Z" />
      <path fill="#131120" stroke="none" d="M-39 149Q-13 139 -22 100H25Q46 120 41 149Z" />
      <path fill="#c7383c" d="M-34 90Q0 103 34 90L32 104Q0 116 -32 104Z" />
      <circle cy="111" r="10" fill="#f9ad39" />
      <path d="M-8 110H8M0 114V120" strokeWidth="2" />
      <circle cx="-3" cy="106" r="2" stroke="none" fill="#fff2ac" />
      <g>
        <path d="M-54 47Q-59 20 -52 2Q-35 6 -21 21Q0 16 21 21Q36 6 52 2Q58 23 54 47C77 110 -77 110 -54 47Z" />
        <path
          fill="#151324"
          stroke="none"
          d="M-54 62Q-38 88 4 81Q51 73 52 27C78 125 -53 106 -54 62Z"
        />
        {[-1, 1].map((sign) => (
          <g key={sign} transform={`scale(${String(sign)} 1)`}>
            <path fill="#c67879" stroke="none" d="M30 24Q39 14 49 10L50 37L46 33L46 37Z" />
            <path d="M40 70L66 66M41 74L64 80" strokeWidth="1.4" />
            <path d="M13 39Q22 35 30 38" fill="none" stroke="#615770" />
            <g className="mo-eye">
              <ellipse cx="24" cy="57" rx="14" ry="16" fill="#ffb539" />
              <path d="M12 60Q24 74 36 60Q25 82 12 60" fill="#fff1a2" stroke="none" />
              <ellipse cx="22" cy="55" rx="8" ry="13" fill="#241526" />
              <circle cx="27" cy="49" r="4.4" fill="white" stroke="none" />
              <circle cx="19" cy="60" r="1.8" fill="#fff7da" stroke="none" />
            </g>
            {teacher && (
              <>
                <circle
                  cx="24"
                  cy="57"
                  r="20"
                  fill="#8eefff"
                  fillOpacity=".08"
                  stroke="#ecbf77"
                  strokeWidth="2"
                />
                <path d="M34 44L39 50" stroke="#fff7cf" />
              </>
            )}
            <path d="M30 77l-2 3m7 -3l-2 3" stroke="#db797b" strokeWidth="1.7" />
          </g>
        ))}
        {teacher && <path d="M-4 55Q0 52 4 55" stroke="#ecbf77" />}
        <path fill="#ea9290" d="M-5 65Q0 63 5 65L0 70Z" strokeWidth="1" />
        {mouth !== 'closed' && (
          <g transform={mouth === 'mid' ? 'translate(0 37) scale(1 .5)' : undefined}>
            <path d="M-8 74Q0 99 8 74Z" fill="#701f3c" />
            <path d="M-4 81Q0 78 4 81Q0 89 -4 81" fill="#ff979a" stroke="none" />
          </g>
        )}
        <path d="M-11 72Q-5 78 0 70Q5 78 11 72" stroke="#e6bcac" fill="none" strokeWidth="1.6" />
      </g>
      <path d="M-35 136Q-53 137 -50 150H-20Q-17 137 -35 136M35 136Q53 137 50 150H20Q17 137 35 136" />
      {teacher && (
        <g className="mo-pointer">
          <path d="M-38 125L-107 79" stroke="#e9ae63" strokeWidth="4" />
          <circle cx="-107" cy="79" r="5" fill="#ff615e" />
          <ellipse cx="-41" cy="121" rx="14" ry="12" />
          <path d="M-48 117l-2 5m7 -4l-2 5" stroke="#5c5169" />
        </g>
      )}
    </g>
  );
}

function Fish({ x, y, scale = 1 }: { x: number; y: number; scale?: number }): JSX.Element {
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}>
      <g className="count-piece" stroke={ink} strokeWidth="1.5" strokeLinejoin="round">
        <path d="M-18 -8L-10 -3Q1 -14 18 0Q1 14 -10 3L-18 8Z" fill="#77dcdf" />
        <path d="M-9 2Q0 9 15 1Q2 1 -9 2" fill="#fff6d0" stroke="none" />
        <circle cx="10" cy="-1" r="1.6" fill={ink} />
        <path d="M5 -5Q2 0 5 5" fill="none" />
      </g>
    </g>
  );
}

function Blackboard({
  episode,
  panel,
  label,
}: {
  episode: string;
  panel: number;
  label: string;
}): JSX.Element {
  if (episode >= 'count-10') return <LinearBoard episode={episode} panel={panel} label={label} />;
  if (episode === 'count-09')
    return (
      <g transform="translate(107 89)">
        <ellipse rx="76" ry="52" fill="none" stroke="#9dcdcd" strokeDasharray="4 3" />
        <circle r="26" fill="#ffb941" stroke="#ffdb69" strokeWidth="5" />
        <g transform="scale(1 .684)">
          <g className="mo-orbit">
            <g transform="translate(76 0) scale(1 1.462)">
              <circle r="11" fill="#6ed3ff" />
              <path d="M-9 -2Q-3 3 9 1" stroke="#bef2ff" fill="none" strokeWidth="3" />
            </g>
          </g>
        </g>
        <text y="79" fill="#fff4b5" textAnchor="middle" fontSize="18">
          {label.endsWith('?')
            ? '几圈？'
            : label === '3'
              ? '三天一圈'
              : panel === 1
                ? '恒星'
                : panel === 2
                  ? '一圈'
                  : panel === 3
                    ? '两圈'
                    : '生日快乐！'}
        </text>
      </g>
    );
  if (episode === 'count-08') {
    const parts = panel === 1 ? 1 : panel === 3 ? 4 : 2;
    const selected = label.startsWith('1 / 4') ? 1 : parts / 2;
    return (
      <g transform="translate(106 95)">
        <circle r="66" fill="#c76839" stroke="#f8be68" strokeWidth="5" />
        <circle r="59" fill="#ffdd91" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <g key={i} transform={`rotate(${String(i * 45 + 22)})`}>
            <ellipse cy="39" rx="4" ry="8" fill="#df8043" />
          </g>
        ))}
        {parts > 1 && (
          <>
            <path
              d={
                selected === 1 && parts === 4
                  ? 'M0 0H-66A66 66 0 0 1 0 -66Z'
                  : 'M0 -66A66 66 0 0 0 0 66Z'
              }
              fill="#ec6049"
              opacity=".68"
            />
            <path
              d={parts === 4 ? 'M0 -69V69M-69 0H69' : 'M0 -69V69'}
              stroke="#133d40"
              strokeWidth="5"
            />
          </>
        )}
      </g>
    );
  }
  if (panel === 1)
    return (
      <text x="106" y="104" textAnchor="middle" fill="#ffe7ae" fontWeight="700" fontSize="31">
        小墨老师
      </text>
    );
  const n =
    label === '5' ? 5 : panel === 2 ? 10 : label.startsWith('1') && label !== '12' ? 11 : 12;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <Fish
          key={i}
          x={i < 10 ? 38 + Math.floor(i / 5) * 114 : 95}
          y={i < 10 ? 41 + (i % 5) * 27 : 72 + (i - 10) * 42}
          scale={1.08}
        />
      ))}
    </g>
  );
}

export function CatPanel({
  student = false,
  episode,
  panel,
  label,
  mouth,
}: {
  episode: string;
  panel: number;
  label: string;
  mouth: Mouth;
  student?: boolean;
}): JSX.Element {
  const sky = useId();
  const teacher = episode !== 'count-01';
  const basket = !teacher && panel === 3;
  return (
    <svg viewBox="0 0 360 220" width="100%" height="100%" overflow="hidden">
      <linearGradient id={sky} x2="0" y2="1">
        <stop stopColor={teacher ? '#253447' : '#53abc0'} />
        <stop offset="1" stopColor={teacher ? '#924d3f' : '#ffe9aa'} />
      </linearGradient>
      <rect width="360" height="220" fill={'url(#' + sky + ')'} />
      {teacher ? (
        <>
          <rect
            x="9"
            y="11"
            width="342"
            height="174"
            rx="4"
            fill="#164340"
            stroke="#c58a51"
            strokeWidth="8"
          />
          <path d="M10 17H220L125 181H10M244 17H272L178 181H150" fill="#9ee9c8" opacity=".07" />
          <Blackboard episode={episode} panel={panel} label={label} />
          <path d="M0 188H360V220H0Z" fill="#aa5638" />
          <path d="M0 190H360" stroke="#eea360" strokeWidth="5" />
          {[0, 1].map((i) => (
            <rect
              key={i}
              x={204 + i * 6}
              y={165 + i * 13}
              width="135"
              height="13"
              rx="4"
              fill="#f6deac"
              stroke={i ? '#942d45' : '#3878a0'}
              strokeWidth="4"
            />
          ))}
          {!student && (
            <g transform="translate(279 32) scale(.87)">
              <Mo mouth={mouth} teacher />
            </g>
          )}
        </>
      ) : (
        <>
          <circle cx="57" cy="58" r="32" fill="#fff4ab" />
          <path
            fill="#fff4df"
            d="M0 67Q12 44 30 58Q52 34 64 69L120 74H0M230 59Q250 32 270 50Q296 -2 330 41L360 39V62Z"
          />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <g
              key={i}
              transform={`translate(${String(i * 57 - 20)} ${String(104 + (i % 3) * 16)})`}
            >
              <rect width="61" height="94" fill={i % 2 ? '#da8560' : '#fac075'} />
              <path d="M-5 12L6 -7H50L65 12Z" fill="#425263" />
              <path d="M10 26H22V47H10ZM36 26H48V47H36Z" fill="#704c49" />
            </g>
          ))}
          <path d="M0 164L360 141V220H0Z" fill="#a45a40" stroke="#562e36" strokeWidth="5" />
          {!basket && label !== '0' && (
            <g transform="translate(185 20) scale(.94)">
              <Mo mouth={mouth} teacher={false} />
            </g>
          )}
          {basket && (
            <g transform="translate(275 50) scale(.72)">
              <Mo mouth={mouth} teacher={false} />
            </g>
          )}
          {(basket || panel === 4) && (
            <g transform={panel === 4 ? 'translate(0 94)' : 'translate(-8 29) scale(.68)'}>
              <ellipse
                cx="180"
                cy="99"
                rx="145"
                ry="67"
                fill="#844537"
                stroke="#ffbe63"
                strokeWidth="10"
              />
              <ellipse
                cx="180"
                cy="99"
                rx="133"
                ry="56"
                fill="#5b3536"
                stroke="#bb7347"
                strokeWidth="3"
              />
              {basket &&
                [0, 1, 2, 3, 4].map((i) => (
                  <Fish
                    key={i}
                    x={i < 3 ? 110 + 70 * i : 145 + (i - 3) * 70}
                    y={i < 3 ? 79 : 119}
                    scale={1.78}
                  />
                ))}
              <path
                d="M35 100C45 188 315 188 325 100L310 145C274 214 86 214 50 145Z"
                fill="#c47942"
                stroke="#724033"
                strokeWidth="3"
              />
            </g>
          )}
          {(panel === 2 || panel === 1) && (
            <path d="M0 169L360 145V162L0 188Z" stroke="#582d32" strokeWidth="4" fill="#ffb262" />
          )}
        </>
      )}
    </svg>
  );
}
