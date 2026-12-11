/**
 * Shape features of a character, for look-alikes and draw-to-search. Four
 * parts, each scaled to a set length and joined into one vector, so the
 * cosine of two vectors says how alike two shapes look:
 *
 * - pixels: the strokes' skeletons as soft lines on a 32×32 grid, centred and
 *   scaled to a fixed spread;
 * - stretched pixels: the same on a 24×24 grid, but stretched to fill the
 *   square, so 日 and 曰, or 田 and 甲, line up despite their proportions;
 * - directions: how much ink runs in each of 8 orientations in each cell of
 *   a 4×4 grid (this tells 人 from 入, where pixels barely differ);
 * - stroke types: a bag of the strokes' shapes (一, 丨, 𠃍 …) by their turns,
 *   so 土, 士 and 工 share their three strokes.
 *
 * The weights were chosen on curated confusable sets (see look-alikes.md).
 * This file imports nothing: the content build (Node) loads it as it is.
 */

export interface ShapePoint {
  x: number;
  y: number;
}

type Strokes = readonly (readonly ShapePoint[])[];

const PIXELS = 32;
const STRETCHED = 24;
const CELLS = 4;
const BINS = 8;
const STROKE_TYPES = 64;

const PARTS = [
  { size: PIXELS * PIXELS, weight: 0.6 },
  { size: STRETCHED * STRETCHED, weight: 1 },
  { size: CELLS * CELLS * BINS, weight: 1 },
  { size: STROKE_TYPES, weight: 0.8 },
] as const;

export const FEATURE_SIZE = PARTS.reduce((sum, part) => sum + part.size, 0);

/** Spread (RMS distance from the centre) of the pixel part. */
const SPREAD = 0.24;
/** Half the width of a line, in cells. */
const RADIUS = 1.6;
const STRETCHED_RADIUS = 1.5;
/** Straight runs closer than this (0–1 units) to a stroke count as one, for stroke types. */
const SIMPLIFY = 0.05;
/** A stroke shorter than this is a dot. */
const DOT = 0.1;

/** Hanzi Writer medians (1024 units, y up, baseline at 900) to the 0–1 square, y down. */
export function medianToPad(median: readonly (readonly number[])[]): ShapePoint[] {
  return median.map(([x = 0, y = 0]) => ({ x: x / 1024, y: (900 - y) / 1024 }));
}

type Segment = readonly [ShapePoint, ShapePoint];

function segmentsOf(strokes: Strokes): Segment[] {
  const out: Segment[] = [];
  for (const stroke of strokes) {
    if (stroke.length === 1 && stroke[0]) {
      out.push([stroke[0], stroke[0]]);
    }
    for (let i = 1; i < stroke.length; i += 1) {
      out.push([stroke[i - 1] as ShapePoint, stroke[i] as ShapePoint]);
    }
  }
  return out;
}

const move = (strokes: Strokes, fn: (p: ShapePoint) => ShapePoint): ShapePoint[][] =>
  strokes.map((stroke) => stroke.map(fn));

/** Centred on the ink (weighted by length) and scaled to a fixed spread. */
export function centreShape(strokes: Strokes): ShapePoint[][] {
  const segments = segmentsOf(strokes);
  let weight = 0;
  let cx = 0;
  let cy = 0;
  for (const [a, b] of segments) {
    const length = Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1e-3);
    weight += length;
    cx += ((a.x + b.x) / 2) * length;
    cy += ((a.y + b.y) / 2) * length;
  }
  if (weight === 0) {
    return move(strokes, (p) => ({ ...p }));
  }
  cx /= weight;
  cy /= weight;
  let squares = 0;
  for (const [a, b] of segments) {
    const length = Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1e-3);
    // The mean squared distance along the segment, exactly.
    const ax = a.x - cx;
    const ay = a.y - cy;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    squares += length * (ax * ax + ay * ay + ax * dx + ay * dy + (dx * dx + dy * dy) / 3);
  }
  const spread = Math.sqrt(squares / weight);
  const scale = spread > 0 ? Math.max(0.5, Math.min(2.5, SPREAD / spread)) : 1;
  return move(strokes, (p) => ({ x: (p.x - cx) * scale + 0.5, y: (p.y - cy) * scale + 0.5 }));
}

/** Stretched to fill the square from 0.1 to 0.9 (a flat side is stretched at most 8×). */
export function stretchShape(strokes: Strokes): ShapePoint[][] {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const stroke of strokes) {
    for (const p of stroke) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
  }
  if (left > right) {
    return [];
  }
  const sx = 0.8 / Math.max(right - left, 0.1);
  const sy = 0.8 / Math.max(bottom - top, 0.1);
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  return move(strokes, (p) => ({ x: (p.x - cx) * sx + 0.5, y: (p.y - cy) * sy + 0.5 }));
}

function drawLines(
  segments: readonly Segment[],
  size: number,
  radius: number,
  out: Float32Array,
  offset: number,
): void {
  for (const [a, b] of segments) {
    const ax = a.x * size;
    const ay = a.y * size;
    const dx = b.x * size - ax;
    const dy = b.y * size - ay;
    const length2 = dx * dx + dy * dy;
    const left = Math.max(0, Math.floor(Math.min(ax, ax + dx) - radius));
    const right = Math.min(size - 1, Math.ceil(Math.max(ax, ax + dx) + radius));
    const top = Math.max(0, Math.floor(Math.min(ay, ay + dy) - radius));
    const bottom = Math.min(size - 1, Math.ceil(Math.max(ay, ay + dy) + radius));
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const px = x + 0.5 - ax;
        const py = y + 0.5 - ay;
        const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / length2));
        const value = 1 - Math.hypot(px - dx * t, py - dy * t) / radius;
        const i = offset + y * size + x;
        if (value > (out[i] ?? 0)) {
          out[i] = value;
        }
      }
    }
  }
}

function addDirections(segments: readonly Segment[], out: Float32Array, offset: number): void {
  for (const [a, b] of segments) {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) {
      continue;
    }
    let angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (angle < 0) {
      angle += Math.PI;
    }
    const binAt = (angle / Math.PI) * BINS;
    const bin0 = Math.floor(binAt) % BINS;
    const bin1 = (bin0 + 1) % BINS;
    const share1 = binAt - Math.floor(binAt);
    const samples = Math.max(1, Math.ceil(length / 0.02));
    for (let s = 0; s < samples; s += 1) {
      const t = (s + 0.5) / samples;
      const u = Math.max(0, Math.min(CELLS - 1, (a.x + (b.x - a.x) * t) * CELLS - 0.5));
      const v = Math.max(0, Math.min(CELLS - 1, (a.y + (b.y - a.y) * t) * CELLS - 0.5));
      const u0 = Math.floor(u);
      const v0 = Math.floor(v);
      const fu = u - u0;
      const fv = v - v0;
      const w = length / samples;
      const corners: readonly (readonly [number, number, number])[] = [
        [u0, v0, (1 - fu) * (1 - fv)],
        [u0 + 1, v0, fu * (1 - fv)],
        [u0, v0 + 1, (1 - fu) * fv],
        [u0 + 1, v0 + 1, fu * fv],
      ];
      for (const [cu, cv, cw] of corners) {
        if (cw === 0 || cu >= CELLS || cv >= CELLS) {
          continue;
        }
        const base = offset + (cv * CELLS + cu) * BINS;
        out[base + bin0] = (out[base + bin0] ?? 0) + w * cw * (1 - share1);
        out[base + bin1] = (out[base + bin1] ?? 0) + w * cw * share1;
      }
    }
  }
}

/** Douglas–Peucker: the corners of a stroke. */
function simplify(points: readonly ShapePoint[], tolerance: number): ShapePoint[] {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 3) {
    return [...points];
  }
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const length = Math.hypot(dx, dy) || 1e-9;
  let far = -1;
  let at = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const p = points[i] as ShapePoint;
    const d = Math.abs((p.x - first.x) * dy - (p.y - first.y) * dx) / length;
    if (d > far) {
      far = d;
      at = i;
    }
  }
  if (far <= tolerance) {
    return [first, last];
  }
  return [
    ...simplify(points.slice(0, at + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(at), tolerance),
  ];
}

/**
 * A stroke's type: the directions of its straight runs, 0 right, 2 down,
 * 3 down-left and so on (so 一 is "0" and 𠃍 is "02"); a dot starts with "s".
 */
export function strokeType(stroke: readonly ShapePoint[]): string {
  const corners = simplify(stroke, SIMPLIFY);
  let total = 0;
  for (let i = 1; i < corners.length; i += 1) {
    const a = corners[i - 1] as ShapePoint;
    const b = corners[i] as ShapePoint;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Runs this short are the brush's entry or a small hook, not the stroke's shape.
  const shortest = Math.max(0.03, 0.08 * total);
  let code = '';
  for (let i = 1; i < corners.length; i += 1) {
    const a = corners[i - 1] as ShapePoint;
    const b = corners[i] as ShapePoint;
    if (Math.hypot(b.x - a.x, b.y - a.y) < shortest) {
      continue;
    }
    const direction = (
      ((Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) % 8) + 8) %
      8
    ).toString();
    if (!code.endsWith(direction)) {
      code += direction;
    }
  }
  return (total < DOT ? 's' : '') + code;
}

/** FNV-1a, for hashing stroke types into a fixed number of slots. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

function scale(values: Float32Array, from: number, to: number, weight: number): void {
  let sum = 0;
  for (let i = from; i < to; i += 1) {
    sum += (values[i] ?? 0) ** 2;
  }
  const norm = Math.sqrt(sum);
  if (norm > 0) {
    for (let i = from; i < to; i += 1) {
      values[i] = ((values[i] ?? 0) / norm) * weight;
    }
  }
}

/** The feature vector (length FEATURE_SIZE, unit length) of strokes in the 0–1 square, y down. */
export function shapeFeatures(strokes: Strokes): Float32Array {
  const out = new Float32Array(FEATURE_SIZE);
  const drawn = strokes.filter((stroke) => stroke.length > 0);
  if (drawn.length === 0) {
    return out;
  }
  const centred = centreShape(drawn);
  const offsets: number[] = [];
  let offset = 0;
  for (const part of PARTS) {
    offsets.push(offset);
    offset += part.size;
  }
  const [pixels = 0, stretched = 0, directions = 0, types = 0] = offsets;
  drawLines(segmentsOf(centred), PIXELS, RADIUS, out, pixels);
  drawLines(segmentsOf(stretchShape(drawn)), STRETCHED, STRETCHED_RADIUS, out, stretched);
  addDirections(segmentsOf(centred), out, directions);
  for (const stroke of centred) {
    const slot = types + (hash(strokeType(stroke)) % STROKE_TYPES);
    out[slot] = (out[slot] ?? 0) + 1;
  }
  PARTS.forEach((part, i) => {
    const from = offsets[i] ?? 0;
    scale(out, from, from + part.size, part.weight);
  });
  scale(out, 0, FEATURE_SIZE, 1);
  return out;
}

/** Cosine of two vectors of the same length. */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dotProduct = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dotProduct += x * y;
    aa += x * x;
    bb += y * y;
  }
  return aa === 0 || bb === 0 ? 0 : dotProduct / Math.sqrt(aa * bb);
}
