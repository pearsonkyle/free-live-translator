import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generator } from '../../src/engines/lesson/random';
import {
  cosine,
  FEATURE_SIZE,
  medianToPad,
  shapeFeatures,
  strokeType,
  type ShapePoint,
} from '../../src/engines/shapes/features';
import { ShapeIndex } from '../../src/engines/shapes/lookalikes';
// @ts-expect-error The build script is plain JavaScript without types.
import * as build from '../../scripts/shapes.mjs';

const require = createRequire(import.meta.url);
const dataDir = dirname(require.resolve('hanzi-writer-data/package.json'));

interface Built {
  json: string;
  bin: Buffer;
}
interface Pca {
  mean: Float64Array;
  axes: Float64Array;
  variances: number[];
}
const shapes = build as {
  CONFUSABLES: string[];
  pca: (rows: Float32Array[], k: number) => Pca;
  embed: (rows: Float32Array[], mean: Float64Array, axes: Float64Array, k: number) => Float32Array;
  symmetricEigen: (m: Float64Array, n: number) => { values: number[]; vectors: number[][] };
  componentVectors: (
    chars: string[],
    decompositionOf: (c: string) => string,
  ) => Map<string, unknown>;
  neighbours: (
    chars: string[],
    features: Float32Array[],
    embeddings: Float32Array,
    components: Map<string, unknown>,
    k: number,
  ) => { near: string[]; score: number[][] };
  confusableRate: (chars: string[], near: string[]) => { rate: number; missed: string[] };
  packIndex: (
    chars: string[],
    strokes: number[],
    mean: Float64Array,
    axes: Float64Array,
    embeddings: Float32Array,
    near: string[],
    score: number[][],
    k: number,
  ) => Built;
};

function medians(char: string): number[][][] {
  return (
    JSON.parse(readFileSync(join(dataDir, `${char}.json`), 'utf8')) as { medians: number[][][] }
  ).medians;
}
const strokesOf = (char: string): ShapePoint[][] => medians(char).map(medianToPad);

/** A fixed pool: the course's characters, the curated confusables and every sixth character with data. */
function pool(): string[] {
  const courseDir = join(dirname(require.resolve('../../package.json')), 'content', 'course');
  let text = '';
  for (const file of readdirSync(courseDir)) {
    text += readFileSync(join(courseDir, file), 'utf8');
  }
  const all = readdirSync(dataDir)
    .filter((file) => file.endsWith('.json') && file !== 'package.json')
    .map((file) => file.slice(0, -5))
    .sort();
  const chars = new Set([
    ...Array.from(text).filter((char) => /\p{Script=Han}/u.test(char)),
    ...Array.from(shapes.CONFUSABLES.join('')),
    ...all.filter((_, i) => i % 6 === 0),
  ]);
  return [...chars].filter((char) => all.includes(char));
}

function jitter(strokes: ShapePoint[][], amount: number, seed: number, scale = 1, shift = 0) {
  const next = generator(seed);
  return strokes.map((stroke) =>
    stroke.map((p) => ({
      x: (p.x - 0.5) * scale + 0.5 + shift + (next() - 0.5) * 2 * amount,
      y: (p.y - 0.5) * scale + 0.5 + shift + (next() - 0.5) * 2 * amount,
    })),
  );
}

describe('shape features', () => {
  it('are unit vectors that ignore size and place', () => {
    const eternal = strokesOf('永');
    const features = shapeFeatures(eternal);
    expect(features).toHaveLength(FEATURE_SIZE);
    expect(cosine(features, features)).toBeCloseTo(1, 6);
    expect(Math.hypot(...features)).toBeCloseTo(1, 5);
    const small = shapeFeatures(jitter(eternal, 0, 1, 0.5, 0.2));
    expect(cosine(features, small)).toBeGreaterThan(0.97);
    expect(shapeFeatures([])).toEqual(new Float32Array(FEATURE_SIZE));
  });

  it('tells similar shapes from different ones', () => {
    const f = (char: string) => shapeFeatures(strokesOf(char));
    expect(cosine(f('人'), f('入'))).toBeGreaterThan(cosine(f('人'), f('口')));
    expect(cosine(f('土'), f('士'))).toBeGreaterThan(cosine(f('土'), f('人')));
    expect(cosine(f('己'), f('已'))).toBeGreaterThan(0.9);
  });

  it('names stroke types by their turns', () => {
    // 口: down; right, then down; right.
    expect(strokesOf('口').map(strokeType)).toEqual(['2', '02', '0']);
    expect(strokesOf('工').map(strokeType)).toEqual(['0', '2', '0']);
    expect(
      strokeType([
        { x: 0.5, y: 0.5 },
        { x: 0.53, y: 0.53 },
      ]),
    ).toBe('s1');
  });
});

describe('look-alikes build', () => {
  it('finds eigenvectors of a symmetric matrix', () => {
    const { values, vectors } = shapes.symmetricEigen(Float64Array.from([2, 1, 1, 2]), 2);
    expect(values[0]).toBeCloseTo(3, 9);
    expect(values[1]).toBeCloseTo(1, 9);
    expect(Math.abs(vectors[0]?.[0] ?? 0)).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it('finds the main axis of spread', () => {
    const next = generator(4);
    const rows = Array.from({ length: 200 }, () => {
      const t = (next() - 0.5) * 10;
      return Float32Array.from([t + (next() - 0.5) * 0.1, 2 * t, (next() - 0.5) * 0.1, 1]);
    });
    const { axes, variances } = shapes.pca(rows, 1);
    const axis = [axes[0] ?? 0, axes[1] ?? 0, axes[2] ?? 0, axes[3] ?? 0];
    const sign = Math.sign(axis[1] ?? 1);
    expect(axis.map((value) => value * sign)).toEqual([
      expect.closeTo(1 / Math.sqrt(5), 2),
      expect.closeTo(2 / Math.sqrt(5), 2),
      expect.closeTo(0, 2),
      expect.closeTo(0, 6),
    ]);
    expect(variances[0]).toBeGreaterThan(30);
  });

  it('finds curated confusables, and a drawing finds its character', () => {
    const chars = pool();
    const features = chars.map((char) => shapeFeatures(strokesOf(char)));
    const dims = 48;
    const { mean, axes } = shapes.pca(features, dims);
    const embeddings = shapes.embed(features, mean, axes, dims);
    const components = shapes.componentVectors(chars, () => '');
    const { near, score } = shapes.neighbours(chars, features, embeddings, components, dims);
    const { rate, missed } = shapes.confusableRate(chars, near);
    expect(rate, `missed ${missed.join(' ')}`).toBeGreaterThanOrEqual(0.8);

    const built = shapes.packIndex(
      chars,
      chars.map((char) => medians(char).length),
      mean,
      axes,
      embeddings,
      near,
      score,
      dims,
    );
    const data = built.bin.buffer.slice(
      built.bin.byteOffset,
      built.bin.byteOffset + built.bin.byteLength,
    );
    const index = new ShapeIndex(JSON.parse(built.json), data as ArrayBuffer);
    expect(index.size).toBe(chars.length);
    expect(index.strokeCount('永')).toBe(5);
    expect(index.lookAlikes('己').map((item) => item.char)).toContain('已');
    expect(index.lookAlikes('己')[0]?.score).toBeGreaterThan(0.8);
    expect(index.lookAlikes('not a char')).toEqual([]);
    expect(index.similarity('人', '入') ?? 0).toBeGreaterThan(index.similarity('人', '口') ?? 1);

    // Draw-to-search: each character's own strokes, wobbly, small and off-centre.
    const sample = ['永', '我', '工', '作', '好', '谢', '家', '学'].filter((char) =>
      index.has(char),
    );
    let first = 0;
    sample.forEach((char, i) => {
      const drawn = jitter(strokesOf(char), 0.015, i + 1, 0.7, 0.05);
      const found = index.search(drawn, { limit: 5 }).map((item) => item.char);
      expect(found, char).toContain(char);
      if (found[0] === char) {
        first += 1;
      }
    });
    expect(first / sample.length).toBeGreaterThanOrEqual(0.75);
    expect(index.search([])).toEqual([]);

    expect(() => new ShapeIndex(JSON.parse(built.json), new ArrayBuffer(8))).toThrow(/wrong size/);
  }, 60_000);
});
