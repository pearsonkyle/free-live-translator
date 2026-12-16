import { SAMPLE_RATE } from './track';

/** 32 ms Hann windows. Bins span DC to just below 4 kHz at 31.25 Hz intervals. */
const N = 512;
export const BIN_HZ = SAMPLE_RATE / N;
export const BINS = N / 4;
const windowWeights = Float64Array.from(
  { length: N },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)),
);

/** Radix-2 FFT, in place. The imaginary part starts at zero. */
function transform(real: Float64Array, imag: Float64Array): void {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const a = real[i] ?? 0;
      real[i] = real[j] ?? 0;
      real[j] = a;
    }
  }
  for (let size = 2; size <= N; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const phase = (-2 * Math.PI * k) / size;
      const c = Math.cos(phase),
        s = Math.sin(phase);
      for (let i = k; i < N; i += size) {
        const j = i + half;
        const r = real[i] ?? 0,
          q = imag[i] ?? 0;
        const a = c * (real[j] ?? 0) - s * (imag[j] ?? 0);
        const b = s * (real[j] ?? 0) + c * (imag[j] ?? 0);
        real[i] = r + a;
        real[j] = r - a;
        imag[i] = q + b;
        imag[j] = q - b;
      }
    }
  }
}

/** Bound work even for long recordings. Intensities cover 60 dB below the clip peak. */
export function spectrogram(samples: Float32Array): Uint8Array[] {
  const width = Math.min(256, Math.ceil(samples.length / 128));
  const real = new Float64Array(N),
    imag = new Float64Array(N);
  let peak = 1e-5;
  const columns = Array.from({ length: width }, (_, x) => {
    const start = Math.round((x * Math.max(0, samples.length - N)) / Math.max(1, width - 1));
    for (let i = 0; i < N; i++) real[i] = (samples[start + i] ?? 0) * (windowWeights[i] ?? 0);
    imag.fill(0);
    transform(real, imag);
    return Float32Array.from({ length: BINS }, (_, i) => {
      const magnitude = Math.hypot(real[i] ?? 0, imag[i] ?? 0);
      peak = Math.max(peak, magnitude);
      return magnitude;
    });
  });
  return columns.map((column) =>
    Uint8Array.from(column, (m) =>
      Math.round(255 * Math.min(1, Math.max(0, 1 + Math.log10(m / peak) / 3))),
    ),
  );
}
