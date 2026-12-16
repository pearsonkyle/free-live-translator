import { z } from 'zod';
import { LESSON_LANGS, type LessonLang } from './course';

/**
 * Scene clips: short dialogues in one of our own drawn scenes, voiced line by
 * line by the device's voice. Written as JSON in content/clips/ and checked
 * here. Clips from the learner's own files and from online videos use the
 * same lines, with times.
 */

const text = z.string().trim().min(1);

export const SCENES = [
  'cafe',
  'office',
  'family',
  'taxi',
  'dimsum',
  'home',
  'street',
  'metro',
  'classroom',
  'shop',
  'clinic',
  'park',
  'restaurant',
] as const;
export type SceneId = (typeof SCENES)[number];

/** Things a line can cut in to when its word is said (咖啡 shows the cup). */
export const PROPS = [
  'coffee',
  'tea',
  'phone',
  'menu',
  'ticket',
  'bag',
  'book',
  'clock',
  'calendar',
  'map',
  'medicine',
  'money',
  'rice',
  'noodles',
  'dumplings',
  'umbrella',
  'ball',
  'cake',
  'gift',
  'computer',
  'key',
  'train',
  'car',
  'water',
  'fruit',
  'clothes',
  'pen',
  'thermometer',
  'bike',
  'letter',
] as const;
export type PropId = (typeof PROPS)[number];

/** What a speaker does with their arms as a word is said. */
export const GESTURES = ['wave', 'point', 'hold', 'shrug', 'nod'] as const;
export type Gesture = (typeof GESTURES)[number];

/** A speaker's face for a whole line. */
export const FACES = ['neutral', 'happy', 'asking', 'surprised', 'sad'] as const;
export type Face = (typeof FACES)[number];

export const HAIR = ['short', 'side', 'bob', 'bun', 'long', 'curly', 'cap', 'none'] as const;
export type Hair = (typeof HAIR)[number];

/** Where a speaker stands in the scene. */
export const SPOTS = ['left', 'middle', 'right'] as const;
export type Spot = (typeof SPOTS)[number];

/** How a speaker looks; anything left out is picked from their id, the same every time. */
const look = z.object({
  hair: z.enum(HAIR).optional(),
  /** 1 (lightest) to 4. */
  skin: z.number().int().min(1).max(4).optional(),
  /** Clothes in one of the six tone colours. */
  top: z.number().int().min(1).max(6).optional(),
  age: z.enum(['child', 'adult', 'older']).optional(),
  glasses: z.boolean().optional(),
});
export type Look = z.infer<typeof look>;

const speaker = z.object({
  id: text,
  /** In English, for the line list. */
  name: text,
  zh: text,
  spot: z.enum(SPOTS),
  look: look.optional(),
});
export type Speaker = z.infer<typeof speaker>;

const cutaway = z.enum([
  'map',
  'suns',
  'chest',
  'ship',
  'book',
  'kite',
  'bridge',
  'rain',
  'lab',
  'chip',
  'wave',
  'door',
]);
const quiz = z
  .object({ question: text, options: z.array(text).length(3), answer: text })
  .refine((q) => new Set(q.options).size === 3 && q.options.includes(q.answer), {
    error: 'A quiz needs three different choices including the answer',
  });
const line = z.object({
  frame: z.number().int().min(1).max(4).optional(),
  math: z
    .object({
      panel: z.number().int().min(1).max(4),
      label: text,
      quiz: quiz.optional(),
      shot: z
        .enum([
          'search',
          'roof',
          'professor',
          'demand',
          'cake',
          'hug',
          'star',
          'birthday',
          'cold',
          'bones',
          'box',
          'surprise',
          'map',
          'bill',
          'inspect',
          'basket',
          'dishes',
          'crystal',
          'flight',
          'worlds',
          'paw',
          'stretch',
          'feast',
        ])
        .optional(),
    })
    .optional(),
  cutaway: cutaway.optional(),
  wide: z
    .enum([
      'pawn',
      'port',
      'route',
      'flood',
      'notebook',
      'branches',
      'ferry',
      'hill',
      'midnight',
      'skyline',
      'tape',
      'dawn',
    ])
    .optional(),
  speaker: text,
  zh: text,
  en: text,
  /** A word in the line worth saving, shown as a chip. */
  focus: text.optional(),
  meanings: z.record(text, text).optional(),
  hint: z.object({ reading: text, meaning: text }).optional(),
  /** The speaker's face while they say the line. */
  face: z.enum(FACES).optional(),
  /**
   * What happens as a word of the line is said: the picture cuts in to a
   * thing, or the speaker gestures. One per line, so only one thing moves.
   */
  beat: z
    .object({
      word: text,
      prop: z.enum(PROPS).optional(),
      gesture: z.enum(GESTURES).optional(),
    })
    .refine((one) => one.prop !== undefined || one.gesture !== undefined, {
      error: 'a beat needs a prop or a gesture',
    })
    .optional(),
});
export type SceneLine = z.infer<typeof line>;
export type Beat = NonNullable<SceneLine['beat']>;

export const sceneClipSchema = z
  .object({
    id: text,
    title: text,
    zh: text,
    lang: z.enum(LESSON_LANGS),
    /** HSK level, or 0 for Cantonese. */
    level: z.number().int().min(0).max(6),
    scene: z.enum(SCENES),
    /** The course unit the clip goes with. */
    unit: text.optional(),
    speakers: z.array(speaker).min(1).max(3),
    lines: z.array(line).min(3).max(48),
  })
  .superRefine((clip, context) => {
    const ids = new Set(clip.speakers.map((one) => one.id));
    clip.lines.forEach((one, i) => {
      if (!ids.has(one.speaker)) {
        context.addIssue({ code: 'custom', message: `unknown speaker`, path: ['lines', i] });
      }
      for (const word of Object.keys(one.meanings ?? {})) {
        if (!one.zh.includes(word)) {
          context.addIssue({
            code: 'custom',
            message: 'gloss not in line',
            path: ['lines', i, 'meanings', word],
          });
        }
      }
      if (one.focus && !one.zh.includes(one.focus)) {
        context.addIssue({ code: 'custom', message: `focus not in line`, path: ['lines', i] });
      }
      if (one.beat && !one.zh.includes(one.beat.word)) {
        context.addIssue({ code: 'custom', message: `beat word not in line`, path: ['lines', i] });
      }
    });
  });
export type SceneClip = z.infer<typeof sceneClipSchema>;

export const clipsSchema = z.object({ clips: z.array(sceneClipSchema).min(1) });

/** One line of any clip; times (seconds) when it plays from a recording. */
export interface ClipLine {
  frame?: SceneLine['frame'];
  cutaway?: SceneLine['cutaway'];
  math?: SceneLine['math'];
  wide?: SceneLine['wide'];
  zh: string;
  en: string;
  speaker?: string | undefined;
  focus?: string | undefined;
  meanings?: SceneLine['meanings'];
  hint?: SceneLine['hint'];
  face?: Face | undefined;
  beat?: Beat | undefined;
  start?: number | undefined;
  end?: number | undefined;
}

export type ClipSource =
  | { kind: 'scene'; scene: SceneId; speakers: readonly Speaker[] }
  | { kind: 'file'; mediaId: string; part: number }
  | { kind: 'embed'; provider: 'youtube' | 'bilibili'; video: string };

/** What the clip player plays. */
export interface Clip {
  id: string;
  title: string;
  zh: string;
  lang: LessonLang;
  source: ClipSource;
  lines: readonly ClipLine[];
}

export function sceneClip(clip: SceneClip): Clip {
  return {
    id: clip.id,
    title: clip.title,
    zh: clip.zh,
    lang: clip.lang,
    source: { kind: 'scene', scene: clip.scene, speakers: clip.speakers },
    lines: clip.lines,
  };
}
