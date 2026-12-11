import type { Curve, Point } from './geometry';

/**
 * Small bitmaps of strokes, to compare a whole character's ink with the
 * model's: intersection over union, and the chamfer distance (how far, on
 * average, ink lies from the nearest ink of the other).
 */

export const GRID = 64;

/** Strokes in pad space drawn as lines `width` wide (pad units) on a size×size grid. */
export function rasterise(strokes: readonly Curve[], width: number, size = GRID): Uint8Array {
  const out = new Uint8Array(size * size);
  const radius = (width * size) / 2;
  const r2 = radius * radius;
  for (const stroke of strokes) {
    const points = stroke.map((p) => ({ x: p.x * size, y: p.y * size }));
    const segments: [Point, Point][] =
      points.length === 1 && points[0]
        ? [[points[0], points[0]]]
        : points.slice(1).map((p, i) => [points[i] as Point, p]);
    for (const [a, b] of segments) {
      const left = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius));
      const right = Math.min(size - 1, Math.ceil(Math.max(a.x, b.x) + radius));
      const top = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius));
      const bottom = Math.min(size - 1, Math.ceil(Math.max(a.y, b.y) + radius));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length2 = dx * dx + dy * dy;
      for (let y = top; y <= bottom; y += 1) {
        for (let x = left; x <= right; x += 1) {
          const cx = x + 0.5;
          const cy = y + 0.5;
          const t =
            length2 === 0
              ? 0
              : Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / length2));
          const px = a.x + dx * t - cx;
          const py = a.y + dy * t - cy;
          if (px * px + py * py <= r2) {
            out[y * size + x] = 1;
          }
        }
      }
    }
  }
  return out;
}

export function iou(a: Uint8Array, b: Uint8Array): number {
  let both = 0;
  let either = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    both += x & y;
    either += x | y;
  }
  return either === 0 ? 1 : both / either;
}

/** Distance in cells from every cell to the nearest set cell (two-pass 3-4 chamfer, /3). */
export function distanceMap(grid: Uint8Array, size = GRID): Float32Array {
  const far = 1e6;
  const d = new Float32Array(size * size);
  for (let i = 0; i < d.length; i += 1) {
    d[i] = grid[i] ? 0 : far;
  }
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= size || y >= size ? far : (d[y * size + x] ?? far);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      d[i] = Math.min(
        d[i] ?? far,
        at(x - 1, y) + 3,
        at(x, y - 1) + 3,
        at(x - 1, y - 1) + 4,
        at(x + 1, y - 1) + 4,
      );
    }
  }
  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = size - 1; x >= 0; x -= 1) {
      const i = y * size + x;
      d[i] = Math.min(
        d[i] ?? far,
        at(x + 1, y) + 3,
        at(x, y + 1) + 3,
        at(x + 1, y + 1) + 4,
        at(x - 1, y + 1) + 4,
      );
    }
  }
  for (let i = 0; i < d.length; i += 1) {
    d[i] = (d[i] ?? far) / 3;
  }
  return d;
}

/** Mean distance (cells) from each set cell of one grid to the other, both ways, averaged. */
export function chamfer(a: Uint8Array, b: Uint8Array, size = GRID): number {
  const da = distanceMap(a, size);
  const db = distanceMap(b, size);
  const oneWay = (grid: Uint8Array, other: Float32Array): number => {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < grid.length; i += 1) {
      if (grid[i]) {
        sum += other[i] ?? 0;
        count += 1;
      }
    }
    return count === 0 ? size : sum / count;
  };
  return (oneWay(a, db) + oneWay(b, da)) / 2;
}
