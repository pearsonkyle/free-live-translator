import { z } from 'zod';

/**
 * The study buddy's wardrobe (content/wardrobe.json): items by slot, each
 * free from the start or earned by a fixed rule. There are no purchases and
 * no random drops.
 */

export const SLOTS = ['hair', 'top', 'hat', 'glasses', 'ears', 'neck', 'pin', 'backdrop'] as const;
export type Slot = (typeof SLOTS)[number];

const colour = z.string().regex(/^#[0-9a-f]{6}$/i);
const text = z.string().trim().min(1);

export const ruleSchema = z.discriminatedUnion('kind', [
  /** Every lesson of a unit done. */
  z.object({ kind: z.literal('unit'), unit: text }),
  /** Every unit of a level done (all), or any one of them. */
  z.object({ kind: z.literal('level'), level: text, all: z.boolean() }),
  /** A readiness test passed. */
  z.object({ kind: z.literal('test'), test: text }),
  /** The latest `count` tone syllables heard, at least `share` of them right. */
  z.object({
    kind: z.literal('tones'),
    count: z.number().int().positive(),
    share: z.number().min(0).max(1),
  }),
  /** `count` characters written with a best score of at least `score`. */
  z.object({ kind: z.literal('writing'), count: z.number().int().positive(), score: z.number() }),
  /** A streak this long, at any time. */
  z.object({ kind: z.literal('streak'), days: z.number().int().positive() }),
  /** A given Talk scenario finished, or this many of them. */
  z.object({
    kind: z.literal('talk'),
    scenario: text.optional(),
    count: z.number().int().positive().optional(),
  }),
  /** This many cards reviewed. */
  z.object({ kind: z.literal('reviews'), count: z.number().int().positive() }),
]);
export type UnlockRule = z.infer<typeof ruleSchema>;

const itemSchema = z
  .object({
    id: z.string().regex(/^[a-z]+-[a-z]+$/),
    slot: z.enum(SLOTS),
    name: z.object({ en: text, 'zh-Hans': text, 'zh-Hant': text }),
    colour: colour.optional(),
    starter: z.boolean().default(false),
    unlock: ruleSchema.optional(),
  })
  .refine((item) => item.starter !== (item.unlock !== undefined), {
    error: 'an item is either a starter or has an unlock rule',
  });
export type WardrobeItem = z.infer<typeof itemSchema>;

export const wardrobeSchema = z
  .object({
    skins: z.array(colour).min(1),
    eyes: z.array(colour).min(1),
    hairColours: z.array(colour).min(1),
    items: z.array(itemSchema).min(1),
  })
  .superRefine((wardrobe, ctx) => {
    const seen = new Set<string>();
    for (const item of wardrobe.items) {
      if (seen.has(item.id)) {
        ctx.addIssue({ code: 'custom', message: `duplicate item ${item.id}` });
      }
      seen.add(item.id);
      if (!item.id.startsWith(`${item.slot}-`)) {
        ctx.addIssue({ code: 'custom', message: `${item.id} is not named after its slot` });
      }
    }
  });
export type Wardrobe = z.infer<typeof wardrobeSchema>;

/** What the buddy wears: an item per slot (or none), and its colours. */
export const outfitSchema = z.object({
  items: z.partialRecord(z.enum(SLOTS), z.string()),
  skin: colour,
  eyes: colour,
  hair: colour,
});
export type Outfit = z.infer<typeof outfitSchema>;
