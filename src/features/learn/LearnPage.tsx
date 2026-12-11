import type { JSX } from 'react';
import { useShellMessages } from '../../app/shellMessages';
import { ComingSoon } from './ComingSoon';

/** A sketch of the course path: units as stops along a line. */
function PathSketch(): JSX.Element {
  const stops = [
    { x: 40, y: 40, label: '拼音' },
    { x: 130, y: 82, label: '你好' },
    { x: 220, y: 40, label: '家' },
    { x: 310, y: 82, label: '吃' },
    { x: 400, y: 40, label: '工作' },
  ];
  return (
    <svg className="path-sketch" viewBox="0 0 440 122" role="img" aria-hidden="true" lang="zh-Hans">
      <polyline
        points={stops.map((stop) => `${String(stop.x)},${String(stop.y)}`).join(' ')}
        fill="none"
        stroke="var(--c-line)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="2 12"
      />
      {stops.map((stop, i) => (
        <g key={stop.label} transform={`translate(${String(stop.x)} ${String(stop.y)})`}>
          <circle
            r="27"
            fill={i === 0 ? 'var(--c-accent)' : 'var(--c-surface)'}
            stroke="var(--c-border)"
            strokeWidth="2"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={stop.label.length > 1 ? 15 : 20}
            fill={i === 0 ? 'var(--c-accent-ink)' : 'var(--c-ink)'}
          >
            {stop.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function LearnPage(): JSX.Element {
  const t = useShellMessages().learn;
  return (
    <ComingSoon title={t.title} lead={t.lead} coming={t.coming} picture={<PathSketch />}>
      <p className="muted">{t.meanwhile}</p>
    </ComingSoon>
  );
}
