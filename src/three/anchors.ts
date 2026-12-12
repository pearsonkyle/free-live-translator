/**
 * Where clothes and accessories go on the study buddy's head, worked out from
 * the bounding boxes of its skin and eyes, so they fit whatever head is
 * loaded. Pure numbers, no three.js, so it is easy to test.
 */

export type Vec3 = readonly [number, number, number];

export interface Box {
  min: Vec3;
  max: Vec3;
}

export interface Anchors {
  /** Top of the head. */
  crown: Vec3;
  /** Centre and radius of a sphere that fits the skull, for hats and hair. */
  skull: { centre: Vec3; radius: number };
  /** Eye centres (left of the viewer first) and the plane glasses sit in. */
  eyes: { left: Vec3; right: Vec3; lensZ: number; lensRadius: number };
  noseBridge: Vec3;
  /** Where the ears are (left of the viewer first). */
  ears: { left: Vec3; right: Vec3 };
  /** The base of the neck, where the head turns and the bust begins. */
  neck: { base: Vec3; radius: number };
  /** Below this the bust's neck takes over: skin hides where y < y − slope × max(0, z − frontZ). */
  neckCut: { y: number; frontZ: number; slope: number };
  chinY: number;
  width: number;
  height: number;
}

const mid = (a: number, b: number): number => (a + b) / 2;

/**
 * Anchors from the skin's box (head and neck) and the box around both
 * eyeballs. Ratios are taken from the GNM population-mean head.
 */
export function headAnchors(skin: Box, eyes: Box): Anchors {
  const width = skin.max[0] - skin.min[0];
  const height = skin.max[1] - skin.min[1];
  const depth = skin.max[2] - skin.min[2];
  const cx = mid(skin.min[0], skin.max[0]);
  const eyeY = mid(eyes.min[1], eyes.max[1]);
  const eyeZ = mid(eyes.min[2], eyes.max[2]);
  const eyeSpan = eyes.max[0] - eyes.min[0];
  // Each eyeball is about a third of the box around both.
  const eyeRadius = eyeSpan / 6;
  const eyeOffset = eyeSpan / 2 - eyeRadius;
  const radius = width * 0.51;
  const crownY = skin.max[1];
  // The skull's centre sits behind the eyes, at about two fifths of the depth.
  const skullZ = skin.min[2] + depth * 0.42;
  return {
    crown: [cx, crownY, skullZ],
    skull: { centre: [cx, crownY - radius, skullZ], radius },
    eyes: {
      left: [cx - eyeOffset, eyeY, eyeZ],
      right: [cx + eyeOffset, eyeY, eyeZ],
      lensZ: eyes.max[2] + depth * 0.09,
      lensRadius: eyeRadius * 1.45,
    },
    noseBridge: [cx, eyeY - eyeRadius * 0.2, eyes.max[2] + depth * 0.07],
    ears: {
      left: [skin.min[0] + width * 0.04, eyeY - height * 0.05, skin.min[2] + depth * 0.36],
      right: [skin.max[0] - width * 0.04, eyeY - height * 0.05, skin.min[2] + depth * 0.36],
    },
    // The neck leans forward as it rises; its base sits a little behind the middle.
    neck: { base: [cx, skin.min[1], skin.min[2] + depth * 0.255], radius: width * 0.29 },
    // The head's skin is hidden below this line (its own neck is cut raggedly):
    // level at the back, dropping under the jaw towards the front.
    neckCut: { y: skin.min[1] + height * 0.25, frontZ: skin.min[2] + depth * 0.49, slope: 0.53 },
    chinY: skin.min[1] + height * 0.27,
    width,
    height,
  };
}

/** The point the head turns around: inside the neck, a little above its base. */
export function headPivot(anchors: Anchors): Vec3 {
  const [x, y, z] = anchors.neck.base;
  return [x, y + anchors.height * 0.15, z];
}

/** Camera framing for head and shoulders: what to look at and how far away to stand. */
export function framing(
  anchors: Anchors,
  fovDegrees: number,
  aspect: number,
): { target: Vec3; distance: number } {
  // Show from the shoulders (a third of a head below the neck) to just above the crown.
  const top = anchors.crown[1] + anchors.height * 0.12;
  const bottom = anchors.neck.base[1] - anchors.height * 0.3;
  const tall = top - bottom;
  const wide = anchors.width * 2.6;
  const half = Math.tan((fovDegrees * Math.PI) / 360);
  const distance = Math.max(tall / 2 / half, wide / 2 / (half * Math.max(0.2, aspect)));
  return { target: [anchors.crown[0], mid(top, bottom), anchors.skull.centre[2]], distance };
}
