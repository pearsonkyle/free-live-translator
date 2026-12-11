import type { PitchFrame } from './track';

/**
 * Finding syllables in a pitch track: runs of voiced frames, joined across
 * short gaps, then split at loudness dips or merged until there are as many
 * as the learner was asked to say.
 */

export interface Span {
  /** First frame. */
  start: number;
  /** One past the last frame. */
  end: number;
}

/** Unvoiced gaps up to this many frames (30 ms) stay inside a syllable. */
const MAX_GAP = 3;
/** Voiced runs shorter than this (60 ms) are clicks or breaths. */
const MIN_FRAMES = 6;

const length = (span: Span): number => span.end - span.start;

export function voicedRuns(frames: readonly PitchFrame[]): Span[] {
  const runs: Span[] = [];
  let start = -1;
  let lastVoiced = -1;
  frames.forEach((frame, i) => {
    if (frame.hz === null) {
      return;
    }
    if (start >= 0 && i - lastVoiced - 1 > MAX_GAP) {
      runs.push({ start, end: lastVoiced + 1 });
      start = -1;
    }
    if (start < 0) {
      start = i;
    }
    lastVoiced = i;
  });
  if (start >= 0) {
    runs.push({ start, end: lastVoiced + 1 });
  }
  return runs.filter((run) => length(run) >= MIN_FRAMES);
}

/** Splits a run where it is quietest, away from its ends. */
function split(frames: readonly PitchFrame[], run: Span): [Span, Span] {
  const from = run.start + Math.floor(length(run) * 0.25);
  const to = run.end - Math.floor(length(run) * 0.25);
  let at = Math.floor((run.start + run.end) / 2);
  let quietest = Infinity;
  for (let i = from; i < to; i += 1) {
    const rms = frames[i]?.rms ?? Infinity;
    if (rms < quietest) {
      quietest = rms;
      at = i;
    }
  }
  return [
    { start: run.start, end: at },
    { start: at + 1, end: run.end },
  ];
}

/**
 * The syllables in a track; with `expected`, exactly that many when the
 * track has any voice at all.
 */
export function findSyllables(frames: readonly PitchFrame[], expected?: number): Span[] {
  const runs = voicedRuns(frames);
  if (expected === undefined || runs.length === 0) {
    return runs;
  }
  while (runs.length > expected) {
    const lengths = runs.map(length);
    const typical = [...lengths].sort((a, b) => a - b)[Math.floor(lengths.length / 2)] ?? 0;
    const shortest = lengths.indexOf(Math.min(...lengths));
    if ((lengths[shortest] ?? 0) < typical * 0.4) {
      runs.splice(shortest, 1);
      continue;
    }
    // Join the two runs with the smallest gap between them.
    let join = 0;
    for (let i = 1; i < runs.length - 1; i += 1) {
      const gap = (runs[i + 1]?.start ?? 0) - (runs[i]?.end ?? 0);
      const best = (runs[join + 1]?.start ?? 0) - (runs[join]?.end ?? 0);
      if (gap < best) {
        join = i;
      }
    }
    const first = runs[join];
    const second = runs[join + 1];
    if (!first || !second) {
      break;
    }
    runs.splice(join, 2, { start: first.start, end: second.end });
  }
  while (runs.length < expected) {
    const longest = runs.reduce(
      (best, run, i) => (length(run) > length(runs[best] ?? run) ? i : best),
      0,
    );
    const run = runs[longest];
    if (!run || length(run) < MIN_FRAMES * 2) {
      break;
    }
    runs.splice(longest, 1, ...split(frames, run));
  }
  return runs;
}

/** The pitch of a syllable's voiced frames, its first and last tenth left out (onset and release). */
export function contourOf(frames: readonly PitchFrame[], span: Span): number[] {
  const values = frames
    .slice(span.start, span.end)
    .flatMap((frame) => (frame.hz === null ? [] : [frame.hz]));
  const trim = values.length >= 10 ? Math.floor(values.length * 0.1) : 0;
  return values.slice(trim, values.length - trim);
}
