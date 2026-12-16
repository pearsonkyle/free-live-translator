/**
 * Points and curves for the writing scorer. Everything is in "pad space":
 * the writing square is 0–1 on both axes, y pointing down.
 */

export interface Point {
  pressure?: number;
  x: number;
  y: number;
}

export type Curve = readonly Point[];

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function curveLength(curve: Curve): number {
  let total = 0;
  for (let i = 1; i < curve.length; i += 1) {
    total += distance(curve[i - 1] as Point, curve[i] as Point);
  }
  return total;
}

export function centroid(points: Curve): Point {
  if (points.length === 0) {
    return { x: 0, y: 0 };
  }
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  return { x: x / points.length, y: y / points.length };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boundingBox(points: Curve): Box {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const point of points) {
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }
  return points.length === 0
    ? { left: 0, top: 0, right: 0, bottom: 0 }
    : { left, top, right, bottom };
}

/**
 * `count` points spaced evenly along the curve by arc length, first and last
 * kept. A curve with no length (a tap) becomes `count` copies of its point.
 */
export function resample(curve: Curve, count: number): Point[] {
  const first = curve[0];
  if (!first) {
    return [];
  }
  const total = curveLength(curve);
  if (total === 0 || curve.length === 1 || count < 2) {
    return Array.from({ length: Math.max(count, 1) }, () => ({ ...first }));
  }
  const step = total / (count - 1);
  const out: Point[] = [{ ...first }];
  let segment = 1;
  let walked = 0;
  for (let i = 1; i < count - 1; i += 1) {
    const target = i * step;
    while (segment < curve.length) {
      const a = curve[segment - 1] as Point;
      const b = curve[segment] as Point;
      const length = distance(a, b);
      if (walked + length >= target && length > 0) {
        const t = (target - walked) / length;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        break;
      }
      walked += length;
      segment += 1;
    }
  }
  const last = curve[curve.length - 1] as Point;
  out.push({ ...last });
  return out;
}

/** Start to end, as a unit vector; zero for a tap. */
export function heading(curve: Curve): Point {
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (!first || !last) {
    return { x: 0, y: 0 };
  }
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const length = Math.hypot(dx, dy);
  return length === 0 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y;
}

/** Hanzi Writer medians (1024 units, y up, baseline at 900) to pad space. */
export function fromHanziWriter(median: readonly (readonly number[])[]): Point[] {
  return median.map(([x = 0, y = 0]) => ({ x: x / 1024, y: (900 - y) / 1024 }));
}
