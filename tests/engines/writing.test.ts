import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { generator } from '../../src/engines/lesson/random';
import {
  curveLength,
  fromHanziWriter,
  heading,
  resample,
  type Curve,
  type Point,
} from '../../src/engines/writing/geometry';
import { assign, frechet, procrustes } from '../../src/engines/writing/match';
import { chamfer, iou, rasterise } from '../../src/engines/writing/raster';
import {
  checkStroke,
  directionOf,
  ratingFor,
  scoreCharacter,
  type Tip,
} from '../../src/engines/writing/score';

const require = createRequire(import.meta.url);

function model(char: string): Point[][] {
  const data = require(`hanzi-writer-data/${char}.json`) as { medians: number[][][] };
  return data.medians.map((median) => fromHanziWriter(median));
}

/** A hand-drawn copy: resampled densely, shifted, scaled about the centre and wobbled. */
function handDrawn(
  strokes: readonly Curve[],
  { noise = 0, scale = 1, shift = { x: 0, y: 0 }, seed = 1 } = {},
): Point[][] {
  const next = generator(seed);
  return strokes.map((stroke) =>
    resample(stroke, Math.max(8, Math.round(curveLength(stroke) * 60))).map((p) => ({
      x: 0.5 + (p.x - 0.5) * scale + shift.x + (next() - 0.5) * 2 * noise,
      y: 0.5 + (p.y - 0.5) * scale + shift.y + (next() - 0.5) * 2 * noise,
    })),
  );
}

const line = (x1: number, y1: number, x2: number, y2: number, count = 10): Point[] =>
  resample(
    [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ],
    count,
  );

const close = (a: Point, b: Point, digits = 6) => {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
};

describe('writing geometry', () => {
  it('resamples by arc length, keeping both ends', () => {
    const corner: Point[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];
    const points = resample(corner, 5);
    expect(points).toHaveLength(5);
    close(points[0] as Point, { x: 0, y: 0 });
    close(points[1] as Point, { x: 0.5, y: 0 });
    close(points[2] as Point, { x: 1, y: 0 });
    close(points[3] as Point, { x: 1, y: 0.5 });
    close(points[4] as Point, { x: 1, y: 1 });
    expect(resample([{ x: 0.3, y: 0.3 }], 4)).toEqual(Array(4).fill({ x: 0.3, y: 0.3 }));
    expect(resample([], 4)).toEqual([]);
  });

  it('turns Hanzi Writer medians into pad space, y down', () => {
    expect(fromHanziWriter([[512, 900]])).toEqual([{ x: 0.5, y: 0 }]);
    expect(fromHanziWriter([[0, -124]])).toEqual([{ x: 0, y: 1 }]);
    const [across, down] = model('十');
    expect(heading(across ?? []).x).toBeGreaterThan(0.9);
    expect(heading(down ?? []).y).toBeGreaterThan(0.9);
  });

  it('names directions on screen', () => {
    expect(directionOf({ x: 1, y: 0 })).toBe('right');
    expect(directionOf({ x: 0, y: 1 })).toBe('down');
    expect(directionOf({ x: -1, y: 1 })).toBe('down-left');
    expect(directionOf({ x: 0, y: -1 })).toBe('up');
  });
});

describe('curve matching', () => {
  it('undoes a shift, a scale and a small turn', () => {
    const reference = line(0.2, 0.5, 0.8, 0.5);
    const angle = (12 * Math.PI) / 180;
    const drawn = reference.map((p) => {
      const x = (p.x - 0.5) * 0.6;
      const y = (p.y - 0.5) * 0.6;
      return {
        x: x * Math.cos(angle) - y * Math.sin(angle) + 0.3,
        y: x * Math.sin(angle) + y * Math.cos(angle) + 0.1,
      };
    });
    const aligned = procrustes(drawn, reference);
    expect(aligned.rotation).toBeCloseTo(-angle, 6);
    expect(aligned.scale).toBeCloseTo(1 / 0.6, 6);
    expect(frechet(aligned.curve, reference)).toBeLessThan(1e-9);
  });

  it('turns no more than 20 degrees', () => {
    const reference = line(0.2, 0.5, 0.8, 0.5);
    const upright = line(0.5, 0.2, 0.5, 0.8);
    const aligned = procrustes(upright, reference);
    expect(Math.abs(aligned.rotation)).toBeCloseTo((20 * Math.PI) / 180, 6);
    expect(frechet(aligned.curve, reference)).toBeGreaterThan(0.2);
  });

  it('measures the Fréchet distance in order', () => {
    const a = line(0, 0, 1, 0, 11);
    expect(frechet(a, a)).toBe(0);
    expect(frechet(a, line(0, 0.25, 1, 0.25, 11))).toBeCloseTo(0.25, 9);
    // Walking a line the other way needs a leash as long as the line.
    expect(frechet(a, [...a].reverse())).toBeCloseTo(1, 9);
    expect(frechet([], a)).toBe(Infinity);
  });

  it('assigns at the least total cost', () => {
    expect(
      assign([
        [4, 1, 3],
        [2, 0, 5],
        [3, 2, 2],
      ]),
    ).toEqual([1, 0, 2]);
    // More rows than columns: the worst row is left out.
    expect(
      assign([
        [1, 9],
        [9, 1],
        [5, 5],
      ]),
    ).toEqual([0, 1, -1]);
    // More columns than rows.
    expect(assign([[7, 1, 8]])).toEqual([1]);
    expect(assign([])).toEqual([]);
  });
});

describe('ink overlap', () => {
  it('compares bitmaps of strokes', () => {
    const across = [line(0.1, 0.5, 0.9, 0.5)];
    const ink = rasterise(across, 0.08);
    expect(ink.reduce((sum, cell) => sum + cell, 0)).toBeGreaterThan(150);
    expect(iou(ink, ink)).toBe(1);
    expect(chamfer(ink, ink)).toBe(0);
    const lower = rasterise([line(0.1, 0.6, 0.9, 0.6)], 0.08);
    expect(iou(ink, lower)).toBe(0);
    // About 0.1 of 64 cells apart, less the line's own width.
    expect(chamfer(ink, lower)).toBeGreaterThan(2);
    expect(chamfer(ink, lower)).toBeLessThan(6.4);
    expect(rasterise([[{ x: 0.5, y: 0.5 }]], 0.1).some(Boolean)).toBe(true);
  });
});

describe('writing score', () => {
  const eternal = model('永');
  const king = model('王');

  it('rates a careful copy highly', () => {
    for (const char of ['永', '王', '工', '人', '口']) {
      const result = scoreCharacter(handDrawn(model(char), { noise: 0.008 }), model(char));
      expect(result.score, char).toBeGreaterThanOrEqual(85);
      expect(result.rating).toBe(4);
      expect(result.tips, char).toEqual([]);
      expect(result.strokes.every((stroke) => stroke.verdict === 'good')).toBe(true);
    }
  });

  it('forgives a smaller, shifted copy, and says when it is very small', () => {
    const shifted = scoreCharacter(
      handDrawn(king, { scale: 0.8, shift: { x: 0.05, y: -0.04 } }),
      king,
    );
    expect(shifted.score).toBeGreaterThanOrEqual(90);
    expect(shifted.parts.order).toBe(1);
    expect(shifted.parts.direction).toBeGreaterThan(0.95);
    expect(shifted.tips).toEqual([]);
    const tiny = scoreCharacter(handDrawn(king, { scale: 0.4 }), king);
    expect(tiny.score).toBeLessThan(shifted.score);
    expect(tiny.tips).toEqual<Tip[]>([{ kind: 'size', bigger: true }]);
  });

  it('scores another character poorly', () => {
    for (const char of ['永', '王', '人']) {
      expect(scoreCharacter(handDrawn(model('木')), model(char)).score, char).toBeLessThan(55);
    }
  });

  it('marks down a look-alike and points at the strokes that differ', () => {
    const earth = model('土');
    const result = scoreCharacter(handDrawn(model('士')), earth);
    expect(result.score).toBeLessThan(75);
    expect(result.tips.map((tip) => ('stroke' in tip ? tip.stroke : 0))).toEqual([1, 3]);
    const wrongStart = scoreCharacter(handDrawn(model('入')), model('人'));
    expect(wrongStart.score).toBeLessThan(
      scoreCharacter(handDrawn(model('人')), model('人')).score,
    );
  });

  it('falls as the writing gets messier', () => {
    const scores = [0, 0.02, 0.04, 0.07].map(
      (noise) => scoreCharacter(handDrawn(eternal, { noise, seed: 7 }), eternal).score,
    );
    for (let i = 1; i < scores.length; i += 1) {
      expect(scores[i], `noise step ${String(i)}`).toBeLessThan(scores[i - 1] ?? 0);
    }
  });

  it('flags a stroke drawn backwards', () => {
    const drawn = handDrawn(king);
    drawn[2] = [...(drawn[2] ?? [])].reverse();
    const result = scoreCharacter(drawn, king);
    const clean = scoreCharacter(handDrawn(king), king);
    expect(result.score).toBeLessThan(clean.score - 5);
    expect(result.strokes[2]).toMatchObject({ reversed: true, verdict: 'poor' });
    expect(result.rating).toBeLessThan(4);
    expect(result.tips).toContainEqual<Tip>({ kind: 'reversed', stroke: 3, direction: 'down' });
  });

  it('flags strokes in the wrong order', () => {
    const drawn = handDrawn(king);
    const swapped = [drawn[0], drawn[1], drawn[3], drawn[2]] as Point[][];
    const result = scoreCharacter(swapped, king);
    expect(result.parts.order).toBeLessThan(1);
    expect(result.strokes[2]?.drawn).toBe(3);
    expect(result.strokes[3]?.drawn).toBe(2);
    expect(result.tips.map((tip) => tip.kind)).toContain('order');
    expect(result.score).toBeLessThan(scoreCharacter(drawn, king).score);
  });

  it('flags a missing stroke and an extra one', () => {
    const drawn = handDrawn(eternal);
    const missing = scoreCharacter([...drawn.slice(0, 2), ...drawn.slice(3)], eternal);
    expect(missing.tips).toContainEqual<Tip>({ kind: 'missing', stroke: 3 });
    expect(missing.strokes[2]).toMatchObject({ drawn: null, verdict: 'poor' });
    const extra = scoreCharacter([...drawn, line(0.1, 0.1, 0.2, 0.15)], eternal);
    expect(extra.tips).toContainEqual<Tip>({ kind: 'extra', drawn: 6 });
    const clean = scoreCharacter(drawn, eternal).score;
    expect(missing.score).toBeLessThan(clean - 10);
    expect(extra.score).toBeLessThan(clean);
  });

  it('scores nothing for an empty pad and something poor for a scribble', () => {
    expect(scoreCharacter([], king).score).toBe(0);
    expect(scoreCharacter([[]], king).rating).toBe(1);
    const scribble = scoreCharacter([line(0.1, 0.9, 0.9, 0.1, 30)], king);
    expect(scribble.score).toBeLessThan(50);
    expect(scribble.tips.filter((tip) => tip.kind === 'missing')).toHaveLength(3);
  });

  it('maps scores to review ratings', () => {
    expect([95, 85, 84, 70, 69, 50, 49, 0].map(ratingFor)).toEqual([4, 4, 3, 3, 2, 2, 1, 1]);
  });
});

describe('guided strokes', () => {
  const [first, second] = model('十');
  it('passes a fair try and fails a wrong one', () => {
    const across = first ?? [];
    const drawnAcross = handDrawn([across], { noise: 0.01 })[0] ?? [];
    expect(checkStroke(drawnAcross, across).pass).toBe(true);
    expect(checkStroke([...drawnAcross].reverse(), across).pass).toBe(false);
    expect(checkStroke(second ?? [], across).pass).toBe(false);
    expect(checkStroke(line(0.1, 0.9, 0.4, 0.95), across).pass).toBe(false);
  });
});
