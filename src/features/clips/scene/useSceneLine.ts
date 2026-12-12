import { useEffect, useState } from 'react';
import type { WaveLine } from '../../talk/waveLine';
import { mouthAt, syllableAt, type Mouth } from './timing';

export interface LineMoment {
  /** The syllable being said, -1 between syllables. */
  syllable: number;
  /** How many syllables have started so far. */
  reached: number;
  mouth: Mouth;
  /** The line has been said to the end. */
  done: boolean;
}

const REST: LineMoment = { syllable: -1, reached: 0, mouth: 'closed', done: false };

const said = (line: WaveLine): LineMoment => ({
  syllable: -1,
  reached: line.syllables.length,
  mouth: 'closed',
  done: true,
});

/** Where a line is `seconds` after it started. */
export function momentAt(line: WaveLine, seconds: number): LineMoment {
  if (seconds >= line.duration) {
    return said(line);
  }
  return {
    syllable: syllableAt(line.syllables, seconds),
    reached: line.syllables.filter((one) => one.start <= seconds).length,
    mouth: mouthAt(line.syllables, seconds),
    done: false,
  };
}

const same = (a: LineMoment, b: LineMoment): boolean =>
  a.syllable === b.syllable && a.reached === b.reached && a.mouth === b.mouth && a.done === b.done;

/**
 * Follows a line as it is said, a frame at a time, and reports only when
 * something changes (a syllable starts or ends, the mouth opens or closes),
 * so the picture redraws a few times a second rather than every frame.
 * With reduced motion the line counts as said at once: nothing is followed.
 */
export function useSceneLine(line: WaveLine | null, still: boolean): LineMoment {
  const [tracked, setTracked] = useState<{ line: WaveLine | null; moment: LineMoment }>({
    line: null,
    moment: REST,
  });

  useEffect(() => {
    if (!line || still) {
      return;
    }
    let frame = 0;
    let last: LineMoment | null = null;
    const step = (): void => {
      const next = momentAt(line, (performance.now() - line.startedAt) / 1000);
      if (!last || !same(next, last)) {
        last = next;
        setTracked({ line, moment: next });
      }
      if (!next.done) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [line, still]);

  if (!line) {
    return REST;
  }
  if (still) {
    return said(line);
  }
  return tracked.line === line ? tracked.moment : REST;
}
