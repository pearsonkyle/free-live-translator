import { z } from 'zod';

/**
 * Achievements (content/achievements.json): each one earned by a fixed rule
 * over the learner's own progress. They are worked out every time, never
 * stored as events, so they come back with a backup and agree on every
 * device. Nothing is random and nothing is bought.
 */

export const ACHIEVEMENT_GROUPS = ['course', 'words', 'skills', 'habits'] as const;
export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number];

/** The pictures a badge can show (drawn in src/features/achievements/BadgeIcon.tsx). */
export const BADGE_ICONS = [
  'sprout',
  'book',
  'mountain',
  'cap',
  'lantern',
  'leaf',
  'tree',
  'forest',
  'hanzi',
  'ear',
  'brush',
  'cards',
  'chat',
  'calendar',
  'moon',
  'sun',
] as const;
export type BadgeIcon = (typeof BADGE_ICONS)[number];

const text = z.string().trim().min(1);
const count = z.number().int().positive();

export const ruleSchema = z.discriminatedUnion('kind', [
  /** Every lesson of a unit done. */
  z.object({ kind: z.literal('unit'), unit: text }),
  /** Every unit of a level done (all), or any one of them. */
  z.object({ kind: z.literal('level'), level: text, all: z.boolean() }),
  /** A readiness test passed. */
  z.object({ kind: z.literal('test'), test: text }),
  /** The latest `count` tone syllables heard, at least `share` of them right. */
  z.object({ kind: z.literal('tones'), count, share: z.number().min(0).max(1) }),
  /** `count` characters written with a best score of at least `score`. */
  z.object({ kind: z.literal('writing'), count, score: z.number() }),
  /** A given Talk scenario finished, or this many of them. */
  z.object({ kind: z.literal('talk'), scenario: text.optional(), count: count.optional() }),
  /** This many cards reviewed. */
  z.object({ kind: z.literal('reviews'), count }),
  /** This many words known (in review and remembered). */
  z.object({ kind: z.literal('words'), count }),
  /** This many different characters in the words known. */
  z.object({ kind: z.literal('chars'), count }),
  /** Studied on this many different days, in a row or not. */
  z.object({ kind: z.literal('days'), count }),
]);
export type AchievementRule = z.infer<typeof ruleSchema>;

const achievementSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  group: z.enum(ACHIEVEMENT_GROUPS),
  icon: z.enum(BADGE_ICONS),
  /** Shown only to learners on this track (or on both). */
  track: z.enum(['mandarin', 'cantonese']).optional(),
  name: z.object({ en: text, 'zh-Hans': text, 'zh-Hant': text }),
  rule: ruleSchema,
});
export type Achievement = z.infer<typeof achievementSchema>;

export const achievementsSchema = z
  .object({ achievements: z.array(achievementSchema).min(1) })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const item of value.achievements) {
      if (seen.has(item.id)) {
        ctx.addIssue({ code: 'custom', message: `duplicate achievement ${item.id}` });
      }
      seen.add(item.id);
    }
  });
