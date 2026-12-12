import { centroid, distance, type Curve, type Point } from './geometry';

/**
 * Comparing one drawn stroke with one reference stroke: Procrustes alignment
 * (move, scale and a little rotation) followed by the discrete Fréchet
 * distance, which follows both curves in order and so tells a hook from a
 * line drawn the other way.
 */

/** Rotation allowed when aligning, so that a stroke drawn at the wrong angle still counts against. */
export const MAX_ROTATION = (20 * Math.PI) / 180;

export interface Aligned {
  /** The drawn curve moved, scaled and turned onto the reference. */
  curve: Point[];
  rotation: number;
  scale: number;
}

function spread(points: Curve, centre: Point): number {
  let sum = 0;
  for (const point of points) {
    sum += (point.x - centre.x) ** 2 + (point.y - centre.y) ** 2;
  }
  return Math.sqrt(sum / Math.max(points.length, 1));
}

/**
 * Aligns `drawn` onto `reference` (same number of points, matched in order).
 * Both are centred and scaled to unit spread; the best rotation is clamped
 * to ±maxRotation. The result is in the reference's frame and size.
 */
export function procrustes(drawn: Curve, reference: Curve, maxRotation = MAX_ROTATION): Aligned {
  const dc = centroid(drawn);
  const rc = centroid(reference);
  const ds = spread(drawn, dc);
  const rs = spread(reference, rc);
  if (ds === 0 || rs === 0) {
    // A tap, or a dot: nothing to turn or scale, only to move.
    return {
      curve: drawn.map((p) => ({ x: p.x - dc.x + rc.x, y: p.y - dc.y + rc.y })),
      rotation: 0,
      scale: 1,
    };
  }
  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < Math.min(drawn.length, reference.length); i += 1) {
    const a = drawn[i] as Point;
    const b = reference[i] as Point;
    const ax = (a.x - dc.x) / ds;
    const ay = (a.y - dc.y) / ds;
    const bx = (b.x - rc.x) / rs;
    const by = (b.y - rc.y) / rs;
    numerator += ax * by - ay * bx;
    denominator += ax * bx + ay * by;
  }
  const best = Math.atan2(numerator, denominator);
  const rotation = Math.max(-maxRotation, Math.min(maxRotation, best));
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const curve = drawn.map((p) => {
    const x = (p.x - dc.x) / ds;
    const y = (p.y - dc.y) / ds;
    return { x: (x * cos - y * sin) * rs + rc.x, y: (x * sin + y * cos) * rs + rc.y };
  });
  return { curve, rotation, scale: rs / ds };
}

/** The discrete Fréchet distance: the shortest leash for walking both curves forward. */
export function frechet(a: Curve, b: Curve): number {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) {
    return Infinity;
  }
  const table = new Float64Array(n * m);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const d = distance(a[i] as Point, b[j] as Point);
      let previous: number;
      if (i === 0 && j === 0) {
        previous = 0;
      } else if (i === 0) {
        previous = table[j - 1] ?? 0;
      } else if (j === 0) {
        previous = table[(i - 1) * m] ?? 0;
      } else {
        previous = Math.min(
          table[(i - 1) * m + j] ?? 0,
          table[(i - 1) * m + j - 1] ?? 0,
          table[i * m + j - 1] ?? 0,
        );
      }
      table[i * m + j] = Math.max(previous, d);
    }
  }
  return table[n * m - 1] ?? Infinity;
}

/**
 * Minimum-cost assignment of rows to columns (the Hungarian method, O(n³)).
 * Rectangular costs are padded with `padCost`; the result gives, for each
 * row, its column or -1 when it was matched to padding.
 */
export function assign(costs: readonly (readonly number[])[], padCost = 1e6): number[] {
  const rows = costs.length;
  const cols = rows === 0 ? 0 : Math.max(...costs.map((row) => row.length));
  const n = Math.max(rows, cols);
  if (n === 0) {
    return [];
  }
  const cost = (i: number, j: number): number =>
    i < rows && j < cols ? (costs[i]?.[j] ?? padCost) : padCost;
  // Potentials and matching, 1-based as in the classic formulation.
  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const match = new Int32Array(n + 1);
  const way = new Int32Array(n + 1);
  for (let i = 1; i <= n; i += 1) {
    match[0] = i;
    let j0 = 0;
    const minv = new Float64Array(n + 1).fill(Infinity);
    const used = new Uint8Array(n + 1);
    do {
      used[j0] = 1;
      const i0 = match[j0] ?? 0;
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= n; j += 1) {
        if (!used[j]) {
          const current = cost(i0 - 1, j - 1) - (u[i0] ?? 0) - (v[j] ?? 0);
          if (current < (minv[j] ?? Infinity)) {
            minv[j] = current;
            way[j] = j0;
          }
          if ((minv[j] ?? Infinity) < delta) {
            delta = minv[j] ?? Infinity;
            j1 = j;
          }
        }
      }
      for (let j = 0; j <= n; j += 1) {
        if (used[j]) {
          u[match[j] ?? 0] = (u[match[j] ?? 0] ?? 0) + delta;
          v[j] = (v[j] ?? 0) - delta;
        } else {
          minv[j] = (minv[j] ?? Infinity) - delta;
        }
      }
      j0 = j1;
    } while (match[j0] !== 0);
    do {
      const j1 = way[j0] ?? 0;
      match[j0] = match[j1] ?? 0;
      j0 = j1;
    } while (j0 !== 0);
  }
  const result = Array.from({ length: rows }, () => -1);
  for (let j = 1; j <= n; j += 1) {
    const i = (match[j] ?? 0) - 1;
    if (i >= 0 && i < rows && j - 1 < cols && (costs[i]?.[j - 1] ?? padCost) < padCost) {
      result[i] = j - 1;
    }
  }
  return result;
}
