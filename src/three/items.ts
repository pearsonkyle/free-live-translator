import * as THREE from 'three';
import type { Outfit, WardrobeItem } from '../content/wardrobe';
import type { Anchors } from './anchors';

/**
 * The study buddy's bust and wardrobe, built from simple shapes (lathe,
 * torus, cylinder, extrude) so they weigh nothing and fit any head through
 * its anchors. Head things (hair, hats, glasses, ears) turn with the head;
 * body things (bust, top, scarf, pin) stay put.
 */

export interface OutfitMeshes {
  head: THREE.Group;
  body: THREE.Group;
}

type Materials = (colour: string, options?: THREE.MeshStandardMaterialParameters) => THREE.Material;

function materialMaker(): Materials {
  const made = new Map<string, THREE.Material>();
  return (colour, options = {}) => {
    const key = `${colour}:${JSON.stringify(options)}`;
    let found = made.get(key);
    if (!found) {
      found = new THREE.MeshStandardMaterial({
        color: colour,
        roughness: 0.8,
        metalness: 0,
        ...options,
      });
      made.set(key, found);
    }
    return found;
  };
}

function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  at: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const out = new THREE.Mesh(geometry, material);
  out.position.set(at[0], at[1], at[2]);
  return out;
}

const darker = (colour: string, amount = 0.25): string =>
  `#${new THREE.Color(colour).lerp(new THREE.Color('#000000'), amount).getHexString()}`;

/**
 * The bust's outline as (radius, height) pairs in head widths and heights,
 * from the neck base: a neck that widens into the shoulders. `NECKLINE` is
 * where skin ends and clothes begin.
 */
const PROFILE: readonly (readonly [number, number])[] = [
  // The neck reaches up under the jaw, where the head's own skin is cut away.
  [0.25, 0.275],
  [0.29, 0.245],
  [0.29, 0.03],
  [0.33, -0.01],
  [0.42, -0.045],
  [0.62, -0.08],
  [0.9, -0.13],
  [1.06, -0.2],
  [1.12, -0.32],
  [1.04, -0.46],
  [0, -0.46],
];
/** How far the neck leans forward for each unit it rises. */
const NECK_LEAN = 0.45;
const NECKLINE = -0.02;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** The neck is round (a little deeper than wide); the shoulders are flat front to back. */
function depthScale(dy: number): number {
  return 1.11 + (0.55 - 1.11) * smooth((0.02 - dy) / 0.12);
}

/** The neck's forward lean at a height, in world units. */
const leanAt = (anchors: Anchors, dy: number): number =>
  NECK_LEAN * Math.max(0, dy) * anchors.height;

/** The bust's radius (in head widths) at a height from the neck base (in head heights). */
function radiusAt(dy: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1] ?? [0, 0];
    const [r1, y1] = PROFILE[i] ?? [0, 0];
    if (dy <= y0 && dy >= y1 && y0 !== y1) {
      return r0 + ((r1 - r0) * (y0 - dy)) / (y0 - y1);
    }
  }
  return dy > 0 ? (PROFILE[0]?.[0] ?? 0) : 0;
}

/** A lathe from part of the profile, squashed front to back by height. */
function latheBetween(anchors: Anchors, from: number, to: number): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const add = (r: number, dy: number): void => {
    points.push(new THREE.Vector2(r * anchors.width, dy * anchors.height));
  };
  add(radiusAt(from), from);
  for (const [r, dy] of PROFILE) {
    if (dy < from && dy > to) {
      add(r, dy);
    }
  }
  add(radiusAt(to), to);
  if (to <= (PROFILE[PROFILE.length - 1]?.[1] ?? 0)) {
    add(0, to);
  }
  const geometry = new THREE.LatheGeometry(points, 48);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const dy = position.getY(i) / anchors.height;
    position.setZ(i, position.getZ(i) * depthScale(dy) + leanAt(anchors, dy));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The neck and shoulders: skin down to the neckline, then the top's colour. */
function bust(anchors: Anchors, colour: string, skin: string, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const base = anchors.neck.base;
  const neck = mesh(
    latheBetween(anchors, PROFILE[0]?.[1] ?? 0, NECKLINE),
    materials(skin, { side: THREE.DoubleSide, roughness: 0.9 }),
    base,
  );
  neck.name = 'neck';
  group.add(neck);
  const shoulders = mesh(
    latheBetween(anchors, NECKLINE, PROFILE[PROFILE.length - 1]?.[1] ?? -0.46),
    materials(colour, { side: THREE.DoubleSide }),
    base,
  );
  shoulders.name = 'shoulders';
  group.add(shoulders);
  return group;
}

/** A flat shape from points, given a little thickness. */
function plate(
  points: readonly (readonly [number, number])[],
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px, py)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

/** A point on the front of the bust, `drop` head heights below the neck base and `offsetX` to the side. */
export function chest(anchors: Anchors, drop: number, offsetX: number): [number, number, number] {
  const [x, y, z] = anchors.neck.base;
  const radius = radiusAt(-drop) * anchors.width;
  const across = Math.min(1, Math.abs(offsetX) / Math.max(radius, 1e-6));
  const front = depthScale(-drop) * radius * Math.sqrt(1 - across * across);
  return [x + offsetX, y - drop * anchors.height, z + front + leanAt(anchors, -drop)];
}

/** A ring around the neck or bust at a height: where it goes and how to squash it to fit. */
function ringAt(
  anchors: Anchors,
  dy: number,
  grow = 1,
): { at: [number, number, number]; radius: number; depth: number } {
  const [x, y, z] = anchors.neck.base;
  return {
    at: [x, y + dy * anchors.height, z + leanAt(anchors, dy)],
    radius: radiusAt(dy) * anchors.width * grow,
    depth: depthScale(dy),
  };
}

function top(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const w = anchors.width;
  const h = anchors.height;
  const [x, y, z] = anchors.neck.base;
  const colour = item.colour ?? '#3b7cf6';
  const r = anchors.neck.radius;
  switch (item.id) {
    case 'top-tee': {
      const ring = ringAt(anchors, NECKLINE, 1.0);
      const rim = mesh(
        new THREE.TorusGeometry(ring.radius, w * 0.014, 8, 48),
        materials(darker(colour)),
        ring.at,
      );
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1, ring.depth, 1);
      group.add(rim);
      break;
    }
    case 'top-hoodie': {
      const hood = mesh(
        new THREE.TorusGeometry(r * 1.38, r * 0.38, 12, 40, Math.PI * 1.3),
        materials(darker(colour, 0.12)),
        [x, y - h * 0.01, z - r * 0.15],
      );
      hood.rotation.set(Math.PI / 2, 0, Math.PI * 0.85 - Math.PI);
      hood.scale.set(1, 0.75, 1);
      group.add(hood);
      for (const side of [-1, 1]) {
        const string = mesh(
          new THREE.CylinderGeometry(w * 0.006, w * 0.006, h * 0.16, 6),
          materials('#f4f1ea'),
          chest(anchors, 0.13, side * w * 0.12),
        );
        string.position.z += w * 0.01;
        group.add(string);
      }
      break;
    }
    case 'top-shirt':
    case 'top-blazer': {
      const shirt = item.id === 'top-shirt' ? colour : '#f4f1ea';
      for (const side of [-1, 1]) {
        const collar = mesh(
          plate(
            [
              [0, 0],
              [side * w * 0.16, -h * 0.02],
              [side * w * 0.04, -h * 0.11],
            ],
            w * 0.012,
          ),
          materials(darker(shirt, 0.06)),
          chest(anchors, 0.005, side * r * 0.45),
        );
        collar.rotation.x = -0.35;
        group.add(collar);
      }
      if (item.id === 'top-blazer') {
        const front = chest(anchors, 0.02, 0);
        const v = mesh(
          plate(
            [
              [-w * 0.13, 0],
              [w * 0.13, 0],
              [0, -h * 0.34],
            ],
            w * 0.006,
          ),
          materials(shirt),
          [front[0], front[1], front[2] - w * 0.004],
        );
        v.rotation.x = -0.32;
        group.add(v);
        for (const side of [-1, 1]) {
          const lapel = mesh(
            plate(
              [
                [side * w * 0.12, 0],
                [side * w * 0.22, -h * 0.02],
                [side * w * 0.07, -h * 0.36],
                [side * w * 0.01, -h * 0.34],
              ],
              w * 0.014,
            ),
            materials(darker(colour, 0.15)),
            [front[0], front[1], front[2] + w * 0.002],
          );
          lapel.rotation.x = -0.3;
          group.add(lapel);
        }
        const tie = mesh(
          plate(
            [
              [-w * 0.025, 0],
              [w * 0.025, 0],
              [w * 0.04, -h * 0.26],
              [0, -h * 0.3],
              [-w * 0.04, -h * 0.26],
            ],
            w * 0.012,
          ),
          materials('#c0392b'),
          [front[0], front[1] - h * 0.01, front[2] + w * 0.006],
        );
        tie.rotation.x = -0.3;
        group.add(tie);
      } else {
        for (let i = 0; i < 3; i++) {
          group.add(
            mesh(
              new THREE.SphereGeometry(w * 0.012, 8, 6),
              materials(darker(shirt, 0.3)),
              chest(anchors, 0.12 + i * 0.09, 0),
            ),
          );
        }
      }
      break;
    }
    case 'top-mandarin':
    case 'top-qipao': {
      const ring = ringAt(anchors, 0.05, 1.06);
      const band = mesh(
        new THREE.CylinderGeometry(ring.radius, ring.radius * 1.04, h * 0.1, 40, 1, true),
        materials(darker(colour, 0.1), { side: THREE.DoubleSide }),
        ring.at,
      );
      band.scale.set(1, 1, ring.depth);
      group.add(band);
      const knots: [number, number][] =
        item.id === 'top-mandarin'
          ? [
              [0.03, 0],
              [0.12, 0],
              [0.21, 0],
              [0.3, 0],
            ]
          : [
              [0.03, 0.02],
              [0.08, 0.1],
              [0.12, 0.18],
            ];
      for (const [drop, offset] of knots) {
        group.add(
          mesh(
            new THREE.SphereGeometry(w * 0.016, 10, 8),
            materials('#e8c15a', { metalness: 0.4, roughness: 0.4 }),
            chest(anchors, drop, offset * w),
          ),
        );
      }
      if (item.id === 'top-qipao') {
        const points = [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const [px, py, pz] = chest(anchors, 0.02 + t * 0.14, t * w * 0.24);
          return new THREE.Vector3(px, py, pz + w * 0.004);
        });
        group.add(
          mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, w * 0.006, 6),
            materials('#e8c15a'),
          ),
        );
      }
      break;
    }
    default:
      break;
  }
  return group;
}

/** Part of a sphere around the skull: hat crowns. */
function skullCap(
  anchors: Anchors,
  scale: number,
  thetaLength: number,
  tilt: number,
  material: THREE.Material,
): THREE.Mesh {
  const { centre, radius } = anchors.skull;
  const cap = mesh(
    new THREE.SphereGeometry(radius * scale, 40, 20, 0, Math.PI * 2, 0, thetaLength),
    material,
    centre,
  );
  cap.rotation.x = tilt;
  return cap;
}

/** How far round from the front the face is left bare, in radians either side. */
const FACE_OPENING = 0.95;

/**
 * Hair as a shell around the skull: a crown down to the hairline, then
 * sides and back further down with the face left open, and for longer hair
 * a skirt that falls to `fallTo` (head heights above the chin line).
 */
function hairShell(
  anchors: Anchors,
  material: THREE.Material,
  options: { hairline: number; sides: number; fallTo?: number },
): THREE.Group {
  const group = new THREE.Group();
  const { centre, radius } = anchors.skull;
  const r = radius * 1.05;
  group.add(
    mesh(
      new THREE.SphereGeometry(r, 40, 12, 0, Math.PI * 2, 0, options.hairline),
      material,
      centre,
    ),
  );
  // three's sphere faces +z (the face) at phi = π/2.
  group.add(
    mesh(
      new THREE.SphereGeometry(
        r,
        40,
        12,
        Math.PI / 2 + FACE_OPENING,
        Math.PI * 2 - FACE_OPENING * 2,
        options.hairline,
        options.sides - options.hairline,
      ),
      material,
      centre,
    ),
  );
  if (options.fallTo !== undefined) {
    const top = centre[1] + r * Math.cos(options.sides);
    const bottom = anchors.chinY + options.fallTo * anchors.height;
    const ring = r * Math.sin(options.sides);
    const length = Math.max(0.001, top - bottom);
    // A cylinder faces +z at theta = 0.
    group.add(
      mesh(
        new THREE.CylinderGeometry(
          ring,
          ring * 1.06,
          length,
          40,
          1,
          true,
          FACE_OPENING,
          Math.PI * 2 - FACE_OPENING * 2,
        ),
        material,
        [centre[0], top - length / 2, centre[2] - r * 0.04],
      ),
    );
  }
  return group;
}

function hair(
  item: WardrobeItem,
  outfit: Outfit,
  anchors: Anchors,
  materials: Materials,
): THREE.Group {
  const material = materials(outfit.hair, { roughness: 0.95, side: THREE.DoubleSide });
  const { centre, radius } = anchors.skull;
  switch (item.id) {
    case 'hair-bob':
      return hairShell(anchors, material, { hairline: 0.95, sides: Math.PI * 0.55, fallTo: 0.05 });
    case 'hair-bun': {
      const group = hairShell(anchors, material, { hairline: 0.98, sides: Math.PI * 0.56 });
      group.add(
        mesh(new THREE.SphereGeometry(radius * 0.36, 24, 16), material, [
          centre[0],
          centre[1] + radius * 0.9,
          centre[2] - radius * 0.5,
        ]),
      );
      return group;
    }
    default:
      return hairShell(anchors, material, { hairline: 1.0, sides: Math.PI * 0.53 });
  }
}

function hat(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const colour = item.colour ?? '#ff9d00';
  const { centre, radius } = anchors.skull;
  const rimY = centre[1] + radius * 0.18;
  switch (item.id) {
    case 'hat-beanie': {
      group.add(
        skullCap(anchors, 1.1, Math.PI * 0.44, -0.18, materials(colour, { roughness: 0.95 })),
      );
      const cuff = mesh(
        new THREE.TorusGeometry(radius * 1.06, radius * 0.12, 10, 48),
        materials(darker(colour, 0.12)),
        [centre[0], rimY, centre[2] - radius * 0.03],
      );
      cuff.rotation.x = Math.PI / 2 - 0.18;
      group.add(cuff);
      group.add(
        mesh(new THREE.SphereGeometry(radius * 0.18, 14, 10), materials(darker(colour, 0.12)), [
          centre[0],
          centre[1] + radius * 1.12,
          centre[2] - radius * 0.1,
        ]),
      );
      break;
    }
    case 'hat-cap': {
      group.add(skullCap(anchors, 1.08, Math.PI * 0.42, -0.12, materials(colour)));
      // The peak: a half disc out over the forehead, dipping a little.
      const visor = mesh(
        new THREE.CylinderGeometry(
          radius * 0.78,
          radius * 0.78,
          radius * 0.05,
          32,
          1,
          false,
          -Math.PI / 2,
          Math.PI,
        ),
        materials(darker(colour, 0.15)),
        [centre[0], centre[1] + radius * 0.4, centre[2] + radius * 0.92],
      );
      visor.rotation.x = 0.22;
      visor.scale.set(1, 1, 0.95);
      group.add(visor);
      break;
    }
    case 'hat-straw': {
      const straw = materials(colour, { roughness: 1 });
      const crown = mesh(
        new THREE.CylinderGeometry(radius * 0.8, radius * 0.95, radius * 0.6, 40),
        straw,
        [centre[0], rimY + radius * 0.5, centre[2] - radius * 0.05],
      );
      crown.rotation.x = -0.12;
      group.add(crown);
      const brim = mesh(
        new THREE.CylinderGeometry(radius * 2, radius * 2, radius * 0.03, 48),
        straw,
        [centre[0], rimY + radius * 0.22, centre[2]],
      );
      brim.rotation.x = -0.12;
      group.add(brim);
      const band = mesh(
        new THREE.CylinderGeometry(radius * 0.955, radius * 0.97, radius * 0.14, 40, 1, true),
        materials('#b23a35', { side: THREE.DoubleSide }),
        [centre[0], rimY + radius * 0.3, centre[2] - radius * 0.04],
      );
      band.rotation.x = -0.12;
      group.add(band);
      break;
    }
    case 'hat-grad': {
      group.add(skullCap(anchors, 1.07, Math.PI * 0.4, -0.1, materials(colour)));
      const board = mesh(
        new THREE.BoxGeometry(radius * 2.3, radius * 0.06, radius * 2.3),
        materials(colour),
        [centre[0], centre[1] + radius * 1.04, centre[2]],
      );
      board.rotation.y = Math.PI / 4;
      group.add(board);
      const tassel = mesh(
        new THREE.CylinderGeometry(radius * 0.025, radius * 0.06, radius * 0.6, 8),
        materials('#e8c15a'),
        [centre[0] + radius * 1.05, centre[1] + radius * 0.72, centre[2] + radius * 0.4],
      );
      group.add(tassel);
      break;
    }
    default:
      break;
  }
  return group;
}

function glasses(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const frame = materials(item.colour ?? '#232323', { roughness: 0.4, metalness: 0.2 });
  const { left, right, lensZ, lensRadius } = anchors.eyes;
  const tube = lensRadius * 0.1;
  const square = item.id === 'glasses-square';
  for (const eye of [left, right]) {
    const ring = mesh(
      new THREE.TorusGeometry(lensRadius * (square ? 1.25 : 1), tube, 8, square ? 4 : 32),
      frame,
      [eye[0], eye[1], lensZ],
    );
    if (square) {
      ring.rotation.z = Math.PI / 4;
      ring.scale.set(1.08, 0.86, 1);
    }
    group.add(ring);
    if (item.id === 'glasses-sun') {
      group.add(
        mesh(
          new THREE.CircleGeometry(lensRadius, 32),
          materials('#14161c', {
            transparent: true,
            opacity: 0.82,
            roughness: 0.2,
            side: THREE.DoubleSide,
          }),
          [eye[0], eye[1], lensZ - tube * 0.2],
        ),
      );
    }
  }
  const gap = right[0] - left[0] - lensRadius * 2;
  const bridge = mesh(
    new THREE.CylinderGeometry(tube, tube, Math.max(gap, lensRadius * 0.3), 6),
    frame,
    [anchors.noseBridge[0], left[1] + lensRadius * 0.25, lensZ],
  );
  bridge.rotation.z = Math.PI / 2;
  group.add(bridge);
  for (const [eye, ear, side] of [
    [left, anchors.ears.left, -1],
    [right, anchors.ears.right, 1],
  ] as const) {
    const start = new THREE.Vector3(
      eye[0] + side * lensRadius * 1.05,
      eye[1] + lensRadius * 0.2,
      lensZ,
    );
    const end = new THREE.Vector3(
      ear[0] - side * anchors.width * 0.02,
      ear[1] + lensRadius * 0.4,
      ear[2],
    );
    const length = start.distanceTo(end);
    const arm = mesh(new THREE.CylinderGeometry(tube * 0.8, tube * 0.8, length, 6), frame);
    arm.position.copy(start.clone().add(end).multiplyScalar(0.5));
    arm.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.clone().sub(start).normalize(),
    );
    group.add(arm);
  }
  return group;
}

function ears(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const colour = item.colour ?? '#ef3e36';
  const { left, right } = anchors.ears;
  if (item.id === 'ears-headphones') {
    const span = (right[0] - left[0]) / 2 + anchors.width * 0.06;
    const rise = anchors.crown[1] + anchors.width * 0.06 - left[1];
    const band = mesh(
      new THREE.TorusGeometry(span, anchors.width * 0.035, 10, 48, Math.PI),
      materials(darker(colour, 0.2)),
      [(left[0] + right[0]) / 2, left[1], left[2]],
    );
    band.scale.set(1, rise / span, 1);
    group.add(band);
    for (const [ear, side] of [
      [left, -1],
      [right, 1],
    ] as const) {
      const cup = mesh(
        new THREE.CylinderGeometry(
          anchors.width * 0.17,
          anchors.width * 0.17,
          anchors.width * 0.1,
          28,
        ),
        materials(colour),
        [ear[0] + side * anchors.width * 0.06, ear[1], ear[2]],
      );
      cup.rotation.z = Math.PI / 2;
      group.add(cup);
    }
  } else {
    for (const ear of [left, right]) {
      const hoop = mesh(
        new THREE.TorusGeometry(anchors.width * 0.045, anchors.width * 0.008, 8, 24),
        materials(colour, { metalness: 0.6, roughness: 0.3 }),
        [ear[0], ear[1] - anchors.height * 0.13, ear[2] + anchors.width * 0.05],
      );
      hoop.rotation.y = Math.PI / 2;
      group.add(hoop);
    }
  }
  return group;
}

function neckItem(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const colour = item.colour ?? '#8e5bd0';
  const [x, y, z] = anchors.neck.base;
  const r = anchors.neck.radius;
  const wrap = mesh(
    new THREE.TorusGeometry(r * 1.3, r * 0.38, 12, 40),
    materials(colour, { roughness: 1 }),
    [x, y + anchors.height * 0.02, z],
  );
  wrap.rotation.x = Math.PI / 2;
  wrap.scale.set(1, 0.78, 1);
  group.add(wrap);
  const tail = mesh(
    new THREE.BoxGeometry(r * 0.75, anchors.height * 0.3, r * 0.22),
    materials(darker(colour, 0.1), { roughness: 1 }),
    chest(anchors, 0.15, -r * 0.7),
  );
  tail.position.z += r * 0.3;
  tail.rotation.z = 0.12;
  group.add(tail);
  return group;
}

function pin(item: WardrobeItem, anchors: Anchors, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const w = anchors.width;
  const at = chest(anchors, 0.24, -w * 0.42);
  const handle = mesh(
    new THREE.CylinderGeometry(w * 0.012, w * 0.012, w * 0.22, 8),
    materials('#9a6b2f'),
    at,
  );
  handle.rotation.z = -0.7;
  group.add(handle);
  const tip = mesh(
    new THREE.ConeGeometry(w * 0.02, w * 0.07, 10),
    materials(item.colour ?? '#232323'),
    [at[0] + w * 0.085, at[1] - w * 0.095, at[2]],
  );
  tip.rotation.z = Math.PI - 0.7;
  group.add(tip);
  return group;
}

/** Everything the buddy wears, as two groups: one that turns with the head and one that does not. */
export function buildOutfit(
  outfit: Outfit,
  anchors: Anchors,
  itemOf: (id: string) => WardrobeItem | undefined,
): OutfitMeshes {
  const materials = materialMaker();
  const head = new THREE.Group();
  const body = new THREE.Group();
  head.name = 'outfit-head';
  body.name = 'outfit-body';
  const worn = (slot: keyof Outfit['items']): WardrobeItem | undefined => {
    const id = outfit.items[slot];
    return id === undefined ? undefined : itemOf(id);
  };
  const topItem = worn('top');
  body.add(bust(anchors, topItem?.colour ?? '#8a8f99', outfit.skin, materials));
  if (topItem) {
    body.add(top(topItem, anchors, materials));
  }
  const hairItem = worn('hair');
  const hatItem = worn('hat');
  // Under a hat, only a little hair shows.
  if (hairItem) {
    head.add(
      hair(
        hatItem && hairItem.id !== 'hair-bob' ? { ...hairItem, id: 'hair-short' } : hairItem,
        outfit,
        anchors,
        materials,
      ),
    );
  }
  if (hatItem) {
    head.add(hat(hatItem, anchors, materials));
  }
  const glassesItem = worn('glasses');
  if (glassesItem) {
    head.add(glasses(glassesItem, anchors, materials));
  }
  const earsItem = worn('ears');
  if (earsItem) {
    head.add(ears(earsItem, anchors, materials));
  }
  const neckWear = worn('neck');
  if (neckWear) {
    body.add(neckItem(neckWear, anchors, materials));
  }
  const pinItem = worn('pin');
  if (pinItem) {
    body.add(pin(pinItem, anchors, materials));
  }
  return { head, body };
}

/** Frees the geometry and materials of a group (materials may be shared, so each is freed once). */
export function disposeGroup(group: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const found = object as THREE.Mesh;
      found.geometry.dispose();
      const material = found.material;
      for (const one of Array.isArray(material) ? material : [material]) {
        materials.add(one);
      }
    }
  });
  for (const material of materials) {
    material.dispose();
  }
}
