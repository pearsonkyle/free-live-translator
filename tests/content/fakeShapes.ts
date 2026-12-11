import { FEATURE_SIZE } from '../../src/engines/shapes/features';

/**
 * A tiny look-alikes index in the build's format (see scripts/shapes.mjs):
 * the given characters, their neighbours and scores, and embeddings that
 * search can rank (a zero projection, so a drawing ties with every
 * character and the stroke count decides).
 */

export interface FakeShapeEntry {
  char: string;
  strokes: number;
  /** Neighbours with their similarity, 0–100. */
  near: readonly (readonly [string, number])[];
}

export const FAKE_SHAPES: readonly FakeShapeEntry[] = [
  {
    char: '己',
    strokes: 3,
    near: [
      ['已', 96],
      ['巳', 91],
    ],
  },
  {
    char: '已',
    strokes: 3,
    near: [
      ['己', 96],
      ['巳', 93],
    ],
  },
  {
    char: '巳',
    strokes: 3,
    near: [
      ['已', 93],
      ['己', 91],
    ],
  },
  {
    char: '好',
    strokes: 6,
    near: [
      ['妈', 78],
      ['她', 74],
    ],
  },
  {
    char: '妈',
    strokes: 6,
    near: [
      ['吗', 84],
      ['好', 78],
    ],
  },
  {
    char: '他',
    strokes: 5,
    near: [
      ['她', 88],
      ['也', 70],
    ],
  },
  { char: '人', strokes: 2, near: [['入', 94]] },
  { char: '入', strokes: 2, near: [['人', 94]] },
];

export function fakeShapes(entries: readonly FakeShapeEntry[] = FAKE_SHAPES): {
  json: string;
  bin: Uint8Array;
} {
  const dims = 2;
  const count = entries.length;
  const bin = new Uint8Array(FEATURE_SIZE * 4 + dims * 4 + FEATURE_SIZE * dims + count * dims);
  const scales = new Float32Array(bin.buffer, FEATURE_SIZE * 4, dims);
  scales.fill(1);
  const embeddings = new Int8Array(bin.buffer, FEATURE_SIZE * 4 + dims * 4 + FEATURE_SIZE * dims);
  entries.forEach((_, i) => {
    embeddings[i * dims] = 100;
  });
  const json = JSON.stringify({
    format: 1,
    dims,
    features: FEATURE_SIZE,
    chars: entries.map((entry) => entry.char).join(''),
    strokes: entries.map((entry) => entry.strokes),
    near: entries.map((entry) => entry.near.map(([char]) => char).join('')),
    score: entries.map((entry) => entry.near.map(([, score]) => score)),
  });
  return { json, bin };
}
