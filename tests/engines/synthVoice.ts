import { generator } from '../../src/engines/lesson/random';
import { resampleValues } from '../../src/engines/pitch/dtw';
import type { VoiceRange } from '../../src/engines/pitch/tones';
import { SAMPLE_RATE } from '../../src/engines/pitch/track';

/** Made-up voices for testing pitch tracking and the speaking pages. */

/**
 * A voice-like sound: a buzz with six harmonics whose pitch follows `hz(t)`
 * (t from 0 to 1 over the syllable), with soft edges and a little noise.
 */
export function syllable(
  hz: (t: number) => number,
  seconds = 0.32,
  seed = 1,
  loudness = 0.3,
): Float32Array {
  const count = Math.round(seconds * SAMPLE_RATE);
  const out = new Float32Array(count);
  const noise = generator(seed);
  let phase = 0;
  const edge = Math.round(0.02 * SAMPLE_RATE);
  for (let i = 0; i < count; i += 1) {
    phase += (2 * Math.PI * hz(i / count)) / SAMPLE_RATE;
    let value = 0;
    for (let k = 1; k <= 6; k += 1) {
      value += Math.sin(k * phase) / k;
    }
    const envelope = Math.min(1, i / edge, (count - i) / edge);
    out[i] = loudness * envelope * (0.6 * value) + 0.004 * (noise() - 0.5);
  }
  return out;
}

export const silence = (seconds: number): Float32Array =>
  new Float32Array(Math.round(seconds * SAMPLE_RATE));

export function join(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Hz for a point on the 1–5 scale of a range. */
export const fromScale = (value: number, range: VoiceRange): number =>
  range.low * (range.high / range.low) ** ((value - 1) / 4);

/** A syllable sung along a tone's shape in a range. */
export function toneSyllable(shape: readonly number[], range: VoiceRange, seed = 1): Float32Array {
  const points = resampleValues(shape, 50);
  return syllable(
    (t) =>
      fromScale(points[Math.min(points.length - 1, Math.floor(t * points.length))] ?? 3, range),
    0.32,
    seed,
  );
}

export const MALE: VoiceRange = { low: 95, high: 190 };
export const FEMALE: VoiceRange = { low: 170, high: 340 };
