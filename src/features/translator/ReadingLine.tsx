import { Fragment, type JSX } from 'react';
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
  if (words.length === 0) {
    return null;
  }
  return (
    <span
      className={`readings ${kind}`}
      lang={kind === 'pinyin' ? 'zh-Latn-pinyin' : 'yue-Latn-jyutping'}
      title={label}
    >
      {words.map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="reading-word">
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
          </span>
        </Fragment>
      ))}
    </span>
  );
}
