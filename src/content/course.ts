import { z } from 'zod';

/**
 * The course: units of short lessons, graded stories and level tests, written
 * as JSON in content/course/ and checked here. Glosses and explanations are in
 * English (`gloss: "en"`); other gloss languages can be added as more files.
 * Readings are written in, with tone numbers, so that a word with two readings
 * (行 xíng or háng) always shows the one the lesson means. The content build
 * (scripts/check-course.mjs) checks them against CC-CEDICT and to-jyutping.
 * Pictures come from content/pictures.json, by the word's Simplified form.
 */

const text = z.string().trim().min(1);

/** Mandarin lessons are written in Simplified characters, Cantonese ones in Hong Kong characters. */
export const LESSON_LANGS = ['zh-Hans', 'zh-HK'] as const;
export type LessonLang = (typeof LESSON_LANGS)[number];

export const courseWordSchema = z.object({
  /** As written in the lesson. */
  word: text,
  /** The Simplified form, when the lesson writes the word in Hong Kong characters. */
  simplified: text.optional(),
  /** The Traditional form of a Mandarin word, when it differs. */
  traditional: text.optional(),
  /** CC-CEDICT style, one syllable per character: "gong1 zuo4". */
  pinyin: text.optional(),
  jyutping: text.optional(),
  gloss: text,
  note: text.optional(),
});
export type CourseWord = z.infer<typeof courseWordSchema>;

const example = z.object({ zh: text, en: text });
export type Example = z.infer<typeof example>;

const note = z.object({
  title: text,
  /** Paragraphs separated by a blank line. */
  body: text,
  examples: z.array(example).default([]),
});
export type Note = z.infer<typeof note>;

const grammar = z.object({
  title: text,
  /** The pattern in one line: "Subject + 在 + place + 工作". */
  pattern: text,
  body: text,
  examples: z.array(example).min(1),
});
export type Grammar = z.infer<typeof grammar>;

const explain = { explain: text.optional() };

/** Pick the meaning of a word. */
const meaning = z.object({ type: z.literal('meaning'), word: text, ...explain });
/** Pick the characters for a meaning. */
const hanzi = z.object({
  type: z.literal('hanzi'),
  word: text,
  /** Characters that look or sound alike; other lesson words otherwise. */
  distractors: z.array(text).optional(),
  ...explain,
});
/** Pick the right reading, among the same syllables with other tones. */
const reading = z.object({ type: z.literal('reading'), word: text, ...explain });
/** Pick the tone of a syllable: "ma3", or Jyutping "si1". */
const tone = z.object({
  type: z.literal('tone'),
  syllable: text,
  /** A character with this sound, for the voice to read. */
  char: text.optional(),
  ...explain,
});
/** Hear a word, pick its characters. Needs a voice; skipped without one. */
const listen = z.object({
  type: z.literal('listen'),
  word: text,
  distractors: z.array(text).optional(),
  ...explain,
});
/** Pair words with their meanings. */
const match = z.object({
  type: z.literal('match'),
  words: z.array(text).min(3).max(5),
  ...explain,
});
/** Put tiles in order to make the sentence. The tiles are written in the right order. */
const order = z.object({
  type: z.literal('order'),
  tiles: z.array(text).min(2).max(8),
  translation: text,
  ...explain,
});
/** Fill the gap ("__") in a sentence. */
const fill = z.object({
  type: z.literal('fill'),
  sentence: text.refine((value) => value.split('__').length === 2, 'one __ gap'),
  choices: z.array(text).min(2).max(4),
  answer: text,
  translation: text,
  ...explain,
});
/**
 * Say the word aloud and see its tones. Practice only: the pitch check never
 * marks it wrong, and it can be skipped.
 */
const speak = z.object({ type: z.literal('speak'), word: text, ...explain });
/** Type the word's pinyin or Jyutping. */
const typeIt = z.object({ type: z.literal('type'), word: text, ...explain });
/** Any question with a few answers, for the ideas behind the language. */
const choice = z.object({
  type: z.literal('choice'),
  prompt: text,
  /** Chinese shown large under the question. */
  zh: text.optional(),
  choices: z.array(text).min(2).max(4),
  answer: text,
  ...explain,
});

export const exerciseSchema = z.discriminatedUnion('type', [
  meaning,
  hanzi,
  reading,
  tone,
  listen,
  match,
  order,
  fill,
  typeIt,
  choice,
  speak,
]);
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseType = Exercise['type'];

export const lessonSchema = z.object({
  id: text,
  title: text,
  /** One or two sentences: where the learner will meet this. */
  why: text,
  lang: z.enum(LESSON_LANGS),
  words: z.array(courseWordSchema).default([]),
  notes: z.array(note).default([]),
  grammar: grammar.optional(),
  exercises: z.array(exerciseSchema).min(3),
  /** A graded story to read after the lesson. */
  story: text.optional(),
});
export type Lesson = z.infer<typeof lessonSchema>;

export const TRACKS = ['mandarin', 'cantonese'] as const;
export type CourseTrack = (typeof TRACKS)[number];

export const LEVELS = ['foundations', 'hsk1', 'hsk2', 'hsk3', 'cantonese'] as const;
export type CourseLevel = (typeof LEVELS)[number];

export const unitSchema = z.object({
  id: text,
  /** Short label on the path: "F2", "U4". */
  label: text,
  title: text,
  /** A few characters for the path node. */
  zh: text,
  level: z.enum(LEVELS),
  tracks: z.array(z.enum(TRACKS)).min(1),
  summary: text,
  lessons: z.array(lessonSchema).min(1),
});
export type Unit = z.infer<typeof unitSchema>;

export const storySchema = z.object({
  character: z.object({ id: text, name: text, zh: text, clip: text }).optional(),
  id: text,
  title: text,
  zh: text,
  lang: z.enum(LESSON_LANGS),
  /** HSK level, or 0 for Cantonese. */
  level: z.number().int().min(0).max(6),
  /** A word whose picture (content/pictures.json) heads the story. */
  picture: text,
  /** Words the story uses that the lessons have not taught. */
  words: z.array(courseWordSchema).default([]),
  alternateTitle: text,
  lines: z.array(example.extend({ picture: text, alternate: text })).min(4),
  questions: z.array(choice.omit({ type: true })).min(1),
});
export type Story = z.infer<typeof storySchema>;

export const SECTIONS = ['listening', 'reading', 'characters'] as const;
export type TestSection = (typeof SECTIONS)[number];

export const testSchema = z.object({
  id: text,
  title: text,
  /** The unit after which the test is offered. */
  after: text,
  lang: z.enum(LESSON_LANGS),
  /** Share of points that means ready, 0–1. */
  pass: z.number().min(0).max(1),
  sections: z
    .array(z.object({ id: z.enum(SECTIONS), items: z.array(exerciseSchema).min(3) }))
    .min(1),
});
export type LevelTest = z.infer<typeof testSchema>;

/**
 * A word set: about ten HSK words that no unit teaches, most common first,
 * made by scripts/build-word-sets.mjs. The app turns each into a lesson at
 * the end of its unit (src/engines/lesson/wordSets.ts).
 */
export const wordSetSchema = z.object({
  id: text,
  /** HSK level, 1–3. */
  level: z.number().int().min(1).max(9),
  unit: text,
  words: z.array(courseWordSchema).min(3),
});
export type WordSet = z.infer<typeof wordSetSchema>;

export const courseSchema = z.object({
  gloss: z.literal('en'),
  units: z.array(unitSchema).min(1),
  stories: z.array(storySchema),
  tests: z.array(testSchema),
});
export type Course = z.infer<typeof courseSchema>;
