import { useEffect, useRef, useState, type JSX } from 'react';
import { contentStore, type StrokeData } from '../../content/store';

type HanziWriterInstance = import('hanzi-writer').default;

/** Theme colours as hex, read from the page so that strokes follow the theme. */
function themeColour(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
}

/** The 米 grid drawn behind characters, as on squared practice paper. */
export function GridLines(): JSX.Element {
  return (
    <svg className="mi-grid" viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
      <rect x="1" y="1" width="98" height="98" />
      <line x1="50" y1="1" x2="50" y2="99" />
      <line x1="1" y1="50" x2="99" y2="50" />
      <line x1="1" y1="1" x2="99" y2="99" />
      <line x1="99" y1="1" x2="1" y2="99" />
    </svg>
  );
}

export type StrokeState = 'loading' | 'ready' | 'none';

/**
 * Draws a character from its stroke data (Make Me a Hanzi via
 * hanzi-writer-data) and animates its stroke order on request. Without stroke
 * data, the character is shown in a calligraphic font instead.
 */
export function StrokePlayer({
  char,
  size = 200,
  lang,
  playLabel,
  noStrokesNote,
  onState,
}: {
  char: string;
  size?: number;
  lang?: string | undefined;
  playLabel: string;
  noStrokesNote?: JSX.Element | undefined;
  onState?: (state: StrokeState) => void;
}): JSX.Element {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriterInstance | null>(null);
  const [shown, setShown] = useState<{ key: string; state: StrokeState }>({
    key: '',
    state: 'loading',
  });
  const state: StrokeState = shown.key === `${char}|${String(size)}` ? shown.state : 'loading';
  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    const run = { live: true };
    const isLive = (): boolean => run.live;
    const holder = holderRef.current;
    const key = `${char}|${String(size)}`;
    const report = (next: StrokeState): void => {
      if (run.live) {
        setShown({ key, state: next });
        onStateRef.current?.(next);
      }
    };
    void (async () => {
      const data: StrokeData | null = await contentStore()
        .strokes(char)
        .catch(() => null);
      if (!run.live) {
        return;
      }
      if (!data || !holder) {
        report('none');
        return;
      }
      const found = data;
      const { default: HanziWriter } = await import('hanzi-writer');
      if (!isLive()) {
        return;
      }
      holder.replaceChildren();
      writerRef.current = HanziWriter.create(holder, char, {
        width: size,
        height: size,
        padding: Math.round(size * 0.06),
        showOutline: true,
        strokeColor: themeColour('--c-ink', '#232323'),
        outlineColor: themeColour('--c-line', '#d8d3c8'),
        radicalColor: themeColour('--tone-4', '#2558c9'),
        highlightColor: themeColour('--c-accent', '#ffd21e'),
        strokeAnimationSpeed: 1.2,
        delayBetweenStrokes: 220,
        charDataLoader: () => found,
      });
      report('ready');
    })();
    return () => {
      run.live = false;
      writerRef.current = null;
      holder?.replaceChildren();
    };
  }, [char, size]);

  return (
    <div className="stroke-player stack tight">
      <div className="stroke-box" style={{ width: size, height: size }}>
        <GridLines />
        <div ref={holderRef} className="stroke-writer" />
        {state !== 'ready' && (
          <span
            className="stroke-glyph hz-kai"
            lang={lang}
            style={{ fontSize: Math.round(size * 0.78) }}
            aria-hidden={state === 'loading'}
          >
            {char}
          </span>
        )}
      </div>
      {state === 'ready' && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            void writerRef.current?.animateCharacter();
          }}
        >
          {playLabel}
        </button>
      )}
      {state === 'none' && noStrokesNote}
    </div>
  );
}
