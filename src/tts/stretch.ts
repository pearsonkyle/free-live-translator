/**
 * Changes how fast speech plays without changing its pitch (WSOLA: windowed
 * overlap-add, each frame nudged to line up with the one before it).
 *
 * The voices' own speed setting barely moves them: Huayan at half speed is
 * only about 1.3 times longer. So voices speak at their natural pace and the
 * clip is stretched here, which makes 0.75× really three quarters as fast.
 */

/** Frame and search sizes, in seconds. Frames overlap by half. */
const FRAME_SECONDS = 0.03;
const SEARCH_SECONDS = 0.008;
/** The first search looks at every COARSE-th start and sample, then refines. */
const COARSE = 4;

/** How alike two stretches of the clip are (larger is more alike). */
function likeness(input: Float32Array, a: number, b: number, length: number, step: number): number {
  let sum = 0;
  for (let n = 0; n < length; n += step) {
    sum += (input[a + n] ?? 0) * (input[b + n] ?? 0);
  }
  return sum;
}

/** The start between from and to (inclusive) that best continues `follow`. */
function bestStart(
  input: Float32Array,
  follow: number,
  from: number,
  to: number,
  length: number,
): number {
  let best = from;
  let score = -Infinity;
  for (let candidate = from; candidate <= to; candidate += COARSE) {
    const value = likeness(input, candidate, follow, length, 2);
    if (value > score) {
      score = value;
      best = candidate;
    }
  }
  const near = best;
  score = -Infinity;
  for (
    let candidate = Math.max(from, near - COARSE + 1);
    candidate <= Math.min(to, near + COARSE - 1);
    candidate++
  ) {
    const value = likeness(input, candidate, follow, length, 1);
    if (value > score) {
      score = value;
      best = candidate;
    }
  }
  return best;
}

/**
 * Returns the clip played at `speed` (0.5 is half as fast, 2 twice as fast),
 * at the same pitch. Speed 1 returns the samples unchanged.
 */
export function timeStretch(
  samples: Float32Array,
  sampleRate: number,
  speed: number,
): Float32Array {
  if (!(speed > 0) || speed === 1 || samples.length === 0) {
    return samples;
  }
  const frame = Math.max(4, 2 * Math.round((FRAME_SECONDS * sampleRate) / 2));
  const hop = frame / 2;
  const search = Math.max(1, Math.round(SEARCH_SECONDS * sampleRate));
  const outLength = Math.max(1, Math.round(samples.length / speed));

  // Silence after the end, so frames near it read zeros.
  const input = new Float32Array(samples.length + frame + search);
  input.set(samples);

  // A periodic Hann window: at half overlap the windows add up to exactly 1.
  const window = new Float32Array(frame);
  for (let n = 0; n < frame; n++) {
    window[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / frame);
  }

  const out = new Float32Array(outLength + frame);
  let previous = 0;
  for (let k = 0; k * hop < outLength; k++) {
    const target = Math.round(k * hop * speed);
    // After the first frame, pick the start near the target that best
    // matches the audio that naturally follows the last frame, so the waves
    // line up where the frames overlap.
    const start =
      k === 0
        ? 0
        : bestStart(
            input,
            previous + hop,
            Math.max(0, target - search),
            Math.max(0, Math.min(samples.length, target + search)),
            hop,
          );
    const at = k * hop;
    for (let n = 0; n < frame; n++) {
      out[at + n] = (out[at + n] ?? 0) + (window[n] ?? 0) * (input[start + n] ?? 0);
    }
    previous = start;
  }
  // The first half frame has only one window over it: let it through whole.
  for (let n = 0; n < hop && n < outLength; n++) {
    out[n] = input[n] ?? 0;
  }
  return out.slice(0, outLength);
}
