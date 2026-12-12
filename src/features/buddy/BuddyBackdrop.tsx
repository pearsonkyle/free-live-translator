import { useId } from 'react';
/**
 * The scenes behind the study buddy, drawn in the Paper & Ink style. Earned
 * from the wardrobe; "plain" follows the theme.
 */

function Classroom() {
  return (
    <>
      <rect width="300" height="360" fill="#e9e2cf" />
      <rect x="0" y="300" width="300" height="60" fill="#c9b48e" />
      <rect
        x="30"
        y="40"
        width="240"
        height="150"
        rx="6"
        fill="#2f4a3a"
        stroke="#6b4a2f"
        strokeWidth="8"
      />
      <text
        x="70"
        y="110"
        fill="#f4f1ea"
        fontSize="40"
        lang="zh-Hans"
        fontFamily="var(--font-kai, serif)"
        opacity="0.85"
      >
        你好
      </text>
      <text
        x="70"
        y="150"
        fill="#f4f1ea"
        fontSize="16"
        fontFamily="var(--font-mono, monospace)"
        opacity="0.7"
      >
        nǐ hǎo
      </text>
      <path
        d="M180 90 h60 M180 115 h45 M180 140 h55"
        stroke="#f4f1ea"
        strokeWidth="3"
        opacity="0.5"
      />
      <rect x="40" y="186" width="220" height="8" fill="#6b4a2f" />
    </>
  );
}

function Cafe() {
  return (
    <>
      <rect width="300" height="360" fill="#f0dcc2" />
      <rect x="0" y="290" width="300" height="70" fill="#8a5a3b" />
      <rect x="0" y="282" width="300" height="10" fill="#6b4a2f" />
      {[60, 150, 240].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="40" stroke="#232323" strokeWidth="2" />
          <path
            d={`M${String(x - 16)} 56 Q${String(x)} 30 ${String(x + 16)} 56 Z`}
            fill="#ff9d00"
            stroke="#232323"
            strokeWidth="2"
          />
          <circle cx={x} cy="62" r="7" fill="#ffd21e" opacity="0.7" />
        </g>
      ))}
      <rect x="20" y="110" width="110" height="8" fill="#6b4a2f" />
      <rect x="170" y="110" width="110" height="8" fill="#6b4a2f" />
      {[34, 64, 94, 184, 214, 244].map((x, index) => (
        <path
          key={x}
          d={`M${String(x)} 92 h20 v14 q-10 6 -20 0 Z`}
          fill={index % 2 === 0 ? '#fbf8f1' : '#3b7cf6'}
          stroke="#232323"
          strokeWidth="2"
        />
      ))}
      <rect
        x="196"
        y="150"
        width="78"
        height="56"
        rx="4"
        fill="#2f2a26"
        stroke="#6b4a2f"
        strokeWidth="4"
      />
      <text
        x="208"
        y="186"
        fill="#f4f1ea"
        fontSize="22"
        lang="zh-Hans"
        fontFamily="var(--font-kai, serif)"
      >
        咖啡
      </text>
    </>
  );
}

function Office() {
  return (
    <>
      <rect width="300" height="360" fill="#dfe6ec" />
      <rect
        x="40"
        y="30"
        width="220"
        height="170"
        rx="4"
        fill="#bcd3e6"
        stroke="#55524b"
        strokeWidth="6"
      />
      {[
        [60, 110, 30, 90],
        [96, 80, 26, 120],
        [128, 120, 34, 80],
        [168, 70, 28, 130],
        [202, 100, 40, 100],
      ].map(([x = 0, y = 0, w = 0, h = 0]) => (
        <rect key={x} x={x} y={y} width={w} height={h} fill="#8fa7bd" />
      ))}
      <line x1="150" y1="30" x2="150" y2="200" stroke="#55524b" strokeWidth="4" />
      <line x1="40" y1="115" x2="260" y2="115" stroke="#55524b" strokeWidth="4" />
      <rect x="0" y="300" width="300" height="60" fill="#c8c2b4" />
      <rect x="0" y="292" width="300" height="10" fill="#9c9484" />
      <path d="M262 292 q-6 -40 4 -70 q6 30 -4 70" fill="#3e8e5e" />
      <path d="M268 292 q14 -36 2 -66 q-10 30 -2 66" fill="#2f7a4e" />
      <rect x="252" y="270" width="26" height="24" rx="3" fill="#b23a35" />
    </>
  );
}

function Teahouse() {
  return (
    <>
      <rect width="300" height="360" fill="#7a2e2a" />
      <circle cx="150" cy="120" r="86" fill="#f1e6de" stroke="#3a1a17" strokeWidth="8" />
      <g stroke="#7a2e2a" strokeWidth="4" opacity="0.55">
        <path d="M64 120 h172 M150 34 v172 M90 60 l120 120 M210 60 l-120 120" />
      </g>
      {[30, 270].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="40" stroke="#e8c15a" strokeWidth="2" />
          <ellipse cx={x} cy="66" rx="20" ry="26" fill="#ef3e36" stroke="#e8c15a" strokeWidth="3" />
          <rect x={x - 8} y="38" width="16" height="6" fill="#e8c15a" />
          <rect x={x - 8} y="88" width="16" height="6" fill="#e8c15a" />
          <line x1={x} y1="94" x2={x} y2="112" stroke="#e8c15a" strokeWidth="3" />
        </g>
      ))}
      <rect x="0" y="300" width="300" height="60" fill="#3a1a17" />
      <text
        x="128"
        y="252"
        fill="#e8c15a"
        fontSize="40"
        lang="zh-HK"
        fontFamily="var(--font-kai, serif)"
      >
        茶
      </text>
    </>
  );
}

function Harbour({ uid }: { uid: string }) {
  const lit = [
    [22, 214],
    [30, 236],
    [70, 190],
    [78, 222],
    [118, 160],
    [126, 200],
    [170, 176],
    [178, 214],
    [222, 150],
    [230, 196],
    [262, 206],
  ];
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141d36" />
          <stop offset="1" stopColor="#34476f" />
        </linearGradient>
      </defs>
      <rect width="300" height="360" fill={`url(#${uid}-night)`} />
      {[
        [40, 40],
        [90, 70],
        [200, 30],
        [250, 80],
        [150, 50],
      ].map(([x = 0, y = 0]) => (
        <circle key={x} cx={x} cy={y} r="1.6" fill="#fff1c6" />
      ))}
      {[
        [10, 200, 34, 80],
        [56, 176, 34, 104],
        [100, 140, 40, 140],
        [150, 166, 38, 114],
        [196, 126, 44, 154],
        [248, 188, 40, 92],
      ].map(([x = 0, y = 0, w = 0, h = 0]) => (
        <rect key={x} x={x} y={y} width={w} height={h} fill="#1b2440" />
      ))}
      {lit.map(([x = 0, y = 0]) => (
        <rect
          key={`${String(x)}-${String(y)}`}
          x={x}
          y={y}
          width="6"
          height="4"
          fill="#ffd21e"
          opacity="0.85"
        />
      ))}
      <rect x="0" y="280" width="300" height="80" fill="#1a2a4a" />
      {[40, 110, 190, 250].map((x) => (
        <path
          key={x}
          d={`M${String(x)} 296 h18 M${String(x + 6)} 312 h12`}
          stroke="#ffd21e"
          strokeWidth="2"
          opacity="0.4"
        />
      ))}
    </>
  );
}

const SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
  'backdrop-classroom': Classroom,
  'backdrop-cafe': Cafe,
  'backdrop-office': Office,
  'backdrop-teahouse': Teahouse,
  'backdrop-harbour': Harbour,
};

export function BuddyBackdrop({ id }: { id: string | undefined }) {
  // Gradient ids must be unique on the page: the buddy can be drawn more than once.
  const uid = `buddy${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const Scene = id === undefined ? undefined : SCENES[id];
  return (
    <svg
      className="buddy-backdrop"
      viewBox="0 0 300 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-backdrop={id ?? 'backdrop-plain'}
    >
      {Scene ? (
        <Scene uid={uid} />
      ) : (
        <>
          <defs>
            <radialGradient id={`${uid}-plain`} cx="0.5" cy="0.38" r="0.7">
              <stop offset="0" stopColor="var(--c-surface)" />
              <stop offset="1" stopColor="var(--c-track)" />
            </radialGradient>
          </defs>
          <rect width="300" height="360" fill={`url(#${uid}-plain)`} />
        </>
      )}
    </svg>
  );
}
