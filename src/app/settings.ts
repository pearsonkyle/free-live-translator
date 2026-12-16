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

type Check<T> = (value: unknown) => value is T;

const oneOf =
  <const T extends string | number>(values: readonly T[]): Check<T> =>
  (value): value is T =>
    (values as readonly unknown[]).includes(value);
const flag: Check<boolean> = (value): value is boolean => typeof value === 'boolean';
const orNull =
  <T>(check: Check<T>): Check<T | null> =>
  (value): value is T | null =>
    value === null || check(value);
const hz = (value: unknown): boolean =>
  typeof value === 'number' && Number.isFinite(value) && value >= 40 && value <= 800;

export interface VoiceRange {
  low: number;
  high: number;
}

const voiceRange: Check<VoiceRange> = (value): value is VoiceRange => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { low, high } = value as Record<string, unknown>;
  return hz(low) && hz(high) && (high as number) > (low as number);
};

/**
 * Each setting and the values it can take. Checked by hand rather than with
 * a schema library, so that the first page stays small.
 */
const CHECKS = {
  theme: oneOf([...THEME_IDS, 'auto']),
  calm: flag,
  motion: oneOf(['system', 'reduce', 'full']),
  /** How the clip scenes are drawn: flat solid shapes, or storybook with outlines. */
  sceneStyle: oneOf(['retro', 'flat', 'storybook']),
  textSize: oneOf(SIZES),
  hanziSize: oneOf(SIZES),
  experience: oneOf(['playful', 'classic']),
  dailyGoal: oneOf([0, 10, 20, 30, 50]),
  track: oneOf(['mandarin', 'cantonese', 'both']),
  script: oneOf(['simplified', 'traditional']),
  romanisation: oneOf(['always', 'tap', 'never']),
  toneColours: flag,
  statusUnderlines: flag,
  hskColours: flag,
  allowOnlineVideo: flag,
  /** Save models, voices and packs for offline use in the background after a visit. */
  offlineAuto: flag,
  persona: orNull(oneOf(PERSONAS)),
  onboarded: flag,
  /** How a spoken line is drawn in Talk: a waveform coloured by tone, or nothing. */
  voiceVisual: oneOf(['wave', 'off']),
  newPerDay: oneOf([0, 5, 10, 15, 20, 30]),
  faceRecall: flag,
  faceListen: flag,
  faceWrite: flag,
  /** The learner's speaking range in Hz, measured on the Tones page; null until then. */
  voiceRange: orNull(voiceRange),
} as const;

export type Settings = {
  -readonly [K in keyof typeof CHECKS]: (typeof CHECKS)[K] extends Check<infer T> ? T : never;
};

/** The settings in a value that are known and valid; anything else is left out. */
export function knownSettings(value: unknown): Partial<Settings> {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [key, check] of Object.entries(CHECKS) as [string, Check<unknown>][]) {
    const field = (value as Record<string, unknown>)[key];
    if (check(field)) {
      out[key] = field;
    }
  }
  return out;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'paper',
  calm: false,
  motion: 'system',
  sceneStyle: 'retro',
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
  offlineAuto: true,
  persona: null,
  onboarded: false,
  voiceVisual: 'wave',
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
  const legacy = stored as Record<string, unknown>;
  const result: Settings = { ...DEFAULT_SETTINGS, ...knownSettings(stored) };
  // Before 0.27 Talk had a study buddy; turning it off now turns off the waveform.
  if (legacy['voiceVisual'] === undefined && legacy['buddy'] === 'off') {
    result.voiceVisual = 'off';
  }
  return result;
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
