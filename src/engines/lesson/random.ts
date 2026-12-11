/**
 * A small seeded random generator, so that a lesson shuffles its answers the
 * same way each time it is opened (and in tests), but differently per question.
 */

/** FNV-1a: a string → 32-bit seed. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: numbers in [0, 1). */
export function generator(seed: number | string): () => number {
  let state = typeof seed === 'string' ? hashSeed(seed) : seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], seed: number | string): T[] {
  const next = generator(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/** A shuffled copy that is never in the original order, when that is possible. */
export function scrambled<T>(items: readonly T[], seed: number | string): T[] {
  let out = shuffled(items, seed);
  for (let attempt = 1; attempt < 8 && out.every((item, i) => item === items[i]); attempt += 1) {
    out = shuffled(items, `${String(seed)}#${String(attempt)}`);
  }
  if (out.length > 1 && out.every((item, i) => item === items[i])) {
    out = [...out.slice(1), out[0] as T];
  }
  return out;
}
