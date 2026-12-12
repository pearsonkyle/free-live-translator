import { MAX_HZ, MIN_HZ, yin } from './yin';

/**
 * A pitch track: YIN on 40 ms frames every 10 ms, with a gate on loudness,
 * then a median filter and octave-jump repair over the voiced frames.
 */

export const SAMPLE_RATE = 16000;
/** Seconds between frames. */
export const HOP_SECONDS = 0.01;
const WINDOW_SECONDS = 0.04;
/** Quieter frames than this (RMS, full scale 1) are silence. */
const SILENCE = 0.004;
/** A frame this much quieter than the loudest one is not part of a syllable. */
const RELATIVE_SILENCE = 0.08;
const MEDIAN = 5;

export interface PitchFrame {
  /** Seconds from the start. */
  time: number;
  /** Hz, or null for silence and unvoiced sounds. */
  hz: number | null;
  /** Loudness (root mean square). */
  rms: number;
}

function rmsOf(samples: Float32Array, start: number, length: number): number {
  let sum = 0;
  for (let i = start; i < start + length; i += 1) {
    const value = samples[i] ?? 0;
    sum += value * value;
  }
  return Math.sqrt(sum / Math.max(1, length));
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Raw frames: pitch where YIN finds one and the frame is loud enough. */
export function rawTrack(samples: Float32Array, sampleRate = SAMPLE_RATE): PitchFrame[] {
  const hop = Math.round(HOP_SECONDS * sampleRate);
  const window = Math.round(WINDOW_SECONDS * sampleRate);
  const frames: PitchFrame[] = [];
  for (let start = 0; start + window <= samples.length; start += hop) {
    const rms = rmsOf(samples, start, window);
    const estimate =
      rms >= SILENCE
        ? yin(samples.subarray(start, start + window), sampleRate, {
            minHz: MIN_HZ,
            maxHz: MAX_HZ,
          })
        : null;
    frames.push({ time: (start + window / 2) / sampleRate, hz: estimate?.hz ?? null, rms });
  }
  return frames;
}

/**
 * Cleans a raw track: frames much quieter than the loudest are dropped,
 * single frames that jump an octave are moved back, and a median filter
 * smooths what is left.
 */
export function smoothTrack(frames: readonly PitchFrame[]): PitchFrame[] {
  const loudest = frames.reduce((max, frame) => Math.max(max, frame.rms), 0);
  const gated = frames.map((frame) =>
    frame.hz !== null && frame.rms < loudest * RELATIVE_SILENCE ? { ...frame, hz: null } : frame,
  );
  const out = gated.map((frame) => ({ ...frame }));
  const half = Math.floor(MEDIAN / 2);
  for (let i = 0; i < gated.length; i += 1) {
    const hz = gated[i]?.hz ?? null;
    if (hz === null) {
      continue;
    }
    const around: number[] = [];
    for (let j = Math.max(0, i - half); j <= Math.min(gated.length - 1, i + half); j += 1) {
      const other = gated[j]?.hz ?? null;
      if (other !== null) {
        around.push(other);
      }
    }
    const typical = median(around);
    let fixed = hz;
    // An octave error: halve or double towards the neighbours.
    if (fixed > typical * 1.6) {
      fixed /= 2;
    } else if (fixed < typical / 1.6) {
      fixed *= 2;
    }
    const target = out[i];
    if (target) {
      target.hz = fixed;
    }
  }
  return out.map((frame, i) => {
    if (frame.hz === null) {
      return frame;
    }
    const around: number[] = [];
    for (let j = Math.max(0, i - half); j <= Math.min(out.length - 1, i + half); j += 1) {
      const other = out[j]?.hz ?? null;
      if (other !== null) {
        around.push(other);
      }
    }
    return { ...frame, hz: median(around) };
  });
}

export function pitchTrack(samples: Float32Array, sampleRate = SAMPLE_RATE): PitchFrame[] {
  return smoothTrack(rawTrack(samples, sampleRate));
}
