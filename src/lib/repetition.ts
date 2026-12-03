/**
 * Removes runaway repetition: the same word, character or phrase over and
 * over, which both the translation models and the speech recogniser can
 * produce when they lose their place (most often on very short input).
 */

interface Unit {
  /** Lower-cased, for comparison. */
  key: string;
  start: number;
  end: number;
}

/** A Chinese, Japanese or Korean character, or a run of letters and digits. */
const UNIT_PATTERN =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[\p{L}\p{M}\p{N}'’]+/gu;

/** Longest repeated phrase looked for, in units. */
const MAX_PHRASE_UNITS = 12;

/**
 * How many copies in a row count as runaway. A single unit needs more, so
 * that "no no no", 谢谢谢谢 and 哈哈哈哈哈 survive; phrases rarely repeat
 * three times.
 */
function minCopies(phraseUnits: number): number {
  return phraseUnits === 1 ? 6 : 3;
}

function splitUnits(text: string): Unit[] {
  return Array.from(text.matchAll(UNIT_PATTERN), (match) => ({
    key: match[0].toLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** How many times units[at, at + size) repeats back to back from `at`. */
function countCopies(units: readonly Unit[], at: number, size: number): number {
  let copies = 1;
  for (;;) {
    const next = at + copies * size;
    if (next + size > units.length) {
      return copies;
    }
    for (let k = 0; k < size; k++) {
      if (units[next + k]?.key !== units[at + k]?.key) {
        return copies;
      }
    }
    copies++;
  }
}

/**
 * Keeps one copy of any word, character or phrase repeated back to back
 * past the threshold, along with whatever text surrounds the run. Ordinary
 * text is returned unchanged.
 */
export function collapseRepeats(text: string): string {
  const units = splitUnits(text);
  let out = '';
  let copiedTo = 0;
  let i = 0;
  while (i < units.length) {
    let best: { size: number; copies: number } | null = null;
    for (let size = 1; size <= MAX_PHRASE_UNITS && i + size * 2 <= units.length; size++) {
      const copies = countCopies(units, i, size);
      if (copies >= minCopies(size) && (!best || copies * size > best.copies * best.size)) {
        best = { size, copies };
      }
    }
    if (!best) {
      i++;
      continue;
    }
    const firstEnd = units[i + best.size - 1]?.end ?? 0;
    const lastEnd = units[i + best.size * best.copies - 1]?.end ?? firstEnd;
    out += text.slice(copiedTo, firstEnd);
    copiedTo = lastEnd;
    i += best.size * best.copies;
  }
  return out + text.slice(copiedTo);
}
