import type { JSX } from 'react';
import { speechChars } from '../../../engines/align/align';
import type { WaveSyllable } from '../../talk/waveLine';

/**
 * The line under the picture as it is said, karaoke style: each character
 * takes its tone colour when it is reached, and the one being said is
 * underlined, so colour is never the only cue. Readings sit above when the
 * learner shows them.
 */
export function SceneCaption({
  text,
  syllables,
  reached,
  current,
  toneColours,
  readings,
  lang,
}: {
  /** The line as shown (in the learner's script). */
  text: string;
  syllables: readonly WaveSyllable[];
  /** How many syllables have started. */
  reached: number;
  /** The syllable being said, -1 for none. */
  current: number;
  toneColours: boolean;
  readings: boolean;
  lang: string;
}): JSX.Element {
  const spoken = new Set(speechChars(text));
  let index = -1;
  return (
    <p
      className={readings ? 'scene-caption with-readings' : 'scene-caption'}
      lang={lang}
      aria-hidden="true"
    >
      {Array.from(text).map((char, i) => {
        if (!spoken.has(char)) {
          return (
            <span key={i} className="cap-mark">
              {char}
            </span>
          );
        }
        index += 1;
        const syllable = syllables[index];
        const state = index === current ? 'now' : index < reached ? 'said' : 'ahead';
        const tone =
          toneColours && state !== 'ahead' && syllable && syllable.tone > 0
            ? ` t${String(syllable.tone)}`
            : '';
        return readings ? (
          <ruby key={i} className={`cap-char ${state}${tone}`}>
            {char}
            <rt>{syllable?.reading ?? ''}</rt>
          </ruby>
        ) : (
          <span key={i} className={`cap-char ${state}${tone}`}>
            {char}
          </span>
        );
      })}
    </p>
  );
}
