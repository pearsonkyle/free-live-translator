// Look-alike characters, built with the content (scripts/build-content.mjs).
//
// Every character with stroke data gets a shape feature vector
// (src/engines/shapes/features.ts). PCA turns those into short embeddings,
// which find each character's 60 nearest shapes; those are scored again on
// the full vectors, with a bonus for shared components between compound
// characters, and the best 12 are kept.
//
// Output, per index (core: common characters; pack: all of them):
//   <name>.json  { format, dims, features, chars, strokes, near, score }
//   <name>.bin   Float32 mean[features], Float32 scales[dims],
//                Int8 projection[features × dims], Int8 embeddings[count × dims]
// The app projects a drawing the same way to search by shape.

import { CONFUSABLES } from '../src/engines/shapes/confusables.ts';
import { FEATURE_SIZE, medianToPad, shapeFeatures } from '../src/engines/shapes/features.ts';

export const DIMS = 64;
const CANDIDATES = 60;
export const KEEP = 12;
const COMPONENT_BONUS = 0.25;

/**
 * Curated confusables: each should find the others in its top 10. The core
 * index must find 80 % of the pairs; the full index, where rare variant
 * characters crowd in, 65 %.
 */
export { CONFUSABLES };
export const GATE = { core: 0.8, all: 0.65 };

// ---------------------------------------------------------------------------
// Small linear algebra on Float64Arrays, row-major.

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gram–Schmidt on the columns of a rows×cols matrix, in place. */
function orthonormalise(m, rows, cols) {
  for (let j = 0; j < cols; j += 1) {
    for (let k = 0; k < j; k += 1) {
      let dot = 0;
      for (let i = 0; i < rows; i += 1) dot += m[i * cols + j] * m[i * cols + k];
      for (let i = 0; i < rows; i += 1) m[i * cols + j] -= dot * m[i * cols + k];
    }
    let norm = 0;
    for (let i = 0; i < rows; i += 1) norm += m[i * cols + j] ** 2;
    norm = Math.sqrt(norm);
    // A column with nothing left (the data has fewer directions than columns) becomes zero.
    for (let i = 0; i < rows; i += 1) m[i * cols + j] = norm > 1e-9 ? m[i * cols + j] / norm : 0;
  }
}

/** Eigenvectors of a small symmetric matrix (cyclic Jacobi); columns of the result, by eigenvalue, largest first. */
export function symmetricEigen(input, n) {
  const a = Float64Array.from(input);
  const v = new Float64Array(n * n);
  for (let i = 0; i < n; i += 1) v[i * n + i] = 1;
  for (let sweep = 0; sweep < 100; sweep += 1) {
    let off = 0;
    for (let p = 0; p < n; p += 1) for (let q = p + 1; q < n; q += 1) off += a[p * n + q] ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p += 1) {
      for (let q = p + 1; q < n; q += 1) {
        const apq = a[p * n + q];
        if (Math.abs(apq) < 1e-30) continue;
        const theta = (a[q * n + q] - a[p * n + p]) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k += 1) {
          const akp = a[k * n + p];
          const akq = a[k * n + q];
          a[k * n + p] = c * akp - s * akq;
          a[k * n + q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k += 1) {
          const apk = a[p * n + k];
          const aqk = a[q * n + k];
          a[p * n + k] = c * apk - s * aqk;
          a[q * n + k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k += 1) {
          const vkp = v[k * n + p];
          const vkq = v[k * n + q];
          v[k * n + p] = c * vkp - s * vkq;
          v[k * n + q] = s * vkp + c * vkq;
        }
      }
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => a[y * n + y] - a[x * n + x]);
  return {
    values: order.map((i) => a[i * n + i]),
    vectors: order.map((i) => Array.from({ length: n }, (_, k) => v[k * n + i])),
  };
}

/**
 * Principal axes of `rows` (Float32Arrays of length d) by randomised subspace
 * iteration. Returns the mean and a d×k matrix whose columns are the axes.
 */
export function pca(rows, k, { iterations = 2, oversample = 16, seed = 1 } = {}) {
  const n = rows.length;
  const d = rows[0].length;
  const mean = new Float64Array(d);
  for (const row of rows) for (let i = 0; i < d; i += 1) mean[i] += row[i] / n;
  const centred = rows.map((row) => Float64Array.from(row, (value, i) => value - mean[i]));
  const wide = Math.min(k + oversample, d);
  const next = random(seed);
  let q = new Float64Array(d * wide);
  for (let i = 0; i < q.length; i += 1) {
    // Box–Muller.
    q[i] = Math.sqrt(-2 * Math.log(next() || 1e-12)) * Math.cos(2 * Math.PI * next());
  }
  orthonormalise(q, d, wide);
  const project = (basis) => {
    const y = new Float64Array(n * wide);
    for (let r = 0; r < n; r += 1) {
      const row = centred[r];
      for (let i = 0; i < d; i += 1) {
        const x = row[i];
        if (x === 0) continue;
        const base = i * wide;
        for (let j = 0; j < wide; j += 1) y[r * wide + j] += x * basis[base + j];
      }
    }
    return y;
  };
  for (let it = 0; it < iterations; it += 1) {
    const y = project(q);
    const z = new Float64Array(d * wide);
    for (let r = 0; r < n; r += 1) {
      const row = centred[r];
      for (let i = 0; i < d; i += 1) {
        const x = row[i];
        if (x === 0) continue;
        for (let j = 0; j < wide; j += 1) z[i * wide + j] += x * y[r * wide + j];
      }
    }
    orthonormalise(z, d, wide);
    q = z;
  }
  // Rayleigh–Ritz: the covariance in the found subspace, then its eigenvectors.
  const y = project(q);
  const small = new Float64Array(wide * wide);
  for (let r = 0; r < n; r += 1) {
    for (let a = 0; a < wide; a += 1) {
      const ya = y[r * wide + a];
      for (let b = a; b < wide; b += 1) small[a * wide + b] += ya * y[r * wide + b];
    }
  }
  for (let a = 0; a < wide; a += 1)
    for (let b = 0; b < a; b += 1) small[a * wide + b] = small[b * wide + a];
  const { values, vectors } = symmetricEigen(small, wide);
  const axes = new Float64Array(d * k);
  for (let c = 0; c < k; c += 1) {
    const v = vectors[c];
    for (let i = 0; i < d; i += 1) {
      let sum = 0;
      for (let j = 0; j < wide; j += 1) sum += q[i * wide + j] * v[j];
      axes[i * k + c] = sum;
    }
    let norm = 0;
    for (let i = 0; i < d; i += 1) norm += axes[i * k + c] ** 2;
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < d; i += 1) axes[i * k + c] /= norm;
  }
  return { mean, axes, variances: values.slice(0, k).map((value) => value / n) };
}

// ---------------------------------------------------------------------------
// Components: a TF-IDF bag of every part, at every depth.

const IDS_OPERATORS = /[⿰-⿿？]/u;
const STROKES = new Set([...'一丨丿丶乙乚亅㇀㇏𠂉']);

function partsOf(decompositionOf, char) {
  return [...(decompositionOf(char) ?? '')].filter(
    (part) => !IDS_OPERATORS.test(part) && !STROKES.has(part) && part !== char,
  );
}

export function componentVectors(chars, decompositionOf) {
  const bags = new Map();
  const df = new Map();
  for (const char of chars) {
    const bag = new Map();
    const visit = (c, depth) => {
      for (const part of partsOf(decompositionOf, c)) {
        bag.set(part, (bag.get(part) ?? 0) + 1);
        if (depth < 4) visit(part, depth + 1);
      }
    };
    visit(char, 0);
    bags.set(char, bag);
    for (const part of bag.keys()) df.set(part, (df.get(part) ?? 0) + 1);
  }
  const vectors = new Map();
  for (const [char, bag] of bags) {
    const vector = new Map();
    let norm = 0;
    for (const [part, count] of bag) {
      const weight = Math.sqrt(count) * Math.log(1 + chars.length / df.get(part));
      vector.set(part, weight);
      norm += weight * weight;
    }
    norm = Math.sqrt(norm) || 1;
    for (const [part, weight] of vector) vector.set(part, weight / norm);
    vectors.set(char, { vector, compound: partsOf(decompositionOf, char).length >= 2 });
  }
  return vectors;
}

function componentCosine(a, b) {
  if (!a?.compound || !b?.compound) return 0;
  let sum = 0;
  for (const [part, weight] of a.vector) sum += weight * (b.vector.get(part) ?? 0);
  return sum;
}

// ---------------------------------------------------------------------------

export function featuresFor(medians) {
  return shapeFeatures(medians.map(medianToPad));
}

/** Embeddings: (feature − mean) · axes, as unit vectors. */
export function embed(rows, mean, axes, k) {
  const d = mean.length;
  const out = new Float32Array(rows.length * k);
  rows.forEach((row, r) => {
    let norm = 0;
    for (let c = 0; c < k; c += 1) {
      let sum = 0;
      for (let i = 0; i < d; i += 1) sum += (row[i] - mean[i]) * axes[i * k + c];
      out[r * k + c] = sum;
      norm += sum * sum;
    }
    norm = Math.sqrt(norm) || 1;
    for (let c = 0; c < k; c += 1) out[r * k + c] /= norm;
  });
  return out;
}

const dot = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
};

/** The KEEP nearest of each character, as [chars, scores 0–100]. */
export function neighbours(chars, features, embeddings, components, k = DIMS) {
  const n = chars.length;
  const near = [];
  const score = [];
  for (let i = 0; i < n; i += 1) {
    // Candidates by embedding, kept in a small sorted list.
    const best = [];
    let floor = -Infinity;
    for (let j = 0; j < n; j += 1) {
      if (j === i) continue;
      let sum = 0;
      for (let c = 0; c < k; c += 1) sum += embeddings[i * k + c] * embeddings[j * k + c];
      if (best.length < CANDIDATES || sum > floor) {
        best.push([j, sum]);
        best.sort((x, y) => y[1] - x[1]);
        if (best.length > CANDIDATES) best.pop();
        floor = best[best.length - 1][1];
      }
    }
    // Ranked with the component bonus; the score shown is the shape's alone.
    const ranked = best
      .map(([j]) => {
        const shape = dot(features[i], features[j]);
        const bonus = componentCosine(components.get(chars[i]), components.get(chars[j]));
        return [j, shape + COMPONENT_BONUS * bonus, shape];
      })
      .sort((x, y) => y[1] - x[1])
      .slice(0, KEEP);
    near.push(ranked.map(([j]) => chars[j]).join(''));
    score.push(ranked.map(([, , shape]) => Math.round(100 * Math.max(0, Math.min(1, shape)))));
  }
  return { near, score };
}

/** Share of curated confusable pairs found in each other's top 10. */
export function confusableRate(chars, near) {
  const at = new Map(chars.map((char, i) => [char, i]));
  let found = 0;
  let total = 0;
  const missed = [];
  for (const group of CONFUSABLES) {
    for (const a of group) {
      for (const b of group) {
        if (a === b || !at.has(a)) continue;
        total += 1;
        if ([...near[at.get(a)]].slice(0, 10).includes(b)) found += 1;
        else missed.push(a + b);
      }
    }
  }
  return { rate: total ? found / total : 0, missed };
}

function quantiseColumns(axes, d, k) {
  const scales = new Float32Array(k);
  const out = new Int8Array(d * k);
  for (let c = 0; c < k; c += 1) {
    let max = 0;
    for (let i = 0; i < d; i += 1) max = Math.max(max, Math.abs(axes[i * k + c]));
    scales[c] = max / 127 || 1;
    for (let i = 0; i < d; i += 1) out[i * k + c] = Math.round(axes[i * k + c] / scales[c]);
  }
  return { scales, values: out };
}

/** The index files for a set of characters: { json, bin }. */
export function packIndex(chars, strokes, mean, axes, embeddings, near, score, k = DIMS) {
  const d = mean.length;
  const { scales, values } = quantiseColumns(axes, d, k);
  const quantised = Int8Array.from(embeddings, (value) =>
    Math.round(Math.max(-1, Math.min(1, value)) * 127),
  );
  const bin = Buffer.alloc(d * 4 + k * 4 + values.length + quantised.length);
  Buffer.from(Float32Array.from(mean).buffer).copy(bin, 0);
  Buffer.from(scales.buffer).copy(bin, d * 4);
  Buffer.from(values.buffer).copy(bin, d * 4 + k * 4);
  Buffer.from(quantised.buffer).copy(bin, d * 4 + k * 4 + values.length);
  const json = JSON.stringify({
    format: 1,
    dims: k,
    features: d,
    chars: chars.join(''),
    strokes,
    near,
    score,
  });
  return { json, bin };
}

/**
 * Builds both indexes. `entries` are [char, medians] for every character with
 * stroke data; `isCore(char)` picks the common ones.
 */
export function buildShapes(entries, isCore, decompositionOf, log = () => {}) {
  if (FEATURE_SIZE <= DIMS) throw new Error('Shape features are smaller than the embedding.');
  const started = performance.now();
  const chars = entries.map(([char]) => char);
  const strokes = entries.map(([, medians]) => medians.length);
  const features = entries.map(([, medians]) => featuresFor(medians));
  log(`  features: ${chars.length} characters, ${FEATURE_SIZE} values each`);
  const { mean, axes, variances } = pca(features, DIMS);
  log(`  PCA done after ${((performance.now() - started) / 1000).toFixed(1)} s`);
  const total =
    features.reduce((sum, row) => {
      let s = 0;
      for (let i = 0; i < row.length; i += 1) s += (row[i] - mean[i]) ** 2;
      return sum + s;
    }, 0) / features.length;
  const kept = variances.reduce((sum, value) => sum + value, 0) / total;
  log(`  PCA to ${DIMS} dimensions keeps ${(100 * kept).toFixed(0)} % of the variance`);
  const components = componentVectors(chars, decompositionOf);
  const embeddings = embed(features, mean, axes, DIMS);

  const result = {};
  for (const [name, pick] of [
    ['core', isCore],
    ['all', () => true],
  ]) {
    const at = chars.flatMap((char, i) => (pick(char) ? [i] : []));
    const subsetChars = at.map((i) => chars[i]);
    const subsetEmbeddings = new Float32Array(at.length * DIMS);
    at.forEach((i, r) =>
      subsetEmbeddings.set(embeddings.subarray(i * DIMS, (i + 1) * DIMS), r * DIMS),
    );
    const subsetFeatures = at.map((i) => features[i]);
    const { near, score } = neighbours(subsetChars, subsetFeatures, subsetEmbeddings, components);
    const { rate, missed } = confusableRate(subsetChars, near);
    log(
      `  ${name}: ${subsetChars.length} characters; confusables found ${(100 * rate).toFixed(0)} %` +
        (missed.length ? ` (missed ${missed.join(' ')})` : ''),
    );
    if (rate < GATE[name]) {
      throw new Error(
        `Look-alikes (${name}) found ${(100 * rate).toFixed(0)} % of confusable pairs, below ${100 * GATE[name]} %.`,
      );
    }
    result[name] = packIndex(
      subsetChars,
      at.map((i) => strokes[i]),
      mean,
      axes,
      subsetEmbeddings,
      near,
      score,
    );
  }
  log(`  shapes built in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  return result;
}
