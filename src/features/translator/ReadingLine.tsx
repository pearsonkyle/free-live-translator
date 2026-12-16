import { Fragment, useState, type JSX } from 'react';
import type { ReadingKind } from '../words/reading';
import type { ReadingWord } from './readings';

/**
 * Pinyin or Jyutping under a Chinese line in the transcript, in tone colours
 * when the learner has them on.
 */
export function ReadingLine({
  words,
  kind,
  toneColours,
  label,
}: {
  words: readonly ReadingWord[];
  kind: ReadingKind;
  toneColours: boolean;
  label: string;
}): JSX.Element | null {
  const [pinned, setPinned] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = words[hover ?? pinned ?? -1];
  if (words.length === 0) {
    return null;
  }
  return (
    <>
      <span
        className={`readings ${kind}`}
        lang={kind === 'pinyin' ? 'zh-Latn-pinyin' : 'yue-Latn-jyutping'}
        title={label}
      >
        {words.map((word, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            {word.hanzi ? (
              <button
                className="reading-word"
                type="button"
                aria-pressed={pinned === i}
                aria-label={word.hanzi + ' · ' + word.syllables.map((s) => s.text).join(' ')}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHover(i);
                }}
                onPointerLeave={() => {
                  setHover(null);
                }}
                onFocus={(e) => {
                  if (e.target.matches(':focus-visible')) setHover(i);
                }}
                onBlur={() => {
                  setHover(null);
                  setPinned(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setHover(null);
                    setPinned(null);
                  }
                }}
                onClick={() => {
                  setHover(null);
                  setPinned(pinned === i ? null : i);
                }}
              >
                {word.syllables.map((syllable, j) => (
                  <Fragment key={j}>
                    {/* Jyutping keeps its syllables apart; pinyin writes a word as one. */}
                    {j > 0 && kind === 'jyutping' && ' '}
                    <span
                      className={
                        toneColours && syllable.tone > 0 ? `t${String(syllable.tone)}` : undefined
                      }
                    >
                      {syllable.text}
                    </span>
                  </Fragment>
                ))}
                {word.after}
              </button>
            ) : (
              <span>
                {word.syllables.map((s) => s.text).join('')}
                {word.after}
              </span>
            )}
          </Fragment>
        ))}
      </span>
      {active?.hanzi && (
        <span className="word-snippet" role="status">
          <strong lang="zh">{active.hanzi}</strong> · {kind === 'pinyin' ? 'Pinyin' : 'Jyutping'} ·{' '}
          {active.syllables.map((s) => s.text).join(' ')}
          {active.gloss && <span lang="en">{active.gloss}</span>}
        </span>
      )}
    </>
  );
}
