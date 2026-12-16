/**
 * When each syllable is said, found from the voice's own audio: the loudness
 * envelope is split at its deepest dips into exactly as many parts as the
 * line has syllables. The text is known, so only the boundaries are needed.
 */

export interface Span {
  /** Seconds from the start of the audio. */
  start: number;
  end: number;
}

export interface Envelope {
  /** RMS loudness per step, 0–1 scaled to the loudest step. */
  values: Float32Array;
  /** Seconds per step. */
  step: number;
}

/** Steps of 10 ms. */
export const ENVELOPE_STEP = 0.01;
/** A syllable is at least this long, in seconds. */
export const MIN_SYLLABLE = 0.08;
/** Steps below this share of the loudest one count as quiet. */
const QUIET = 0.08;
/** Spoken Chinese runs at about this many seconds per syllable at speed 1. */
export const SECONDS_PER_SYLLABLE = 0.22;

/** The loudness envelope, lightly smoothed and scaled so its peak is 1. */
export function envelope(
  samples: Float32Array,
  sampleRate: number,
  step = ENVELOPE_STEP,
): Envelope {
  const size = Math.max(1, Math.round(sampleRate * step));
  const count = Math.max(1, Math.ceil(samples.length / size));
  const raw = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    const from = i * size;
    const to = Math.min(samples.length, from + size);
    for (let j = from; j < to; j++) {
      const value = samples[j] ?? 0;
      sum += value * value;
    }
    raw[i] = Math.sqrt(sum / Math.max(1, to - from));
  }
  // A three-step moving average keeps single-step clicks from looking like dips.
  const values = new Float32Array(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    const a = raw[i - 1] ?? raw[i] ?? 0;
    const b = raw[i] ?? 0;
    const c = raw[i + 1] ?? raw[i] ?? 0;
    values[i] = (a + b + c) / 3;
    peak = Math.max(peak, values[i] ?? 0);
  }
  if (peak > 0) {
    for (let i = 0; i < count; i++) {
      values[i] = (values[i] ?? 0) / peak;
    }
  }
  return { values, step };
}

/** The first and last loud steps, or null for silence. */
function voicedRange(values: Float32Array): [number, number] | null {
  let first = -1;
  let last = -1;
  for (let i = 0; i < values.length; i++) {
    if ((values[i] ?? 0) >= QUIET) {
      if (first < 0) {
        first = i;
      }
      last = i;
    }
  }
  return first < 0 ? null : [first, last + 1];
}

/** Even parts: for a voice with no audio to read, or a line of one syllable. */
export function evenSpans(count: number, start: number, end: number): Span[] {
  const length = (end - start) / Math.max(1, count);
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    start: start + i * length,
    end: start + (i + 1) * length,
  }));
}

/** How long a system voice will probably take for a line. */
export function estimatedDuration(syllables: number, rate = 1): number {
  return (Math.max(1, syllables) * SECONDS_PER_SYLLABLE) / Math.max(0.25, rate);
}

/** Splits the voiced part of an envelope into `count` syllables at its deepest dips. */
export function spansFromEnvelope(shape: Envelope, count: number): Span[] {
  if (count <= 0) {
    return [];
  }
  const { values, step } = shape;
  const range = voicedRange(values);
  if (!range) {
    return evenSpans(count, 0, values.length * step);
  }
  const [first, last] = range;
  if (count === 1) {
    return [{ start: first * step, end: last * step }];
  }
  const gap = Math.max(1, Math.round(MIN_SYLLABLE / step));
  // Local minima inside the voiced part, deepest first.
  const dips: number[] = [];
  for (let i = first + 1; i < last - 1; i++) {
    const value = values[i] ?? 0;
    if (value <= (values[i - 1] ?? 0) && value < (values[i + 1] ?? 0)) {
      dips.push(i);
    }
  }
  dips.sort((a, b) => (values[a] ?? 0) - (values[b] ?? 0) || a - b);
  const cuts: number[] = [];
  for (const dip of dips) {
    if (cuts.length === count - 1) {
      break;
    }
    if (dip - first < gap || last - dip < gap) {
      continue;
    }
    if (cuts.every((cut) => Math.abs(cut - dip) >= gap)) {
      cuts.push(dip);
    }
  }
  // Too few dips (a smooth stretch of speech): split the longest parts evenly.
  const bounds = [first, ...cuts.sort((a, b) => a - b), last];
  while (bounds.length < count + 1) {
    let widest = 0;
    for (let i = 1; i < bounds.length - 1; i++) {
      const width = (bounds[i + 1] ?? 0) - (bounds[i] ?? 0);
      if (width > (bounds[widest + 1] ?? 0) - (bounds[widest] ?? 0)) {
        widest = i;
      }
    }
    const from = bounds[widest] ?? first;
    const to = bounds[widest + 1] ?? last;
    bounds.splice(widest + 1, 0, (from + to) / 2);
  }
  // A cut sits at the bottom of a dip; the syllable itself starts where the
  // loudness climbs back, which is where the lips and tongue are seen to move.
  return bounds.slice(0, -1).map((bound, i) => {
    const end = bounds[i + 1] ?? last;
    const start = i === 0 ? bound : onsetAfter(values, Math.round(bound), Math.round(end));
    return { start: start * step, end: end * step };
  });
}

/** The first step after a dip that has climbed a third of the way to the syllable's peak. */
function onsetAfter(values: Float32Array, from: number, to: number): number {
  const floor = values[from] ?? 0;
  let peak = floor;
  for (let i = from; i < to; i++) {
    peak = Math.max(peak, values[i] ?? 0);
  }
  const level = floor + (peak - floor) / 3;
  for (let i = from; i < to; i++) {
    if ((values[i] ?? 0) >= level && i > from) {
      return i;
    }
  }
  return from;
}

/** Syllable spans for a voice's audio. */
export function syllableSpans(samples: Float32Array, sampleRate: number, count: number): Span[] {
  return spansFromEnvelope(envelope(samples, sampleRate), count);
}

/** Preserve the quiet attack before a vowel and the release after it. The
 * transcript offsets are milliseconds in the original recording, before stretch. */
export function wordWindow(
  samples: Float32Array,
  sampleRate: number,
  range: { first: number; last: number; total: number; starts?: readonly number[] | undefined },
): Span | null {
  const { first, last, total, starts } = range;
  if (first < 0 || last <= first || last > total) return null;
  const duration = samples.length / sampleRate;
  const aligned = starts?.length === total ? starts : undefined;
  const spans = aligned ? null : syllableSpans(samples, sampleRate, total);
  const onset = (i: number) => {
    const ms = aligned?.[i];
    return ms === undefined ? (spans?.[i]?.start ?? duration) : ms / 1000;
  };
  const from = onset(first);
  const until = last === total ? duration : onset(last);
  // Keep a short lead-in for unvoiced consonants. At a shared boundary,
  // favour the quietest point near the next attack over its loud vowel.
  const lead =
    first === 0 ? 0 : Math.max(0, from - Math.min(0.085, (from - onset(first - 1)) * 0.32));
  let end = until;
  if (last < total) {
    const shape = envelope(samples, sampleRate, 0.005);
    const low = Math.max(onset(last - 1) + 0.085, until - 0.055);
    const high = Math.min(duration, until + 0.03);
    let score = Infinity;
    for (let i = Math.ceil(low / shape.step); i <= Math.floor(high / shape.step); i++) {
      const at = i * shape.step;
      const cost = (shape.values[i] ?? 1) + Math.abs(at - until) * 2;
      if (cost < score) {
        score = cost;
        end = at;
      }
    }
  }
  return { start: lead, end: Math.min(duration, Math.max(end, lead + 0.18)) };
}
