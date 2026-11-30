/** Sample rate every downstream model expects. */
export const TARGET_SAMPLE_RATE = 16000;

const HALF_TAPS = 24;

/** Hamming-windowed sinc low-pass, unity gain at DC. */
function designLowPass(cutoffHz: number, sampleRate: number): Float32Array {
  const taps = new Float32Array(2 * HALF_TAPS + 1);
  const fc = cutoffHz / sampleRate;
  let sum = 0;
  for (let i = 0; i < taps.length; i++) {
    const n = i - HALF_TAPS;
    const sinc = n === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * n) / (Math.PI * n);
    const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps.length - 1));
    taps[i] = sinc * window;
    sum += sinc * window;
  }
  for (let i = 0; i < taps.length; i++) {
    taps[i] = (taps[i] ?? 0) / sum;
  }
  return taps;
}

/**
 * Streaming mono resampler to 16 kHz: FIR low-pass (anti-alias) followed by
 * linear interpolation. State carries across calls, so output is identical
 * however the input is split into blocks.
 */
export class StreamingResampler {
  private readonly step: number;
  private readonly taps: Float32Array | null;
  /** Raw input history needed by the FIR filter. */
  private history: Float32Array;
  /** Last filtered sample of the previous block, for interpolation. */
  private prevFiltered = 0;
  /** Position of the next output sample, in filtered-sample units relative to the next block. */
  private position = 0;

  constructor(inputSampleRate: number) {
    if (!Number.isFinite(inputSampleRate) || inputSampleRate < TARGET_SAMPLE_RATE) {
      throw new Error(`Unsupported input sample rate: ${String(inputSampleRate)}`);
    }
    this.step = inputSampleRate / TARGET_SAMPLE_RATE;
    this.taps =
      inputSampleRate === TARGET_SAMPLE_RATE
        ? null
        : designLowPass(TARGET_SAMPLE_RATE * 0.45, inputSampleRate);
    this.history = new Float32Array(this.taps ? this.taps.length - 1 : 0);
  }

  process(input: Float32Array): Float32Array {
    if (!this.taps) {
      return input.slice();
    }
    const filtered = this.filter(input, this.taps);
    const out = new Float32Array(Math.ceil((filtered.length - this.position) / this.step) + 1);
    let count = 0;
    let pos = this.position;
    while (pos < filtered.length) {
      const index = Math.floor(pos);
      const frac = pos - index;
      const a = index === 0 ? this.prevFiltered : (filtered[index - 1] ?? 0);
      const b = filtered[index] ?? 0;
      out[count++] = a + (b - a) * frac;
      pos += this.step;
    }
    this.position = pos - filtered.length;
    if (filtered.length > 0) {
      this.prevFiltered = filtered[filtered.length - 1] ?? 0;
    }
    return out.subarray(0, count);
  }

  private filter(input: Float32Array, taps: Float32Array): Float32Array {
    const joined = new Float32Array(this.history.length + input.length);
    joined.set(this.history);
    joined.set(input, this.history.length);
    const out = new Float32Array(input.length);
    for (let i = 0; i < input.length; i++) {
      let acc = 0;
      for (let t = 0; t < taps.length; t++) {
        acc += (joined[i + t] ?? 0) * (taps[t] ?? 0);
      }
      out[i] = acc;
    }
    this.history = joined.slice(joined.length - this.history.length);
    return out;
  }
}

/** Groups a sample stream into fixed-size frames (e.g. 100 ms = 1600 samples). */
export class FrameChunker {
  private buffer: Float32Array;
  private filled = 0;

  constructor(private readonly frameSize: number) {
    if (!Number.isInteger(frameSize) || frameSize <= 0) {
      throw new Error(`Invalid frame size: ${String(frameSize)}`);
    }
    this.buffer = new Float32Array(frameSize);
  }

  get pending(): number {
    return this.filled;
  }

  push(samples: Float32Array): Float32Array[] {
    const frames: Float32Array[] = [];
    let offset = 0;
    while (offset < samples.length) {
      const take = Math.min(this.frameSize - this.filled, samples.length - offset);
      this.buffer.set(samples.subarray(offset, offset + take), this.filled);
      this.filled += take;
      offset += take;
      if (this.filled === this.frameSize) {
        frames.push(this.buffer);
        this.buffer = new Float32Array(this.frameSize);
        this.filled = 0;
      }
    }
    return frames;
  }

  flush(): Float32Array {
    const rest = this.buffer.slice(0, this.filled);
    this.filled = 0;
    return rest;
  }
}
