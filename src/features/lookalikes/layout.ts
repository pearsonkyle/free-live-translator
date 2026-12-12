import type { LookAlike } from '../../engines/shapes/lookalikes';

/**
 * Where to draw a character's look-alikes around it: evenly round a circle,
 * the most alike first at the top, nearer and joined by a thicker line the
 * more alike they are.
 */

export const GRAPH_WIDTH = 320;
export const GRAPH_HEIGHT = 300;
export const NODE_RADIUS = 22;
const NEAREST = 64;
const FARTHEST = 120;
/** Similarities from here (far, thin) to 1 (near, thick). */
const LOW = 0.5;

export interface GraphNode {
  char: string;
  score: number;
  x: number;
  y: number;
  /** Line width, 1–6. */
  weight: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function graphLayout(neighbours: readonly LookAlike[]): GraphNode[] {
  const cx = GRAPH_WIDTH / 2;
  const cy = GRAPH_HEIGHT / 2;
  const count = neighbours.length;
  return neighbours.map((near, i) => {
    const closeness = clamp01((near.score - LOW) / (1 - LOW));
    const distance = FARTHEST - closeness * (FARTHEST - NEAREST);
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, count);
    return {
      char: near.char,
      score: near.score,
      x: Math.round((cx + distance * Math.cos(angle)) * 10) / 10,
      y: Math.round((cy + distance * Math.sin(angle)) * 10) / 10,
      weight: Math.round((1 + 5 * closeness) * 10) / 10,
    };
  });
}

/** A similarity as a whole percentage. */
export const percent = (score: number): number => Math.round(clamp01(score) * 100);
