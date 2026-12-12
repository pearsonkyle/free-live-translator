import { z } from 'zod';

/**
 * Talk scenarios: short spoken role-plays, written as JSON in
 * content/talk/. Each is a graph of the other person's lines (`buddy`); after each line the
 * learner's answer is matched against the accepted phrasings of its intents,
 * which say where the conversation goes next. Mandarin scenarios are written
 * in Simplified characters, Cantonese ones in Hong Kong characters.
 * Translations and hints are in English, like the course.
 */

const text = z.string().trim().min(1);

export const EXPRESSIONS = ['neutral', 'smile', 'curious', 'concern'] as const;
export type Expression = (typeof EXPRESSIONS)[number];

/** Slots every scenario can use without listing values: numbers, clock times and names. */
export const BUILT_IN_SLOTS = ['number', 'time', 'name'] as const;

const buddyLine = z.object({
  text,
  translation: text,
  expression: z.enum(EXPRESSIONS).optional(),
});
export type BuddyLine = z.infer<typeof buddyLine>;

const intent = z.object({
  id: text,
  /** Phrasings that count, with {slot} for a slot's value. */
  accept: z.array(text).min(1),
  next: text,
  /** A good answer, shown by "Help me say it" and "Did you mean". */
  model: text,
  /** Its translation. */
  modelTranslation: text,
});
export type Intent = z.infer<typeof intent>;

const node = z.object({
  buddy: buddyLine,
  intents: z.array(intent).default([]),
  /** A nudge in English for when the learner is stuck. */
  hint: text.optional(),
  end: z.boolean().default(false),
});
export type DialogueNode = z.infer<typeof node>;

const SLOT = /\{([a-z]+)\}/g;

/** The slot names used in a phrasing or line. */
export function slotsIn(template: string): string[] {
  return Array.from(template.matchAll(SLOT), (match) => match[1] ?? '');
}

export const scenarioSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.object({ en: text, zh: text }),
    /** Who the learner is talking to, shown on their lines. */
    partner: z.object({ en: text, zh: text }).optional(),
    /** What the scenario practises, in a few words. */
    goal: text,
    lang: z.enum(['zh-Hans', 'zh-HK']),
    /** The course unit it goes with. */
    unit: text,
    order: z.number().int(),
    slots: z.record(z.string(), z.array(text).min(1)).default({}),
    start: text,
    nodes: z.record(z.string(), node),
  })
  .superRefine((scenario, ctx) => {
    const problem = (message: string): void => {
      ctx.addIssue({ code: 'custom', message: `${scenario.id}: ${message}` });
    };
    const known = (slot: string): boolean =>
      (BUILT_IN_SLOTS as readonly string[]).includes(slot) || slot in scenario.slots;
    if (!(scenario.start in scenario.nodes)) {
      problem(`start node "${scenario.start}" does not exist`);
      return;
    }
    for (const [id, item] of Object.entries(scenario.nodes)) {
      if (item.end && item.intents.length > 0) {
        problem(`end node "${id}" has intents`);
      }
      if (!item.end && item.intents.length === 0) {
        problem(`node "${id}" has no intents and is not an end`);
      }
      for (const slot of slotsIn(item.buddy.text)) {
        if (!known(slot)) {
          problem(`node "${id}" uses unknown slot {${slot}}`);
        }
      }
      for (const choice of item.intents) {
        if (!(choice.next in scenario.nodes)) {
          problem(`intent "${choice.id}" in "${id}" goes to missing node "${choice.next}"`);
        }
        for (const phrasing of choice.accept) {
          const slots = slotsIn(phrasing);
          if (slots.length > 1) {
            problem(`"${phrasing}" has more than one slot`);
          }
          for (const slot of slots) {
            if (!known(slot)) {
              problem(`"${phrasing}" uses unknown slot {${slot}}`);
            }
          }
          if (phrasing.replace(SLOT, '').trim() === '' && slots[0] === 'name') {
            problem(`"${phrasing}" would accept anything`);
          }
        }
      }
    }
    // Every node is reachable, and every node can still reach an end.
    const reached = new Set([scenario.start]);
    const queue = [scenario.start];
    while (queue.length > 0) {
      const id = queue.shift() ?? '';
      for (const choice of scenario.nodes[id]?.intents ?? []) {
        if (!reached.has(choice.next)) {
          reached.add(choice.next);
          queue.push(choice.next);
        }
      }
    }
    for (const id of Object.keys(scenario.nodes)) {
      if (!reached.has(id)) {
        problem(`node "${id}" cannot be reached`);
      }
    }
    const ending = new Set(
      Object.entries(scenario.nodes)
        .filter(([, item]) => item.end)
        .map(([id]) => id),
    );
    let grew = true;
    while (grew) {
      grew = false;
      for (const [id, item] of Object.entries(scenario.nodes)) {
        if (!ending.has(id) && item.intents.some((choice) => ending.has(choice.next))) {
          ending.add(id);
          grew = true;
        }
      }
    }
    for (const id of Object.keys(scenario.nodes)) {
      if (!ending.has(id)) {
        problem(`node "${id}" never leads to an end`);
      }
    }
  });

export type Scenario = z.infer<typeof scenarioSchema>;
