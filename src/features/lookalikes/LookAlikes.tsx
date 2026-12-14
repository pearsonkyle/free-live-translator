import type { JSX } from 'react';
import { Link } from 'react-router';
import { Section } from '../../design/controls';
import type { CharTable } from '../../engines/chars/chars';
import { useWordsMessages } from '../words/messages';
import { useChars, useShapes, valueOf } from '../words/useContent';
import { useWriteMessages } from '../write/messages';
import { GRAPH_HEIGHT, GRAPH_WIDTH, graphLayout, NODE_RADIUS, percent } from './layout';
import { firstMeaning } from './drill';
import { usePeek } from './usePeek';
import './lookalikes.css';

const SHOWN = 8;

const charPath = (char: string): string => `/char/${encodeURIComponent(char)}`;

/** A character's reading and first meaning, for a screen reader: what holding it shows. */
function spoken(table: CharTable | null, char: string): string[] {
  const info = table?.get(char);
  if (!info) {
    return [];
  }
  return [info.pinyin[0] ?? '', firstMeaning(info.definition) ?? ''].filter((part) => part !== '');
}

/**
 * The characters that look like this one: a row of links and a little map of
 * how alike. Hold one to see how it is said and what it means.
 */
export function LookAlikes({ char, lang }: { char: string; lang: string }): JSX.Element | null {
  const t = useWriteMessages().lookAlikes;
  const words = useWordsMessages();
  const index = valueOf(useShapes());
  const table = valueOf(useChars());
  const peek = usePeek({ table, lang });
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
      <p className="muted small">
        {t.detail} {t.holdHint}
      </p>
      <div className="lookalike-row">
        {neighbours.map((near) => (
          <Link
            key={near.char}
            {...peek.hold(near.char)}
            className="lookalike holdable"
            to={charPath(near.char)}
            aria-label={[
              near.char,
              ...spoken(table, near.char),
              t.similarity(percent(near.score)),
            ].join(', ')}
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
          <Link
            key={node.char}
            {...peek.hold(node.char)}
            className="holdable"
            to={charPath(node.char)}
            tabIndex={-1}
          >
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
      {peek.tip}
    </Section>
  );
}
