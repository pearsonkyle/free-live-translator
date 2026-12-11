import { z } from 'zod';
import { shapeFeatures, type ShapePoint } from './features';

/**
 * Look-alike characters and search by drawing, from the index the content
 * build writes (scripts/shapes.mjs): each character's nearest shapes, and
 * short embeddings (PCA of the shape features, as int8) that a drawing is
 * projected onto and compared with.
 */

const indexSchema = z.object({
  format: z.literal(1),
  dims: z.number().int().positive(),
  features: z.number().int().positive(),
  chars: z.string(),
  strokes: z.array(z.number().int().nonnegative()),
  near: z.array(z.string()),
  score: z.array(z.array(z.number())),
});

export type ShapeIndexJson = z.infer<typeof indexSchema>;

export interface LookAlike {
  char: string;
  /** Shape similarity, 0–1. */
  score: number;
}

export interface SearchOptions {
  limit?: number;
}

/** Score taken off per stroke of difference beyond the first, when searching by drawing. */
const STROKE_PENALTY = 0.03;

export class ShapeIndex {
  readonly chars: readonly string[];
  /** True for the index of every character (the pack), false for the common ones. */
  readonly complete: boolean;
  private readonly at = new Map<string, number>();
  private readonly dims: number;
  private readonly featureSize: number;
  private readonly strokeCounts: readonly number[];
  private readonly near: readonly string[];
  private readonly scores: readonly (readonly number[])[];
  private readonly mean: Float32Array;
  private readonly scales: Float32Array;
  private readonly projection: Int8Array;
  private readonly embeddings: Int8Array;
  private readonly norms: Float32Array;

  constructor(json: unknown, data: ArrayBuffer, { complete = false }: { complete?: boolean } = {}) {
    this.complete = complete;
    const index = indexSchema.parse(json);
    this.chars = Array.from(index.chars);
    const count = this.chars.length;
    if (index.strokes.length !== count || index.near.length !== count) {
      throw new Error('The look-alikes index does not match its characters.');
    }
    this.dims = index.dims;
    this.featureSize = index.features;
    const expected =
      index.features * 4 + index.dims * 4 + index.features * index.dims + count * index.dims;
    if (data.byteLength !== expected) {
      throw new Error('The look-alikes data has the wrong size.');
    }
    this.strokeCounts = index.strokes;
    this.near = index.near;
    this.scores = index.score;
    this.chars.forEach((char, i) => this.at.set(char, i));
    let offset = 0;
    this.mean = new Float32Array(data, offset, index.features);
    offset += index.features * 4;
    this.scales = new Float32Array(data, offset, index.dims);
    offset += index.dims * 4;
    this.projection = new Int8Array(data, offset, index.features * index.dims);
    offset += index.features * index.dims;
    this.embeddings = new Int8Array(data, offset, count * index.dims);
    this.norms = new Float32Array(count);
    for (let r = 0; r < count; r += 1) {
      let sum = 0;
      for (let c = 0; c < this.dims; c += 1) {
        sum += (this.embeddings[r * this.dims + c] ?? 0) ** 2;
      }
      this.norms[r] = Math.sqrt(sum);
    }
  }

  get size(): number {
    return this.chars.length;
  }

  has(char: string): boolean {
    return this.at.has(char);
  }

  strokeCount(char: string): number | null {
    const i = this.at.get(char);
    return i === undefined ? null : (this.strokeCounts[i] ?? null);
  }

  /** The characters that look most like `char`, most alike first. */
  lookAlikes(char: string, limit = 12): LookAlike[] {
    const i = this.at.get(char);
    if (i === undefined) {
      return [];
    }
    const scores = this.scores[i] ?? [];
    return Array.from(this.near[i] ?? '')
      .slice(0, limit)
      .map((other, k) => ({ char: other, score: (scores[k] ?? 0) / 100 }));
  }

  /** Cosine of two characters' embeddings (−1–1), or null if either is missing. */
  similarity(a: string, b: string): number | null {
    const i = this.at.get(a);
    const j = this.at.get(b);
    if (i === undefined || j === undefined) {
      return null;
    }
    let sum = 0;
    for (let c = 0; c < this.dims; c += 1) {
      sum += (this.embeddings[i * this.dims + c] ?? 0) * (this.embeddings[j * this.dims + c] ?? 0);
    }
    const norm = (this.norms[i] ?? 0) * (this.norms[j] ?? 0);
    return norm === 0 ? 0 : sum / norm;
  }

  /** The drawing's embedding: features, less the mean, onto the axes, as a unit vector. */
  embed(strokes: readonly (readonly ShapePoint[])[]): Float32Array {
    const features = shapeFeatures(strokes);
    const out = new Float32Array(this.dims);
    if (features.length !== this.featureSize) {
      throw new Error('The look-alikes index was built with other shape features.');
    }
    for (let i = 0; i < this.featureSize; i += 1) {
      const value = (features[i] ?? 0) - (this.mean[i] ?? 0);
      if (value === 0) {
        continue;
      }
      const row = i * this.dims;
      for (let c = 0; c < this.dims; c += 1) {
        out[c] = (out[c] ?? 0) + value * (this.projection[row + c] ?? 0);
      }
    }
    let norm = 0;
    for (let c = 0; c < this.dims; c += 1) {
      out[c] = (out[c] ?? 0) * (this.scales[c] ?? 0);
      norm += (out[c] ?? 0) ** 2;
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let c = 0; c < this.dims; c += 1) {
        out[c] = (out[c] ?? 0) / norm;
      }
    }
    return out;
  }

  /**
   * Characters whose shape is closest to a drawing (strokes in the 0–1
   * square, y down), best first; a different number of strokes counts a
   * little against a character.
   */
  search(
    strokes: readonly (readonly ShapePoint[])[],
    { limit = 20 }: SearchOptions = {},
  ): LookAlike[] {
    const drawn = strokes.filter((stroke) => stroke.length > 0);
    if (drawn.length === 0) {
      return [];
    }
    const query = this.embed(drawn);
    const best: LookAlike[] = [];
    for (let r = 0; r < this.chars.length; r += 1) {
      let sum = 0;
      for (let c = 0; c < this.dims; c += 1) {
        sum += (query[c] ?? 0) * (this.embeddings[r * this.dims + c] ?? 0);
      }
      const norm = this.norms[r] ?? 0;
      const difference = Math.abs((this.strokeCounts[r] ?? 0) - drawn.length);
      const score = (norm === 0 ? 0 : sum / norm) - STROKE_PENALTY * Math.max(0, difference - 1);
      if (best.length < limit || score > (best[best.length - 1]?.score ?? -Infinity)) {
        best.push({ char: this.chars[r] ?? '', score });
        best.sort((a, b) => b.score - a.score);
        if (best.length > limit) {
          best.pop();
        }
      }
    }
    return best;
  }
}
