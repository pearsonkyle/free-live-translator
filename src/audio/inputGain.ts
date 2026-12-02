import { TARGET_SAMPLE_RATE } from './resampler';

/**
 * Loudest sample level quiet speech is raised to. Silero VAD misses speech
 * once it falls below about -45 dBFS even when it is clearly audible over the
 * room (docs/quiet-voices.md); iOS hands the browser the raw microphone with
 * no gain control, so a talker across a dinner table often arrives that quiet.
 */
export const TARGET_PEAK = 0.3;

/** At most +24 dB, so silence and faint hiss are not raised into the detector's range. */
export const MAX_GAIN = 10 ** (24 / 20);

/** How fast the boost comes back after a loud sound, in dB per second. */
export const RELEASE_DB_PER_SEC = 6;

/**
 * Automatic gain for quiet input, applied in place before speech detection.
 * Loud sounds lower the boost at once (so nothing clips); it then rises
 * slowly. Audio already at a normal level is left untouched: the gain is
 * never below 1. Costs two passes over each window.
 */
export class InputGain {
  /** Peak level the boost is based on: jumps up, decays slowly. */
  private envelope = TARGET_PEAK;
  private current = 1;

  /** The gain applied to the most recent window. */
  get gain(): number {
    return this.current;
  }

  process(samples: Float32Array): void {
    let peak = 0;
    for (const sample of samples) {
      const level = Math.abs(sample);
      if (level > peak) {
        peak = level; // NaN compares false and is skipped
      }
    }
    const seconds = samples.length / TARGET_SAMPLE_RATE;
    const decay = 10 ** ((-RELEASE_DB_PER_SEC * seconds) / 20);
    this.envelope = Math.max(peak, this.envelope * decay, TARGET_PEAK / MAX_GAIN);
    this.current = Math.max(1, TARGET_PEAK / this.envelope);
    if (this.current === 1) {
      return;
    }
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (samples[i] ?? 0) * this.current;
    }
  }

  reset(): void {
    this.envelope = TARGET_PEAK;
    this.current = 1;
  }
}
