import type { JSX } from 'react';
import { Link } from 'react-router';
import { useShellMessages } from '../../app/shellMessages';
import { ChevronIcon } from '../../design/navIcons';
import { useWordsMessages } from '../words/messages';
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

function ToolLink({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail: string;
}): JSX.Element {
  return (
    <li>
      <Link className="link-row" to={to}>
        <span className="stack tight">
          <span className="field-label">{title}</span>
          <span className="muted small">{detail}</span>
        </span>
        <ChevronIcon />
      </Link>
    </li>
  );
}

export default function LearnPage(): JSX.Element {
  const t = useShellMessages().learn;
  const words = useWordsMessages();
  return (
    <ComingSoon title={t.title} lead={t.lead} coming={t.coming} picture={<PathSketch />}>
      <section className="stack tight" aria-labelledby="learn-ready">
        <h2 className="section-title" id="learn-ready">
          {t.readyNow}
        </h2>
        <ul className="link-list panel flush">
          <ToolLink to="/dictionary" title={words.dictionary.title} detail={t.dictionaryDetail} />
          <ToolLink to="/read" title={words.reader.title} detail={t.readerDetail} />
        </ul>
      </section>
      <p className="muted">{t.meanwhile}</p>
    </ComingSoon>
  );
}
