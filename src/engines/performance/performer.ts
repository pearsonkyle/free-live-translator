/**
 * The study buddy's small movements, so the face feels present without any
 * model: blinks every 2–6 s, slow gaze drift, a little head motion, nods
 * while the learner speaks, a smile for a good answer and a gentle "hmm" for
 * a retry. Seeded, so the same seed always moves the same way (and tests can
 * check it). Reduce motion keeps only the blinks.
 */

export type Mood = 'idle' | 'listening' | 'happy' | 'hmm' | 'thinking';

export interface HeadPose {
  /** Radians: nodding (down is positive), turning, tilting. */
  pitch: number;
  yaw: number;
  roll: number;
}

export interface Frame {
  weights: Record<string, number>;
  head: HeadPose;
}

export interface FrameOptions {
  mood: Mood;
  /** When the mood began, in seconds on the same clock as `t`. */
  moodSince: number;
  reduceMotion: boolean;
  /** True while the buddy is speaking: the mouth belongs to the lip-sync. */
  speaking?: boolean;
}

/** A blink closes in 70 ms and opens in 110 ms. */
const BLINK_CLOSE = 0.07;
const BLINK_OPEN = 0.11;
const BLINK_MIN_GAP = 2;
const BLINK_MAX_GAP = 6;
/** Moods ease in over this long. */
const MOOD_FADE = 0.25;
/** Happy and hmm last this long, then settle back. */
const MOOD_HOLD = 2.4;

/** The morphs the performer may set. */
export const PERFORMANCE_MORPHS = [
  'blinkLeft',
  'blinkRight',
  'gazeLeft',
  'gazeRight',
  'gazeUp',
  'gazeDown',
  'smile',
  'smileMouth',
  'cheekRaise',
  'browLift',
  'browConcern',
  'browFurrow',
  'concernMouth',
  'curiosityMouth',
] as const;

/** mulberry32: a small seeded generator. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export class Performer {
  private readonly random: () => number;
  private readonly blinks: number[] = [];
  private readonly phases: number[];

  constructor(seed = 1) {
    this.random = seededRandom(seed);
    this.phases = Array.from({ length: 6 }, () => this.random() * Math.PI * 2);
    this.blinks.push(0.8 + this.random() * 1.5);
  }

  /** Blink start times up to `t` (and one beyond). */
  private blinksUntil(t: number): readonly number[] {
    let last = this.blinks[this.blinks.length - 1] ?? 0;
    while (last <= t + BLINK_MAX_GAP) {
      last += BLINK_MIN_GAP + this.random() * (BLINK_MAX_GAP - BLINK_MIN_GAP);
      this.blinks.push(last);
    }
    return this.blinks;
  }

  /** How closed the eyes are at `t`, 0–1. */
  blinkAt(t: number): number {
    for (const start of this.blinksUntil(t)) {
      if (start > t) {
        break;
      }
      const into = t - start;
      if (into < BLINK_CLOSE) {
        return smoothstep(into / BLINK_CLOSE);
      }
      if (into < BLINK_CLOSE + BLINK_OPEN) {
        return 1 - smoothstep((into - BLINK_CLOSE) / BLINK_OPEN);
      }
    }
    return 0;
  }

  /** The next time something changes on its own (a blink), for an idle render loop. */
  nextBlinkAfter(t: number): number {
    return this.blinksUntil(t).find((start) => start > t) ?? t + BLINK_MAX_GAP;
  }

  frame(t: number, options: FrameOptions): Frame {
    const weights: Record<string, number> = {};
    for (const morph of PERFORMANCE_MORPHS) {
      weights[morph] = 0;
    }
    const blink = this.blinkAt(t);
    weights['blinkLeft'] = blink;
    weights['blinkRight'] = blink;
    const head: HeadPose = { pitch: 0, yaw: 0, roll: 0 };
    if (options.reduceMotion) {
      return { weights, head };
    }
    const [p0 = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0] = this.phases;
    // Slow drift: sums of slow sines never repeat in an obvious way.
    const drift = (a: number, b: number, phase: number, phase2: number): number =>
      Math.sin(t * a + phase) * 0.6 + Math.sin(t * b + phase2) * 0.4;
    const gazeX = drift(0.37, 0.91, p0, p1) * 0.18;
    const gazeY = drift(0.29, 0.73, p2, p3) * 0.1;
    head.yaw = drift(0.21, 0.53, p4, p5) * 0.05;
    head.pitch = drift(0.17, 0.47, p1, p4) * 0.025;
    head.roll = drift(0.13, 0.41, p3, p0) * 0.02;

    const since = Math.max(0, t - options.moodSince);
    const fadeIn = smoothstep(since / MOOD_FADE);
    const settle = 1 - smoothstep((since - MOOD_HOLD) / 0.6);
    let lookX = gazeX;
    let lookY = gazeY;
    switch (options.mood) {
      case 'listening':
        // Eyes on the learner, small steady nods.
        lookX *= 0.3;
        lookY *= 0.3;
        head.pitch += Math.max(0, Math.sin(since * Math.PI * 1.6)) * 0.05 * fadeIn;
        weights['browLift'] = 0.15 * fadeIn;
        break;
      case 'happy': {
        const amount = fadeIn * settle;
        weights['smile'] = 0.75 * amount;
        weights['cheekRaise'] = 0.45 * amount;
        weights['browLift'] = 0.25 * amount;
        if (!options.speaking) {
          weights['smileMouth'] = 0.5 * amount;
        }
        head.pitch -= 0.03 * amount;
        break;
      }
      case 'hmm': {
        const amount = fadeIn * settle;
        weights['browConcern'] = 0.55 * amount;
        if (!options.speaking) {
          weights['concernMouth'] = 0.35 * amount;
        }
        head.roll += 0.06 * amount;
        lookX *= 0.5;
        break;
      }
      case 'thinking':
        lookY = lookY * 0.3 + 0.45 * fadeIn;
        lookX = lookX * 0.3 + 0.25 * fadeIn;
        weights['browFurrow'] = 0.2 * fadeIn;
        if (!options.speaking) {
          weights['curiosityMouth'] = 0.25 * fadeIn;
        }
        break;
      case 'idle':
        break;
    }
    weights['gazeRight'] = Math.max(0, lookX);
    weights['gazeLeft'] = Math.max(0, -lookX);
    weights['gazeUp'] = Math.max(0, lookY);
    weights['gazeDown'] = Math.max(0, -lookY);
    for (const morph of PERFORMANCE_MORPHS) {
      weights[morph] = Math.min(1, Math.max(0, weights[morph] ?? 0));
    }
    return { weights, head };
  }
}
