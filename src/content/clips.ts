import { z } from 'zod';
import { LESSON_LANGS, type LessonLang } from './course';

/**
 * Scene clips: short dialogues in one of our own drawn scenes, voiced line by
 * line by the device's voice. Written as JSON in content/clips/ and checked
 * here. Clips from the learner's own files and from online videos use the
 * same lines, with times.
 */

const text = z.string().trim().min(1);

export const SCENES = ['cafe', 'office', 'family', 'taxi', 'dimsum'] as const;
export type SceneId = (typeof SCENES)[number];

/** Where a speaker stands in the scene. */
export const SPOTS = ['left', 'middle', 'right'] as const;
export type Spot = (typeof SPOTS)[number];

const speaker = z.object({
  id: text,
  /** In English, for the line list. */
  name: text,
  zh: text,
  spot: z.enum(SPOTS),
});
export type Speaker = z.infer<typeof speaker>;

const line = z.object({
  speaker: text,
  zh: text,
  en: text,
  /** A word in the line worth saving, shown as a chip. */
  focus: text.optional(),
});
export type SceneLine = z.infer<typeof line>;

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
    lines: z.array(line).min(3).max(12),
  })
  .superRefine((clip, context) => {
    const ids = new Set(clip.speakers.map((one) => one.id));
    clip.lines.forEach((one, i) => {
      if (!ids.has(one.speaker)) {
        context.addIssue({ code: 'custom', message: `unknown speaker`, path: ['lines', i] });
      }
      if (one.focus && !one.zh.includes(one.focus)) {
        context.addIssue({ code: 'custom', message: `focus not in line`, path: ['lines', i] });
      }
    });
  });
export type SceneClip = z.infer<typeof sceneClipSchema>;

export const clipsSchema = z.object({ clips: z.array(sceneClipSchema).min(1) });

/** One line of any clip; times (seconds) when it plays from a recording. */
export interface ClipLine {
  zh: string;
  en: string;
  speaker?: string | undefined;
  focus?: string | undefined;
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
