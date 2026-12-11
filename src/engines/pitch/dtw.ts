/**
 * Dynamic time warping between two curves of values: the smallest total
 * distance over alignments that may stretch either curve in time, within a
 * band, divided by the path length so curves of any length compare.
 */
export function dtw(a: readonly number[], b: readonly number[], band = 0.25): number {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) {
    return Infinity;
  }
  const width = Math.max(Math.abs(n - m), Math.ceil(band * Math.max(n, m)));
  const cost = new Float64Array((n + 1) * (m + 1)).fill(Infinity);
  const steps = new Float64Array((n + 1) * (m + 1));
  const at = (i: number, j: number): number => i * (m + 1) + j;
  cost[at(0, 0)] = 0;
  for (let i = 1; i <= n; i += 1) {
    const centre = Math.round((i * m) / n);
    for (let j = Math.max(1, centre - width); j <= Math.min(m, centre + width); j += 1) {
      const d = Math.abs((a[i - 1] ?? 0) - (b[j - 1] ?? 0));
      const options: [number, number][] = [
        [cost[at(i - 1, j - 1)] ?? Infinity, steps[at(i - 1, j - 1)] ?? 0],
        [cost[at(i - 1, j)] ?? Infinity, steps[at(i - 1, j)] ?? 0],
        [cost[at(i, j - 1)] ?? Infinity, steps[at(i, j - 1)] ?? 0],
      ];
      let best = options[0];
      for (const option of options) {
        if (best === undefined || option[0] < best[0]) {
          best = option;
        }
      }
      cost[at(i, j)] = (best?.[0] ?? Infinity) + d;
      steps[at(i, j)] = (best?.[1] ?? 0) + 1;
    }
  }
  const total = cost[at(n, m)] ?? Infinity;
  const length = steps[at(n, m)] ?? 1;
  return total / Math.max(1, length);
}

/** `count` evenly spaced values along a curve, by linear interpolation. */
export function resampleValues(values: readonly number[], count: number): number[] {
  if (values.length === 0) {
    return [];
  }
  if (values.length === 1) {
    return Array.from({ length: count }, () => values[0] ?? 0);
  }
  return Array.from({ length: count }, (_, k) => {
    const position = (k * (values.length - 1)) / Math.max(1, count - 1);
    const i = Math.floor(position);
    const t = position - i;
    const a = values[i] ?? 0;
    const b = values[Math.min(values.length - 1, i + 1)] ?? a;
    return a + (b - a) * t;
  });
}
