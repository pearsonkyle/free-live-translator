import type { JSX } from 'react';

const yellow = '#ffde73';
const chalk = '#f3ffed';
const blue = '#79dbff';

function Arrow({
  x,
  y,
  dx,
  dy,
  color,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
}): JSX.Element {
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <g transform={`translate(${String(x)} ${String(y)}) rotate(${String(angle)})`} fill={color}>
      <path
        className="chalk-line"
        d={`M0 0H${String(length)}`}
        pathLength="1"
        stroke={color}
        strokeWidth="3"
      />
      <path d="M0 0L-9 -5V5Z" transform={`translate(${String(length)} 0)`} />
    </g>
  );
}

function Temperature({ panel, label }: { panel: number; label: string }): JSX.Element {
  const start = panel === 1 || label === '−1' || label === '←' ? 0 : panel === 2 ? -1 : -3;
  const end =
    panel === 1
      ? label.includes('→')
        ? 1
        : 0
      : panel === 2
        ? label === '−1' || label === '←'
          ? -1
          : -3
        : panel === 4 || label.endsWith('= 2')
          ? 2
          : label.endsWith('= 0')
            ? 0
            : -3;
  return (
    <g transform="translate(104 92)" textAnchor="middle">
      <path d="M-78 0H78" stroke={chalk} strokeWidth="2" />
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i} transform={`translate(${String((i - 3) * 24)} 0)`}>
          <path d="M0 -5V5" stroke={chalk} />
          <text fill={i - 3 === end ? yellow : chalk} fontSize="17" y="25">
            {i - 3}
          </text>
        </g>
      ))}
      <circle cx={end * 24} r="5" fill={yellow} />
      {start !== end && (
        <Arrow x={start * 24} y={-16} dx={(end - start) * 24} dy={0} color={yellow} />
      )}
      <text fill={blue} fontSize="22" y="-36">
        {end}°C
      </text>
    </g>
  );
}

function Coordinates({ panel, label }: { panel: number; label: string }): JSX.Element {
  const second = panel >= 3;
  const dx = panel === 1 ? 0 : 2;
  const dy = label === '(2, 0)' ? 0 : 1;
  return (
    <g transform="translate(78 129)">
      {[-1, 0, 1, 2, 3, 4].map((i) => (
        <g key={i} stroke={i === 0 ? chalk : '#44746a'}>
          <path d={`M${String(i * 24)} 24V-96M-24 ${String(-i * 24)}H96`} />
        </g>
      ))}
      <g fill={chalk} fontSize="16">
        <text x="100" y="5">
          x
        </text>
        <text x="-4" y="-96">
          y
        </text>
        {[1, 2, 3].map((i) => (
          <g key={i}>
            <text x={i * 24 - 4} y="16">
              {i}
            </text>
            <text x="-17" y={4 - i * 24}>
              {i}
            </text>
          </g>
        ))}
      </g>
      <circle r="4" fill={chalk} />
      {dx !== 0 && <Arrow x={0} y={0} dx={dx * 24} dy={-dy * 24} color={yellow} />}
      {second && <Arrow x={48} y={-24} dx={-24} dy={-48} color={blue} />}
      {panel === 4 && <Arrow x={0} y={0} dx={24} dy={-72} color="#ff9488" />}
    </g>
  );
}

function Matrix({ panel, label }: { panel: number; label: string }): JSX.Element {
  // Reveal each product only once the corresponding row has been evaluated.
  const firstDone = panel > 2 || label === '4' || label === 'x′ = 4';
  const secondDone = panel > 3 || (panel === 3 && label !== '0 × 2 + 1 × 1');
  const solvedRows = Number(firstDone) + Number(secondDone);
  return (
    <g transform="translate(27 44)" fill={chalk} textAnchor="middle" fontSize="18">
      <path
        d="M5 -16H0V39H5M60 -16H65V39H60M91 -16H86V39H91M111 -16H116V39H111M144 -16H139V39H144M164 -16H169V39H164"
        fill="none"
        stroke={chalk}
        strokeWidth="2"
      />
      {[0, 1].map((i) => (
        <g
          key={i}
          transform={`translate(0 ${String(i * 26 + 5)})`}
          fill={panel === i + 2 ? yellow : chalk}
        >
          <text x="18">{i === 0 ? '2' : '0'}</text>
          <text x="47">{i === 0 ? '0' : '1'}</text>
          <text x="101" fill={blue}>
            {i === 0 ? '2' : '1'}
          </text>
          <text x="154">{i >= solvedRows ? '?' : i === 0 ? '4' : '1'}</text>
        </g>
      ))}
      <text x="75" y="17">
        ·
      </text>
      <text x="127" y="17">
        =
      </text>
      <circle cx="44" cy="82" r="19" fill="none" stroke={blue} strokeWidth="2.5" />
      <text x="80" y="87">
        →
      </text>
      <ellipse
        key={label}
        className={panel === 4 ? 'ellipse-stretch' : ''}
        cx="132"
        cy="82"
        rx="38"
        ry="19"
        fill="none"
        stroke={yellow}
        strokeWidth="2.5"
      />
    </g>
  );
}

export function LinearBoard({
  episode,
  panel,
  label,
}: {
  episode: string;
  panel: number;
  label: string;
}): JSX.Element {
  if (episode === 'count-10') return <Temperature panel={panel} label={label} />;
  if (episode === 'count-12') return <Coordinates panel={panel} label={label} />;
  if (episode === 'count-13') return <Matrix panel={panel} label={label} />;
  const checking = panel === 4 || label === '5 + 2 = ?';
  const solved = checking || label === 'x = 5';
  return (
    <g textAnchor="middle" fill={chalk} transform="translate(113 82)">
      <rect
        x="-86"
        y="-24"
        width="40"
        height="40"
        rx="5"
        stroke="#ffe89d"
        strokeWidth="2"
        fill="#966238"
      />
      <text x="-66" y="5" fontSize="24">
        {checking ? '5' : 'x'}
      </text>
      {panel > 1 && (
        <text x="15" y="4" fontSize="24">
          {label === 'x + 2' ? '+ 2' : label === '5 + 2 = ?' ? '+ 2 = ?' : '+ 2 = 7'}
        </text>
      )}
      {panel === 3 && !solved && (
        <>
          <path d="M-78 25H59" stroke={chalk} />
          <text x="-23" y="49" fontSize="19" fill={yellow}>
            − 2
          </text>
          {label !== 'x + 2 − 2' && (
            <text x="44" y="49" fontSize="19" fill={yellow}>
              − 2
            </text>
          )}
        </>
      )}
      {solved && !checking && (
        <text y="55" fontSize="24" fill={yellow}>
          x = 5
        </text>
      )}
      {panel === 4 && (
        <text y="55" fontSize="22" fill={yellow}>
          5 + 2 = 7 ✓
        </text>
      )}
    </g>
  );
}
