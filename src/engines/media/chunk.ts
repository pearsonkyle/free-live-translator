/**
 * Long recordings become study parts of two to three minutes, cut at the
 * longest pause between lines in that window, so a part never starts or
 * ends mid-sentence.
 */

export interface Timed {
  start: number;
  end: number;
}

export interface ChunkOptions {
  /** Seconds: a part is at least this long unless the recording ends… */
  min?: number;
  /** …and at most this long unless one line is longer. */
  max?: number;
  /** A last part shorter than this joins the one before. */
  tail?: number;
}

export const PART_MIN_SEC = 120;
export const PART_MAX_SEC = 180;
const TAIL_SEC = 30;

export function chunkTimed<T extends Timed>(
  items: readonly T[],
  { min = PART_MIN_SEC, max = PART_MAX_SEC, tail = TAIL_SEC }: ChunkOptions = {},
): T[][] {
  const parts: T[][] = [];
  let from = 0;
  while (from < items.length) {
    const first = items[from];
    const last = items[items.length - 1];
    if (!first || !last) {
      break;
    }
    const partStart = first.start;
    if (last.end - partStart <= max) {
      parts.push(items.slice(from));
      break;
    }
    let cut = -1;
    let widest = -Infinity;
    let firstAfterMin = -1;
    for (let j = from + 1; j < items.length; j++) {
      const item = items[j];
      const before = items[j - 1];
      if (!item || !before) {
        break;
      }
      const offset = item.start - partStart;
      if (offset < min) {
        continue;
      }
      if (firstAfterMin < 0) {
        firstAfterMin = j;
      }
      if (offset > max) {
        break;
      }
      const gap = item.start - before.end;
      if (gap > widest) {
        widest = gap;
        cut = j;
      }
    }
    if (cut < 0) {
      cut = firstAfterMin < 0 ? items.length : firstAfterMin;
    }
    parts.push(items.slice(from, cut));
    from = cut;
  }
  const end = parts[parts.length - 1];
  const before = parts[parts.length - 2];
  if (end && before) {
    const length = (end[end.length - 1]?.end ?? 0) - (end[0]?.start ?? 0);
    if (length < tail) {
      parts.splice(parts.length - 2, 2, [...before, ...end]);
    }
  }
  return parts;
}
