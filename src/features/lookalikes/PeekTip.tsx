import { useLayoutEffect, useRef, type JSX } from 'react';
import { createPortal } from 'react-dom';

const GAP = 8;

/** What a held character shows: how to say it and its nearest English. */
export interface PeekInfo {
  char: string;
  pinyin: string;
  jyutping: string;
  meaning: string;
}

export interface Shown {
  info: PeekInfo;
  anchor: { left: number; top: number; bottom: number; width: number };
}

/** A held character's reading and meaning, beside it and never off screen. */
export function PeekTip({
  shown,
  lang,
  track,
}: {
  shown: Shown;
  lang: string;
  track: 'mandarin' | 'cantonese' | 'both';
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  // Above the held character, or below it near the top; never off screen.
  useLayoutEffect(() => {
    const tip = ref.current;
    if (!tip) {
      return;
    }
    const { width, height } = tip.getBoundingClientRect();
    const viewport = document.documentElement.clientWidth || window.innerWidth;
    const centre = shown.anchor.left + shown.anchor.width / 2;
    const left = Math.max(GAP, Math.min(centre - width / 2, viewport - width - GAP));
    const above = shown.anchor.top - height - GAP;
    tip.style.left = `${String(Math.round(left))}px`;
    tip.style.top = `${String(Math.round(above >= GAP ? above : shown.anchor.bottom + GAP))}px`;
    tip.style.visibility = 'visible';
  }, [shown]);
  const { info } = shown;
  const pinyin = track !== 'cantonese' && info.pinyin !== '' && (
    <span className="chip reading mandarin" lang="zh-Latn-pinyin">
      {info.pinyin}
    </span>
  );
  const jyutping = track !== 'mandarin' && info.jyutping !== '' && (
    <span className="chip reading cantonese" lang="yue-Latn">
      {info.jyutping}
    </span>
  );
  return createPortal(
    <div ref={ref} className="peek-tip" role="tooltip" style={{ visibility: 'hidden' }}>
      <span className="hz peek-char" lang={lang}>
        {info.char}
      </span>
      <span className="peek-text">
        <span className="row tight wrap">
          {track === 'cantonese' ? jyutping : pinyin}
          {track === 'both' && jyutping}
        </span>
        {info.meaning !== '' && <span className="peek-meaning">{info.meaning}</span>}
      </span>
    </div>,
    document.body,
  );
}
