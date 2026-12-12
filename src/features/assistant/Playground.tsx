import { useMemo, useRef, useState, type JSX } from 'react';
import { useAssistantMessages } from './messages';
import { sealedPage } from './sealed';

/**
 * A small page the model wrote, shown in a sandboxed frame. The sandbox allows
 * scripts but not the app's origin, so the page cannot read the app's storage,
 * database or API key, open windows, submit forms or move the app. Its policy
 * blocks loading anything: scripts, styles and pictures must be inline.
 */
export function Playground({ title, html }: { title: string; html: string }): JSX.Element {
  const t = useAssistantMessages().playground;
  const [code, setCode] = useState(false);
  const page = useMemo(() => sealedPage(html), [html]);
  // A second load means the page tried to go somewhere else (the app's own
  // policy blocks it). Stop it there rather than restart it into a loop.
  const loads = useRef(0);
  const [round, setRound] = useState(0);
  const [stopped, setStopped] = useState(false);
  return (
    <section className="playground stack tight" aria-label={title}>
      <strong>{title}</strong>
      {stopped ? (
        <div className="playground-stopped stack tight" role="status">
          <span>{t.stopped}</span>
          <button
            type="button"
            className="btn small-btn"
            onClick={() => {
              loads.current = 0;
              setStopped(false);
              setRound((now) => now + 1);
            }}
          >
            {t.runAgain}
          </button>
        </div>
      ) : (
        <div className="playground-frame">
          <iframe
            key={round}
            title={title}
            sandbox="allow-scripts"
            srcDoc={page}
            referrerPolicy="no-referrer"
            loading="lazy"
            onLoad={() => {
              loads.current += 1;
              if (loads.current > 1) {
                setStopped(true);
              }
            }}
          />
        </div>
      )}
      <span className="muted small">{t.note}</span>
      <button
        type="button"
        className="btn ghost small-btn"
        aria-expanded={code}
        onClick={() => {
          setCode((now) => !now);
        }}
      >
        {code ? t.hideCode : t.showCode}
      </button>
      {code && (
        <pre className="playground-code">
          <code>{html}</code>
        </pre>
      )}
    </section>
  );
}
