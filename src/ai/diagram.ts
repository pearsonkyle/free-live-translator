import { z } from 'zod';

/**
 * Visuals a model may ask for. A model never writes markup: it names a kind
 * of diagram and fills in a few short fields, which are checked here and then
 * drawn by the app's own components. Readings, tones and character parts are
 * looked up by the app, not taken from the model, so they cannot be wrong.
 */

export const ROLES = [
  'subject',
  'time',
  'place',
  'verb',
  'object',
  'complement',
  'particle',
  'other',
] as const;
export type Role = (typeof ROLES)[number];

const short = (max: number) => z.string().trim().min(1).max(max);
const HAN = /\p{Script=Han}/u;
const chinese = (max: number) =>
  short(max).refine((text) => HAN.test(text), { error: 'needs Chinese characters' });

/** One diagram as the app stores and draws it. */
export const diagramSchema = z.discriminatedUnion('type', [
  /** Each character of a word: reading, meaning, parts and how it was formed. */
  z.object({ type: z.literal('breakdown'), word: chinese(8) }),
  /** The pitch shape of each syllable in a short phrase. */
  z.object({ type: z.literal('tones'), text: chinese(16) }),
  /** A sentence cut into its parts, each labelled with its job. */
  z.object({
    type: z.literal('structure'),
    parts: z
      .array(z.object({ text: short(16), role: z.enum(ROLES), gloss: short(40).optional() }))
      .min(1)
      .max(10),
    translation: short(160).optional(),
  }),
  /** A small comparison table. */
  z.object({
    type: z.literal('table'),
    columns: z.array(short(30)).min(2).max(4),
    rows: z
      .array(z.array(z.string().trim().max(60)).min(1).max(4))
      .min(1)
      .max(10),
  }),
  /** Ordered steps or a timeline. */
  z.object({
    type: z.literal('steps'),
    items: z
      .array(z.object({ label: short(60), detail: short(160).optional() }))
      .min(1)
      .max(8),
  }),
]);
export type Diagram = z.infer<typeof diagramSchema>;
export type DiagramType = Diagram['type'];

export const DIAGRAM_TYPES: readonly DiagramType[] = [
  'breakdown',
  'tones',
  'structure',
  'table',
  'steps',
];

/**
 * What a model writes: one flat object with a type and the fields that type
 * uses. Flat is easier for small models than a choice of nested shapes.
 */
export const diagramInputSchema = z.object({
  type: z.enum(DIAGRAM_TYPES as [DiagramType, ...DiagramType[]]),
  word: z.string().optional(),
  text: z.string().optional(),
  parts: z.array(z.unknown()).optional(),
  translation: z.string().optional(),
  columns: z.array(z.unknown()).optional(),
  rows: z.array(z.unknown()).optional(),
  items: z.array(z.unknown()).optional(),
});
export type DiagramInput = z.infer<typeof diagramInputSchema>;

/** JSON Schema for one diagram in a tool's arguments. */
export const DIAGRAM_JSON_SCHEMA = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: [...DIAGRAM_TYPES],
      description:
        'breakdown: a word split into characters (needs word). tones: pitch shapes of a short phrase (needs text). structure: a sentence cut into parts (needs parts). table: a comparison (needs columns and rows). steps: ordered steps (needs items).',
    },
    word: { type: 'string', description: 'For breakdown: the Chinese word, e.g. 喜欢.' },
    text: { type: 'string', description: 'For tones: the Chinese phrase, e.g. 你好.' },
    parts: {
      type: 'array',
      description: 'For structure: the sentence in order.',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          role: { type: 'string', enum: [...ROLES] },
          gloss: { type: 'string', description: 'English meaning of this part.' },
        },
        required: ['text', 'role'],
      },
    },
    translation: { type: 'string', description: 'For structure: the whole sentence in English.' },
    columns: { type: 'array', items: { type: 'string' }, description: 'For table: 2–4 headers.' },
    rows: {
      type: 'array',
      items: { type: 'array', items: { type: 'string' } },
      description: 'For table: up to 10 rows of cells.',
    },
    items: {
      type: 'array',
      description: 'For steps: up to 8 steps in order.',
      items: {
        type: 'object',
        properties: { label: { type: 'string' }, detail: { type: 'string' } },
        required: ['label'],
      },
    },
  },
  required: ['type'],
} as const;

/** Rows of a table given as objects ({"Word": "…", …}) instead of arrays. */
function rowCells(row: unknown, columns: readonly unknown[]): unknown {
  if (typeof row === 'object' && row !== null && !Array.isArray(row)) {
    const record = row as Record<string, unknown>;
    return columns.map((column) => {
      const cell = typeof column === 'string' ? record[column] : undefined;
      return typeof cell === 'string' || typeof cell === 'number' ? String(cell) : '';
    });
  }
  return Array.isArray(row)
    ? (row as unknown[]).map((cell) => (typeof cell === 'number' ? String(cell) : cell))
    : row;
}

export type DiagramCheck = { ok: true; diagram: Diagram } | { ok: false; problem: string };

/** Checks one diagram from a model, forgiving the usual slips. */
export function checkDiagram(input: unknown): DiagramCheck {
  const flat = diagramInputSchema.safeParse(input);
  if (!flat.success) {
    return { ok: false, problem: 'type must be one of ' + DIAGRAM_TYPES.join(', ') };
  }
  const value = flat.data;
  const candidate: Record<string, unknown> = { type: value.type };
  switch (value.type) {
    case 'breakdown':
      candidate['word'] = value.word ?? value.text;
      break;
    case 'tones':
      candidate['text'] = value.text ?? value.word;
      break;
    case 'structure':
      candidate['parts'] = value.parts;
      if (value.translation) {
        candidate['translation'] = value.translation;
      }
      break;
    case 'table':
      candidate['columns'] = value.columns;
      candidate['rows'] = value.rows?.map((row) => rowCells(row, value.columns ?? []));
      break;
    case 'steps':
      candidate['items'] = value.items?.map((item) =>
        typeof item === 'string' ? { label: item } : item,
      );
      break;
  }
  const result = diagramSchema.safeParse(candidate);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue ? issue.path.join('.') : '';
    return {
      ok: false,
      problem: `${value.type}${where ? ` ${where}` : ''}: ${issue?.message ?? 'not valid'}`,
    };
  }
  return { ok: true, diagram: result.data };
}
