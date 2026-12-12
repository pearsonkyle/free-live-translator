import type { JSX } from 'react';
import { Link } from 'react-router';
import { Section } from '../../design/controls';
import { useWordsMessages } from '../words/messages';
import { useShapes, valueOf } from '../words/useContent';
import { useWriteMessages } from '../write/messages';
import { GRAPH_HEIGHT, GRAPH_WIDTH, graphLayout, NODE_RADIUS, percent } from './layout';
import './lookalikes.css';

const SHOWN = 8;

const charPath = (char: string): string => `/char/${encodeURIComponent(char)}`;

/** The characters that look like this one: a row of links and a little map of how alike. */
export function LookAlikes({ char, lang }: { char: string; lang: string }): JSX.Element | null {
  const t = useWriteMessages().lookAlikes;
  const words = useWordsMessages();
  const index = valueOf(useShapes());
  if (!index) {
    return null;
  }
  if (!index.has(char)) {
    return index.complete ? null : (
      <Section title={t.title}>
        <p className="muted small">
          {t.needsPack} <Link to="/me/offline">{words.offlineLibrary}</Link>
        </p>
      </Section>
    );
  }
  // The index ranks by shape and shared parts; shown here by shape alone, most alike first.
  const neighbours = index.lookAlikes(char, SHOWN).sort((a, b) => b.score - a.score);
  if (neighbours.length === 0) {
    return (
      <Section title={t.title}>
        <p className="muted">{t.none}</p>
      </Section>
    );
  }
  const nodes = graphLayout(neighbours);
  const cx = GRAPH_WIDTH / 2;
  const cy = GRAPH_HEIGHT / 2;
  return (
    <Section title={t.title}>
      <p className="muted small">{t.detail}</p>
      <div className="lookalike-row">
        {neighbours.map((near) => (
          <Link
            key={near.char}
            className="lookalike"
            to={charPath(near.char)}
            aria-label={`${near.char}, ${t.similarity(percent(near.score))}`}
          >
            <span className="hz" lang={lang}>
              {near.char}
            </span>
            <span className="mono-label">{percent(near.score)}%</span>
          </Link>
        ))}
      </div>
      {/* The row above has the same links for keyboards and screen readers. */}
      <svg
        className="neighbour-graph"
        viewBox={`0 0 ${String(GRAPH_WIDTH)} ${String(GRAPH_HEIGHT)}`}
        aria-hidden="true"
        focusable="false"
      >
        {nodes.map((node) => (
          <line
            key={`edge-${node.char}`}
            className="edge"
            x1={cx}
            y1={cy}
            x2={node.x}
            y2={node.y}
            strokeWidth={node.weight}
          />
        ))}
        {nodes.map((node) => (
          <Link key={node.char} to={charPath(node.char)} tabIndex={-1}>
            <g className="node" transform={`translate(${String(node.x)} ${String(node.y)})`}>
              <circle r={NODE_RADIUS} />
              <text className="hz" lang={lang}>
                {node.char}
              </text>
            </g>
          </Link>
        ))}
        <g className="node centre" transform={`translate(${String(cx)} ${String(cy)})`}>
          <circle r={NODE_RADIUS + 6} />
          <text className="hz" lang={lang}>
            {char}
          </text>
        </g>
      </svg>
      <Link className="btn ghost" to={`/practice/lookalikes?char=${encodeURIComponent(char)}`}>
        {t.practise}
      </Link>
    </Section>
  );
}
