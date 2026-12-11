import { z } from 'zod';
import { create } from 'zustand';
import { safeLocalStorage } from '../lib/sessionMarker';
import { THEME_IDS } from '../design/themes';

/**
 * Learning and appearance settings. They live in localStorage rather than the
 * database so that the theme is known before the first paint.
 */

const SIZES = ['s', 'm', 'l', 'xl'] as const;
export type Size = (typeof SIZES)[number];

export const PERSONAS = ['ear', 'eye', 'heritage', 'traveller'] as const;
export type Persona = (typeof PERSONAS)[number];

export const settingsSchema = z.object({
  theme: z.enum([...THEME_IDS, 'auto']),
  calm: z.boolean(),
  motion: z.enum(['system', 'reduce', 'full']),
  textSize: z.enum(SIZES),
  hanziSize: z.enum(SIZES),
  experience: z.enum(['playful', 'classic']),
  dailyGoal: z.union([z.literal(0), z.literal(10), z.literal(20), z.literal(30), z.literal(50)]),
  track: z.enum(['mandarin', 'cantonese', 'both']),
  script: z.enum(['simplified', 'traditional']),
  romanisation: z.enum(['always', 'tap', 'never']),
  toneColours: z.boolean(),
  statusUnderlines: z.boolean(),
  hskColours: z.boolean(),
  allowOnlineVideo: z.boolean(),
  persona: z.enum(PERSONAS).nullable(),
  onboarded: z.boolean(),
  buddy: z.enum(['3d', '2d', 'off']),
  newPerDay: z.union([
    z.literal(0),
    z.literal(5),
    z.literal(10),
    z.literal(15),
    z.literal(20),
    z.literal(30),
  ]),
  faceRecall: z.boolean(),
  faceListen: z.boolean(),
  faceWrite: z.boolean(),
  /** The learner's speaking range in Hz, measured on the Tones page; null until then. */
  voiceRange: z
    .object({ low: z.number().min(40).max(800), high: z.number().min(40).max(800) })
    .refine((range) => range.high > range.low)
    .nullable(),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  calm: false,
  motion: 'system',
  textSize: 'm',
  hanziSize: 'm',
  experience: 'playful',
  dailyGoal: 20,
  track: 'mandarin',
  script: 'simplified',
  romanisation: 'always',
  toneColours: true,
  statusUnderlines: true,
  hskColours: false,
  allowOnlineVideo: false,
  persona: null,
  onboarded: false,
  buddy: '3d',
  newPerDay: 10,
  faceRecall: false,
  faceListen: false,
  faceWrite: false,
  voiceRange: null,
};

const STORAGE_KEY = 'learn-settings';

/**
 * Saved settings over the defaults. Each field is checked on its own, so one
 * bad or outdated value falls back to its default instead of losing the rest.
 */
export function parseSettings(raw: string | null | undefined): Settings {
  if (!raw) {
    return { ...DEFAULT_SETTINGS };
  }
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof stored !== 'object' || stored === null) {
    return { ...DEFAULT_SETTINGS };
  }
  const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  const shape = settingsSchema.shape;
  for (const [key, schema] of Object.entries(shape)) {
    const value = (stored as Record<string, unknown>)[key];
    const parsed = (schema as z.ZodType).safeParse(value);
    if (parsed.success) {
      result[key] = parsed.data;
    }
  }
  return result as Settings;
}

export function readSettings(storage: Storage | null): Settings {
  try {
    return parseSettings(storage?.getItem(STORAGE_KEY));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(storage: Storage | null, settings: Settings): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}

interface SettingsStore extends Settings {
  update: (patch: Partial<Settings>) => void;
  replace: (settings: Settings) => void;
}

export const useSettings = create<SettingsStore>()((set, get) => ({
  ...readSettings(safeLocalStorage()),
  update: (patch) => {
    set(patch);
    saveSettings(safeLocalStorage(), pickSettings(get()));
  },
  replace: (settings) => {
    set(settings);
    saveSettings(safeLocalStorage(), settings);
  },
}));

/** The settings alone, without the store's functions. */
export function pickSettings(store: Settings): Settings {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    out[key] = (store as unknown as Record<string, unknown>)[key];
  }
  return out as Settings;
}
