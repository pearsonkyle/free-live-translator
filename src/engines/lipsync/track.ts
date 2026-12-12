import type { Envelope, Span } from './timing';
import { MOUTH_MORPHS, visemeMorph, vowelMorph, type SyllableShape } from './visemes';

/**
 * A line's mouth movements over time: each syllable's onset consonant, vowel
 * and closing consonant, eased in and out so neighbours blend
 * (coarticulation). Lips always close fully for b, p and m.
 */

export type Weights = Record<string, number>;

export interface MouthTrack {
  /** Seconds, to the end of the last syllable's release. */
  duration: number;
  weightsAt: (t: number) => Weights;
}

/** Seconds a shape takes to form, and to let go. */
export const ATTACK = 0.06;
export const RELEASE = 0.08;
/** The share of a syllable its onset consonant holds. */
const ONSET_SHARE = 0.3;
/** The share of a syllable its closing consonant holds. */
const CODA_SHARE = 0.2;

const smoothstep = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** 0 before `from`, rising to 1 at `peakFrom`, 1 until `peakTo`, back to 0 at `to`. */
export function bump(
  t: number,
  from: number,
  peakFrom: number,
  peakTo: number,
  to: number,
): number {
  if (t <= from || t >= to) {
    return 0;
  }
  if (t < peakFrom) {
    return smoothstep((t - from) / Math.max(1e-6, peakFrom - from));
  }
  if (t <= peakTo) {
    return 1;
  }
  return 1 - smoothstep((t - peakTo) / Math.max(1e-6, to - peakTo));
}

interface Segment {
  morph: string;
  from: number;
  peakFrom: number;
  peakTo: number;
  to: number;
  /** For the vowel: how open and how rounded. */
  open: number;
  round: number;
  vowel: boolean;
}

function segments(shapes: readonly SyllableShape[], spans: readonly Span[]): Segment[] {
  const out: Segment[] = [];
  shapes.forEach((shape, i) => {
    const span = spans[i];
    if (!span) {
      return;
    }
    const start = span.start;
    const end = Math.max(span.end, start + 0.05);
    const length = end - start;
    const onsetEnd = shape.onset ? start + ONSET_SHARE * length : start;
    const codaStart = shape.coda ? end - CODA_SHARE * length : end;
    if (shape.onset) {
      out.push({
        morph: visemeMorph(shape.onset),
        from: start - ATTACK,
        peakFrom: start,
        peakTo: onsetEnd,
        to: onsetEnd + RELEASE / 2,
        open: 0,
        round: shape.onset === 'WQ' ? 0.5 : 0,
        vowel: false,
      });
    }
    out.push({
      morph: vowelMorph(shape.nucleus),
      from: onsetEnd - ATTACK,
      peakFrom: onsetEnd,
      peakTo: Math.max(onsetEnd, codaStart - 0.02),
      to: codaStart + RELEASE,
      open: shape.open,
      round: shape.round,
      vowel: true,
    });
    if (shape.coda) {
      out.push({
        morph: visemeMorph(shape.coda),
        from: codaStart - ATTACK,
        peakFrom: codaStart,
        peakTo: end,
        to: end + RELEASE / 2,
        open: 0,
        round: 0,
        vowel: false,
      });
    }
  });
  return out;
}

/** Loudness at a time, 0–1, from an envelope; 1 without one. */
function loudnessAt(loudness: Envelope | undefined, t: number): number {
  if (!loudness) {
    return 1;
  }
  const value = loudness.values[Math.floor(t / loudness.step)];
  return value ?? 0;
}

export function buildTrack(
  shapes: readonly SyllableShape[],
  spans: readonly Span[],
  loudness?: Envelope,
): MouthTrack {
  const parts = segments(shapes, spans);
  const duration = parts.reduce((latest, part) => Math.max(latest, part.to), 0);
  const weightsAt = (t: number): Weights => {
    const weights: Weights = {};
    for (const morph of MOUTH_MORPHS) {
      weights[morph] = 0;
    }
    let jaw = 0;
    let pucker = 0;
    for (const part of parts) {
      const amount = bump(t, part.from, part.peakFrom, part.peakTo, part.to);
      if (amount <= 0) {
        continue;
      }
      weights[part.morph] = Math.max(weights[part.morph] ?? 0, amount);
      if (part.vowel) {
        // The jaw follows the voice: a quiet stretch inside a vowel closes it a little.
        jaw = Math.max(jaw, amount * part.open * (0.5 + 0.5 * loudnessAt(loudness, t)));
      }
      pucker = Math.max(pucker, amount * part.round);
    }
    weights['jawOpen'] = jaw;
    weights['mouthPucker'] = pucker;
    // Bilabial closure wins: whatever else is going on, the lips meet.
    const closed = weights[visemeMorph('MBP')] ?? 0;
    const teeth = weights[visemeMorph('FV')] ?? 0;
    for (const morph of MOUTH_MORPHS) {
      if (morph === visemeMorph('MBP')) {
        continue;
      }
      let value = (weights[morph] ?? 0) * (1 - closed);
      if (morph === 'jawOpen') {
        value *= 1 - 0.6 * teeth;
      }
      weights[morph] = Math.min(1, Math.max(0, value));
    }
    weights[visemeMorph('MBP')] = Math.min(1, Math.max(0, closed));
    return weights;
  };
  return { duration, weightsAt };
}

/** A track with nothing in it: the mouth at rest. */
export const SILENT_TRACK: MouthTrack = {
  duration: 0,
  weightsAt: () => Object.fromEntries(MOUTH_MORPHS.map((morph) => [morph, 0])),
};
