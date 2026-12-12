/**
 * The loudness of a recording in `count` slices, 0–1 relative to its loudest
 * slice, for drawing a waveform.
 */
export function waveformBars(samples: Float32Array, count: number): number[] {
  if (samples.length === 0 || count <= 0) {
    return [];
  }
  const peaks: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = Math.floor((i * samples.length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * samples.length) / count));
    let peak = 0;
    for (let j = start; j < end && j < samples.length; j += 1) {
      peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    }
    peaks.push(peak);
  }
  const loudest = Math.max(...peaks);
  return loudest === 0 ? peaks.map(() => 0) : peaks.map((peak) => peak / loudest);
}
