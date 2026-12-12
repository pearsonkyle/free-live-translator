import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SLOTS, type Outfit } from '../../src/content/wardrobe';
import { DEFAULT_OUTFIT, WARDROBE, itemOf } from '../../src/features/buddy/buddyData';
import { framing, headAnchors, headPivot, type Box } from '../../src/three/anchors';
import { buildOutfit, chest, disposeGroup } from '../../src/three/items';

// The GNM head's measured bounds (world units, after its node transform).
const SKIN: Box = { min: [-0.0982, 0.0964, -0.0911], max: [0.0982, 0.4161, 0.1565] };
const SCLERA: Box = { min: [-0.047, 0.2873, 0.0914], max: [0.047, 0.319, 0.114] };
const anchors = headAnchors(SKIN, SCLERA);

function worldBox(object: THREE.Object3D): THREE.Box3 {
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object);
}

describe('head anchors', () => {
  it('puts the eyes where the GNM eyes are', () => {
    expect(anchors.eyes.left[0]).toBeCloseTo(-0.031, 2);
    expect(anchors.eyes.right[0]).toBeCloseTo(0.031, 2);
    expect(anchors.eyes.left[1]).toBeCloseTo(0.303, 2);
    // Glasses sit in front of the eyeballs.
    expect(anchors.eyes.lensZ).toBeGreaterThan(SCLERA.max[2]);
  });

  it('finds the crown, the skull, the ears and the neck', () => {
    expect(anchors.crown[1]).toBeCloseTo(0.4161, 4);
    expect(anchors.skull.centre[1]).toBeLessThan(anchors.crown[1]);
    expect(anchors.skull.centre[1] + anchors.skull.radius).toBeCloseTo(anchors.crown[1], 4);
    expect(anchors.ears.left[0]).toBeLessThan(anchors.eyes.left[0]);
    expect(anchors.ears.right[0]).toBeGreaterThan(anchors.eyes.right[0]);
    expect(anchors.neck.base[1]).toBe(SKIN.min[1]);
    expect(anchors.chinY).toBeGreaterThan(anchors.neck.base[1]);
    expect(anchors.chinY).toBeLessThan(anchors.eyes.left[1]);
    // The neck cut sits below the chin.
    expect(anchors.neckCut.y).toBeLessThan(anchors.chinY);
  });

  it('turns the head around a point inside the neck', () => {
    const pivot = headPivot(anchors);
    expect(pivot[1]).toBeGreaterThan(anchors.neck.base[1]);
    expect(pivot[1]).toBeLessThan(anchors.chinY);
  });

  it('frames head and shoulders, standing further back on narrow screens', () => {
    const wide = framing(anchors, 28, 1.6);
    const narrow = framing(anchors, 28, 0.5);
    expect(wide.distance).toBeGreaterThan(0.5);
    expect(narrow.distance).toBeGreaterThan(wide.distance);
    expect(wide.target[1]).toBeGreaterThan(anchors.neck.base[1]);
    expect(wide.target[1]).toBeLessThan(anchors.crown[1]);
  });

  it('works for any head: anchors scale with the boxes', () => {
    const scale = (box: Box, by: number): Box => ({
      min: box.min.map((v) => v * by) as unknown as Box['min'],
      max: box.max.map((v) => v * by) as unknown as Box['max'],
    });
    const big = headAnchors(scale(SKIN, 2), scale(SCLERA, 2));
    expect(big.eyes.right[0]).toBeCloseTo(anchors.eyes.right[0] * 2, 6);
    expect(big.skull.radius).toBeCloseTo(anchors.skull.radius * 2, 6);
  });
});

describe('wardrobe geometry', () => {
  const wear = (id: string): Outfit => {
    const item = itemOf(id);
    if (!item) {
      throw new Error(id);
    }
    return { ...DEFAULT_OUTFIT, items: { [item.slot]: id } };
  };

  it('builds a bust under the head even with nothing on', () => {
    const { head, body } = buildOutfit({ ...DEFAULT_OUTFIT, items: {} }, anchors, itemOf);
    expect(head.children).toHaveLength(0);
    const box = worldBox(body);
    // The neck tucks up inside the jaw, but no further.
    expect(box.max.y).toBeLessThan(anchors.chinY + anchors.height * 0.05);
    expect(box.max.y).toBeGreaterThan(anchors.neckCut.y);
    expect(box.max.x - box.min.x).toBeGreaterThan(anchors.width * 1.5);
    disposeGroup(body);
  });

  it.each(WARDROBE.items.filter((item) => item.slot !== 'backdrop').map((item) => item.id))(
    '%s builds something and sits where it belongs',
    (id) => {
      const item = itemOf(id);
      expect(item).toBeDefined();
      const { head, body } = buildOutfit(wear(id), anchors, itemOf);
      const group = ['hair', 'hat', 'glasses', 'ears'].includes(item?.slot ?? '') ? head : body;
      // The bust is always there; the item adds to one of the groups.
      const parts = group === body ? body.children.slice(1) : head.children;
      expect(parts.length).toBeGreaterThan(0);
      const box = worldBox(new THREE.Group().add(...parts.map((part) => part.clone())));
      expect(box.isEmpty()).toBe(false);
      switch (item?.slot) {
        case 'hat':
        case 'hair':
          expect(box.max.y).toBeGreaterThan(anchors.crown[1]);
          break;
        case 'glasses':
          expect(box.max.z).toBeGreaterThan(SCLERA.max[2]);
          expect(box.min.y).toBeLessThan(anchors.eyes.left[1]);
          expect(box.max.y).toBeGreaterThan(anchors.eyes.left[1]);
          break;
        case 'ears':
          expect(box.min.x).toBeLessThan(anchors.eyes.left[0]);
          expect(box.max.x).toBeGreaterThan(anchors.eyes.right[0]);
          break;
        default:
          // Tops, scarves and pins stay below the chin.
          expect(box.max.y).toBeLessThan(anchors.chinY);
      }
      disposeGroup(head);
      disposeGroup(body);
    },
  );

  it('covers every slot but the backdrop with at least one item', () => {
    const slots = new Set(WARDROBE.items.map((item) => item.slot));
    for (const slot of SLOTS) {
      expect(slots.has(slot)).toBe(true);
    }
  });

  it('puts chest points on the front of the bust', () => {
    const middle = chest(anchors, 0.2, 0);
    const side = chest(anchors, 0.2, anchors.width * 0.5);
    expect(middle[2]).toBeGreaterThan(anchors.neck.base[2]);
    expect(side[2]).toBeLessThan(middle[2]);
    expect(middle[1]).toBeLessThan(anchors.neck.base[1]);
  });
});
