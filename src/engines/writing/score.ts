import {
  centroid,
  curveLength,
  distance,
  dot,
  heading,
  resample,
  type Curve,
  type Point,
} from './geometry';
import { assign, frechet, procrustes } from './match';
import { chamfer, iou, rasterise } from './raster';

/**
 * Scores a handwritten character against its reference strokes (pad space,
 * 0–1, y down), stroke by stroke and as a whole:
 *
 * - shape (40): each stroke aligned to its model and compared with the
 *   discrete Fréchet distance;
 * - order (20): drawn strokes matched to model strokes (Hungarian method),
 *   then inversions counted;
 * - direction (15): start-to-end cosine, so a stroke drawn backwards shows;
 * - position and proportion (15): start, end and centre of each stroke, and
 *   the whole character's centre and size;
 * - overlap (10): the ink as a 64×64 bitmap, IoU and chamfer distance.
 *
 * The drawing is first moved and scaled onto the model, so each stroke is
 * judged by where it sits within the character; size and place on the pad
 * count once, in position. Every part is scaled down by missing and extra
 * strokes, and those, a reversed stroke or a stroke out of order keep the
 * review rating below Easy.
 *
 * No machine learning and no download: geometry only.
 */

export const POINTS = 32;
export const WEIGHTS = { shape: 40, order: 20, direction: 15, position: 15, overlap: 10 } as const;

export type Direction =
  'right' | 'down-right' | 'down' | 'down-left' | 'left' | 'up-left' | 'up' | 'up-right';

/** Stroke numbers in tips count from 1, in the model's order. */
export type Tip =
  | { kind: 'missing'; stroke: number }
  | { kind: 'extra'; drawn: number }
  | { kind: 'reversed'; stroke: number; direction: Direction }
  | { kind: 'order'; stroke: number; drawnAs: number }
  | { kind: 'shape'; stroke: number }
  | { kind: 'start'; stroke: number; move: Direction }
  | { kind: 'short'; stroke: number }
  | { kind: 'long'; stroke: number }
  /** The whole character: write it bigger or smaller in the box. */
  | { kind: 'size'; bigger: boolean };

export type Verdict = 'good' | 'fair' | 'poor';

export interface StrokeResult {
  /** Index of the model stroke; null for an extra stroke. */
  reference: number | null;
  /** Index of the drawn stroke; null for a missing one. */
  drawn: number | null;
  shape: number;
  /** Cosine of the start-to-end directions, -1 to 1. */
  direction: number;
  position: number;
  /** Drawn length over model length. */
  length: number;
  reversed: boolean;
  outOfOrder: boolean;
  verdict: Verdict;
}

export interface WritingScore {
  gradeOrder?: boolean;
  /** 0–100. */
  score: number;
  parts: Record<keyof typeof WEIGHTS, number>;
  /** One per model stroke, in order, then the extra strokes. */
  strokes: StrokeResult[];
  tips: Tip[];
  rating: 1 | 2 | 3 | 4;
}

const gauss = (value: number, sigma: number): number => Math.exp(-((value / sigma) ** 2));

/** A stroke shorter than this (pad units) is a dot: its direction is not judged. */
const DOT = 0.04;

export function directionOf(vector: Point): Direction {
  const names: Direction[] = [
    'right',
    'down-right',
    'down',
    'down-left',
    'left',
    'up-left',
    'up',
    'up-right',
  ];
  const angle = Math.atan2(vector.y, vector.x);
  const sector = Math.round(angle / (Math.PI / 4));
  return names[(sector + 8) % 8] ?? 'right';
}

/** Where a set of strokes sits and how big it is (centre and RMS spread, weighted by length). */
export interface Frame {
  centre: Point;
  spread: number;
}

export function frameOf(strokes: readonly Curve[]): Frame {
  let weight = 0;
  let x = 0;
  let y = 0;
  const sampled = strokes.map((stroke) => resample(stroke, POINTS));
  const weights = strokes.map((stroke) => Math.max(curveLength(stroke), 0.01));
  sampled.forEach((points, i) => {
    const w = weights[i] ?? 0;
    const c = centroid(points);
    weight += w;
    x += c.x * w;
    y += c.y * w;
  });
  if (weight === 0) {
    return { centre: { x: 0.5, y: 0.5 }, spread: 0 };
  }
  const centre = { x: x / weight, y: y / weight };
  let sum = 0;
  sampled.forEach((points, i) => {
    const w = weights[i] ?? 0;
    let squares = 0;
    for (const point of points) {
      squares += (point.x - centre.x) ** 2 + (point.y - centre.y) ** 2;
    }
    sum += (w * squares) / Math.max(points.length, 1);
  });
  return { centre, spread: Math.sqrt(sum / weight) };
}

/** Moves and scales the drawing so that its frame lies on the model's. */
function normalise(strokes: readonly Curve[], from: Frame, to: Frame): Point[][] {
  const scale = from.spread > 0 ? Math.max(1 / 3, Math.min(3, to.spread / from.spread)) : 1;
  return strokes.map((stroke) =>
    stroke.map((p) => ({
      x: (p.x - from.centre.x) * scale + to.centre.x,
      y: (p.y - from.centre.y) * scale + to.centre.y,
    })),
  );
}

interface Pair {
  shape: number;
  direction: number;
  position: number;
  length: number;
  startGap: Point;
}

/** How one drawn stroke compares with one model stroke, each part 0–1 (direction -1–1). */
export function compareStroke(drawn: Curve, reference: Curve): Pair {
  const a = resample(drawn, POINTS);
  const b = resample(reference, POINTS);
  const referenceLength = curveLength(reference);
  const drawnLength = curveLength(drawn);
  const aligned = procrustes(a, b).curve;
  const relative = frechet(aligned, b) / Math.max(referenceLength, 0.15);
  const isDot = referenceLength < DOT;
  const direction = isDot ? 1 : dot(heading(drawn), heading(reference));
  const first = a[0] ?? { x: 0, y: 0 };
  const last = a[a.length - 1] ?? first;
  const modelFirst = b[0] ?? { x: 0, y: 0 };
  const modelLast = b[b.length - 1] ?? modelFirst;
  const gap =
    (distance(first, modelFirst) + distance(last, modelLast) + distance(centroid(a), centroid(b))) /
    3;
  const ratio = isDot ? 1 : Math.max(drawnLength, 1e-3) / Math.max(referenceLength, 1e-3);
  return {
    shape: gauss(relative, 0.3),
    direction,
    position: gauss(gap, 0.07),
    length: ratio,
    startGap: { x: modelFirst.x - first.x, y: modelFirst.y - first.y },
  };
}

/**
 * Guided writing: is this stroke a fair try at the expected one? `drawn` is
 * in pad space as it is; guided mode shows the model, so it is not moved.
 */
export function checkStroke(drawn: Curve, reference: Curve): { pass: boolean } & Pair {
  const pair = compareStroke(drawn, reference);
  return {
    ...pair,
    pass: pair.shape >= 0.45 && pair.direction > 0.3 && pair.position >= 0.3,
  };
}

/** Rank unfinished strokes in pad coordinates. A backwards stroke should
 * point to its own outline for help, but must still pass the direction check. */
export function closestStroke(
  drawn: Curve,
  references: readonly Curve[],
  completed: readonly number[],
) {
  const samples = resample(drawn, POINTS);
  let best: { index: number; pass: boolean; cost: number } | undefined;
  for (const [index, reference] of references.entries()) {
    if (completed.includes(index) || !reference.length) continue;
    const points = resample(reference, POINTS);
    let forward = 0,
      backward = 0;
    samples.forEach((point, i) => {
      forward += distance(point, points[i] ?? point);
      backward += distance(point, points[points.length - 1 - i] ?? point);
    });
    const cost = Math.min(forward, backward);
    if (!best || cost < best.cost) best = { index, cost, pass: checkStroke(drawn, reference).pass };
  }
  return best;
}

function inversions(sequence: readonly number[]): number {
  let count = 0;
  for (let i = 0; i < sequence.length; i += 1) {
    for (let j = i + 1; j < sequence.length; j += 1) {
      if ((sequence[i] ?? 0) > (sequence[j] ?? 0)) {
        count += 1;
      }
    }
  }
  return count;
}

export function ratingFor(score: number): 1 | 2 | 3 | 4 {
  if (score >= 85) {
    return 4;
  }
  if (score >= 70) {
    return 3;
  }
  return score >= 50 ? 2 : 1;
}

/** Matches drawn strokes to model strokes; leans on place, then shape and direction. */
function match(strokes: readonly Curve[], reference: readonly Curve[]) {
  const pairs = strokes.map((stroke) => reference.map((model) => compareStroke(stroke, model)));
  const costs = pairs.map((row) =>
    row.map(
      (pair) =>
        1.2 * (1 - pair.position) + (1 - pair.shape) + 0.3 * (1 - Math.max(0, pair.direction)),
    ),
  );
  return { pairs, matchOf: assign(costs) };
}

/** Lengths further than this from the model's (as a ratio) bring a tip. */
const SHORT = 0.72;
const LONG = 1.4;
/** Mistakes that keep a character from the top rating, however good the rest. */
const SERIOUS = new Set<Tip['kind']>(['missing', 'extra', 'reversed', 'order']);

export function scoreCharacter(
  drawn: readonly Curve[],
  reference: readonly Curve[],
  { gradeOrder = true } = {},
): WritingScore {
  const raw = drawn.filter((stroke) => stroke.length > 0);
  const target = frameOf(reference);
  const own = frameOf(raw);
  // Size and place on the pad are judged once, by `balance`; each stroke is
  // then judged by where it sits within the character.
  let strokes = normalise(raw, own, target);
  let { pairs, matchOf } = match(strokes, reference);
  const matched = matchOf.flatMap((model, i) => (model >= 0 ? [i] : []));
  if (matched.length > 0 && matched.length < raw.length) {
    // An extra stroke pulls the frame: measure it again from the matched strokes alone.
    const refined = frameOf(matched.map((i) => raw[i] ?? []));
    const modelPart = frameOf(matched.map((i) => reference[matchOf[i] ?? 0] ?? []));
    strokes = normalise(raw, refined, modelPart);
    ({ pairs, matchOf } = match(strokes, reference));
  }
  const drawnFor = new Map<number, number>();
  matchOf.forEach((model, index) => {
    if (model >= 0) {
      drawnFor.set(model, index);
    }
  });
  const count = Math.max(reference.length, 1);
  const extras = matchOf.filter((model) => model < 0).length;
  // How well the two sets of strokes correspond, 0–1 (Jaccard).
  const fit = drawnFor.size / (reference.length + extras || 1);
  const combine = (values: readonly number[]): number =>
    values.length === 0
      ? 0
      : (0.75 * (values.reduce((sum, value) => sum + value, 0) / values.length) +
          0.25 * Math.min(...values)) *
        (count / (count + extras));

  // Order: the model numbers of the drawn strokes, in the order they were drawn.
  const sequence = matchOf.filter((model) => model >= 0);
  const sorted = [...sequence].sort((a, b) => a - b);
  const outOfOrder = new Set(sequence.filter((model, i) => model !== sorted[i]));
  const maxInversions = (sequence.length * (sequence.length - 1)) / 2;
  const inOrder = maxInversions === 0 ? 1 : 1 - inversions(sequence) / maxInversions;

  const results: StrokeResult[] = [];
  const tips: Tip[] = [];
  const shapes: number[] = [];
  const directions: number[] = [];
  const positions: number[] = [];
  reference.forEach((model, index) => {
    const drawnIndex = drawnFor.get(index);
    const pair = drawnIndex === undefined ? undefined : pairs[drawnIndex]?.[index];
    const stroke = index + 1;
    if (drawnIndex === undefined || !pair) {
      shapes.push(0);
      directions.push(0);
      positions.push(0);
      results.push({
        reference: index,
        drawn: null,
        shape: 0,
        direction: 0,
        position: 0,
        length: 0,
        reversed: false,
        outOfOrder: false,
        verdict: 'poor',
      });
      tips.push({ kind: 'missing', stroke });
      return;
    }
    const reversed = pair.direction < -0.3;
    const late = gradeOrder && outOfOrder.has(index);
    const lengthScore = gauss(Math.log(pair.length), 0.4);
    shapes.push(pair.shape * lengthScore);
    directions.push(Math.max(0, pair.direction));
    positions.push(pair.position);
    const quality = Math.min(pair.shape * lengthScore, pair.position);
    let verdict: Verdict = quality >= 0.6 ? 'good' : quality >= 0.35 ? 'fair' : 'poor';
    if (reversed) {
      verdict = 'poor';
    } else if (late && verdict === 'good') {
      verdict = 'fair';
    }
    results.push({
      reference: index,
      drawn: drawnIndex,
      shape: pair.shape,
      direction: pair.direction,
      position: pair.position,
      length: pair.length,
      reversed,
      outOfOrder: late,
      verdict,
    });
    // One tip per stroke, the most useful first.
    if (reversed) {
      tips.push({ kind: 'reversed', stroke, direction: directionOf(heading(model)) });
    } else if (late) {
      tips.push({ kind: 'order', stroke, drawnAs: drawnIndex + 1 });
    } else if (pair.shape < 0.45) {
      tips.push({ kind: 'shape', stroke });
    } else if (Math.hypot(pair.startGap.x, pair.startGap.y) > 0.07) {
      tips.push({ kind: 'start', stroke, move: directionOf(pair.startGap) });
    } else if (pair.length < SHORT) {
      tips.push({ kind: 'short', stroke });
    } else if (pair.length > LONG) {
      tips.push({ kind: 'long', stroke });
    }
  });
  matchOf.forEach((model, index) => {
    if (model < 0) {
      results.push({
        reference: null,
        drawn: index,
        shape: 0,
        direction: 0,
        position: 0,
        length: 0,
        reversed: false,
        outOfOrder: false,
        verdict: 'poor',
      });
      tips.push({ kind: 'extra', drawn: index + 1 });
    }
  });

  const width = 0.08;
  const ink = rasterise(strokes, width);
  const modelInk = rasterise(reference, width);
  const overlap =
    raw.length === 0
      ? 0
      : 0.5 * Math.min(1, iou(ink, modelInk) / 0.5) + 0.5 * gauss(chamfer(ink, modelInk), 3);
  const balance =
    raw.length === 0 || target.spread === 0
      ? 0
      : (gauss(distance(own.centre, target.centre), 0.12) +
          gauss(Math.log(Math.max(own.spread, 1e-3) / target.spread), 0.45)) /
        2;
  const parts = {
    shape: combine(shapes),
    order: inOrder * fit,
    direction: combine(directions),
    position: 0.6 * combine(positions) + 0.4 * balance,
    overlap,
  };
  const total =
    parts.shape * WEIGHTS.shape +
    (gradeOrder ? parts.order * WEIGHTS.order : 0) +
    parts.direction * WEIGHTS.direction +
    parts.position * WEIGHTS.position +
    parts.overlap * WEIGHTS.overlap;
  const score =
    raw.length === 0
      ? 0
      : Math.round(
          Math.max(0, Math.min(100, gradeOrder ? total : (total * 100) / (100 - WEIGHTS.order))),
        );
  const size = own.spread / (target.spread || 1);
  if (raw.length > 0 && (size < 0.6 || size > 1.5)) {
    tips.push({ kind: 'size', bigger: size < 0.6 });
  }
  const serious = tips.some((tip) => SERIOUS.has(tip.kind));
  const rating = ratingFor(serious ? Math.min(score, 84) : score);
  return { score, parts, strokes: results, tips, rating, gradeOrder };
}
