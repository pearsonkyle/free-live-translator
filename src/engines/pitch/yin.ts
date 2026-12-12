/**
 * The YIN pitch estimator (de Cheveigné & Kawahara, 2002) for one frame of
 * audio: the period is the lag at which the frame best matches a shifted
 * copy of itself, found from the cumulative mean normalised difference.
 */

export interface PitchEstimate {
  /** Fundamental frequency in Hz. */
  hz: number;
  /** 0–1: how periodic the frame is (1 minus YIN's normalised difference at the period). */
  clarity: number;
}

export interface YinOptions {
  minHz?: number;
  maxHz?: number;
  /** YIN's absolute threshold: the first dip below this is taken as the period. */
  threshold?: number;
}

/** Lowest and highest voices the app listens for: deep speaking voices to children's. */
export const MIN_HZ = 65;
export const MAX_HZ = 500;
/** Frames whose best dip is above this are not voiced. */
const UNVOICED = 0.35;

export function yin(
  frame: ArrayLike<number>,
  sampleRate: number,
  { minHz = MIN_HZ, maxHz = MAX_HZ, threshold = 0.15 }: YinOptions = {},
): PitchEstimate | null {
  const maxLag = Math.min(Math.floor(sampleRate / minHz), Math.floor(frame.length / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const width = frame.length - maxLag;
  if (maxLag <= minLag || width <= 0) {
    return null;
  }
  // Difference function d(τ), then its cumulative mean normalised form d'(τ).
  const normalised = new Float64Array(maxLag + 1);
  normalised[0] = 1;
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag += 1) {
    let sum = 0;
    for (let i = 0; i < width; i += 1) {
      const delta = (frame[i] ?? 0) - (frame[i + lag] ?? 0);
      sum += delta * delta;
    }
    running += sum;
    normalised[lag] = running === 0 ? 1 : (sum * lag) / running;
  }
  let lag = -1;
  for (let t = minLag; t <= maxLag; t += 1) {
    if ((normalised[t] ?? 1) < threshold) {
      // Walk down to the bottom of this dip.
      while (t + 1 <= maxLag && (normalised[t + 1] ?? 1) < (normalised[t] ?? 1)) {
        t += 1;
      }
      lag = t;
      break;
    }
  }
  if (lag < 0) {
    // No dip under the threshold: take the deepest one, if it is deep enough.
    let best = minLag;
    for (let t = minLag + 1; t <= maxLag; t += 1) {
      if ((normalised[t] ?? 1) < (normalised[best] ?? 1)) {
        best = t;
      }
    }
    if ((normalised[best] ?? 1) > UNVOICED) {
      return null;
    }
    lag = best;
  }
  // Parabolic interpolation between neighbouring lags for a finer period.
  const before = normalised[lag - 1] ?? normalised[lag] ?? 1;
  const at = normalised[lag] ?? 1;
  const after = normalised[lag + 1] ?? at;
  const curve = before - 2 * at + after;
  const shift = curve > 0 ? (0.5 * (before - after)) / curve : 0;
  const period = lag + Math.max(-1, Math.min(1, shift));
  return { hz: sampleRate / period, clarity: Math.max(0, Math.min(1, 1 - at)) };
}
