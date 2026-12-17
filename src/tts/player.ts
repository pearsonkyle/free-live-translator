/** Plays generated speech. One clip at a time: a new one stops the last. */
export interface Player {
  /** Resolves when the clip ends or is stopped. */
  play: (samples: Float32Array, sampleRate: number) => Promise<void>;
  stop: () => void;
  /**
   * Call from a tap: iOS only lets audio start from a user gesture, and a
   * context resumed in one stays usable for speech that arrives later.
   */
  unlock: () => void;
}

/** The parts of AudioContext the player uses (injectable for tests). */
export interface AudioContextLike {
  readonly state: string;
  readonly destination: AudioNode;
  resume: () => Promise<void>;
  createBuffer: (channels: number, length: number, sampleRate: number) => AudioBuffer;
  createBufferSource: () => AudioBufferSourceNode;
}

/** Quiet voices are raised to this peak; loud ones are left alone. */
const TARGET_PEAK = 0.9;
const MAX_GAIN = 4;

/** A copy of the clip scaled so its loudest sample is near TARGET_PEAK, never louder. */
export function normalise(samples: Float32Array): Float32Array<ArrayBuffer> {
  let peak = 0;
  let energy = 0;
  for (const value of samples) {
    energy += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  // Avoid a jump in loudness when two speakers have very different crest factors.
  const peakGain = peak === 0 ? 1 : Math.max(1, Math.min(MAX_GAIN, TARGET_PEAK / peak));
  const gain =
    samples.length >= 800 && energy > 0
      ? Math.min(peakGain, 0.135 / Math.sqrt(energy / samples.length), TARGET_PEAK / peak)
      : peakGain;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = (samples[i] ?? 0) * gain;
  }
  return out;
}

export function createPlayer(
  createContext: () => AudioContextLike = () => new AudioContext(),
): Player {
  let context: AudioContextLike | null = null;
  let current: { source: AudioBufferSourceNode; done: () => void } | null = null;

  const getContext = (): AudioContextLike => {
    context ??= createContext();
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    return context;
  };

  const stop = (): void => {
    const playing = current;
    current = null;
    if (playing) {
      try {
        playing.source.stop();
      } catch {
        // Already stopped.
      }
      playing.done();
    }
  };

  return {
    play: (samples, sampleRate) => {
      stop();
      const ctx = getContext();
      const buffer = ctx.createBuffer(1, Math.max(1, samples.length), sampleRate);
      buffer.copyToChannel(normalise(samples), 0);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      return new Promise<void>((resolve) => {
        let finished = false;
        const done = (): void => {
          if (!finished) {
            finished = true;
            resolve();
          }
        };
        current = { source, done };
        source.onended = (): void => {
          if (current?.source === source) {
            current = null;
          }
          done();
        };
        source.start();
      });
    },
    stop,
    unlock: () => {
      // Some devices refuse a context (or have reached their audio limit).
      // Unlock is best effort. Keep text chat usable and retry on playback.
      try {
        getContext();
      } catch {
        return;
      }
    },
  };
}
