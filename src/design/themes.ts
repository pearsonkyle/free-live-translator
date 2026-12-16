/**
 * The Paper & Ink colour themes. Each theme is a full palette; the page reads
 * it through CSS custom properties set on <html> (see applyTheme), so every
 * screen, the translator included, follows the chosen theme.
 */

export const THEME_IDS = ['paper', 'jade', 'lantern', 'porcelain', 'ink', 'midnight'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ThemeChoice = ThemeId | 'auto';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** Tone colours for text: T1–T4 (Mandarin), then Cantonese T5 and T6, plus neutral. */
export type ToneColours = readonly [string, string, string, string, string, string, string];

export interface ThemePalette {
  /** English name; the Chinese names are in the interface messages. */
  name: string;
  dark: boolean;
  bg: string;
  surface: string;
  ink: string;
  soft: string;
  line: string;
  /** Highlighted rows and marks. */
  paper: string;
  /** Tracks of meters and progress bars. */
  track: string;
  accent: string;
  /** Text on the accent. */
  accentInk: string;
  /** Links and translations. */
  link: string;
  /** Large text held up to show someone. */
  shown: string;
  /** Warning text. */
  warnInk: string;
  /** Readable tone colours on this theme's surfaces: T1–T6 and neutral (index 6). */
  tones: ToneColours;
  /**
   * Fills that tell Mandarin readings from Cantonese ones, with ink text.
   * Not tone colours: a coloured reading means its tone.
   */
  mandarin: string;
  cantonese: string;
}

const LIGHT_TONES: ToneColours = [
  '#BD2A24',
  '#9A5300',
  '#2E6E48',
  '#2558C9',
  '#7A45BF',
  '#0F7272',
  '#55524B',
];
const DARK_TONES: ToneColours = [
  '#FF7B73',
  '#FFB54D',
  '#6FD39A',
  '#8DB1FF',
  '#C9A2FF',
  '#5FD4D4',
  '#B5B0A5',
];

export const THEMES: Record<ThemeId, ThemePalette> = {
  paper: {
    name: 'Paper',
    dark: false,
    bg: '#F5F5F1',
    surface: '#FFFEFA',
    ink: '#202634',
    soft: '#55524B',
    line: '#DADDDC',
    paper: '#FFF1C6',
    track: '#E4E0D5',
    accent: '#FFD21E',
    accentInk: '#202634',
    link: '#1D4E9E',
    shown: '#202634',
    warnInk: '#8A4B00',
    tones: LIGHT_TONES,
    mandarin: '#DAE6F8',
    cantonese: '#F8DDCD',
  },
  jade: {
    name: 'Jade',
    dark: false,
    bg: '#E3EAE4',
    surface: '#F8FBF8',
    ink: '#1E2A24',
    soft: '#4A5A51',
    line: '#CFDAD2',
    paper: '#DDF3E8',
    track: '#D6E0D9',
    accent: '#2BB58A',
    accentInk: '#0E241B',
    link: '#0E5E7A',
    shown: '#1E2A24',
    warnInk: '#8A4B00',
    tones: LIGHT_TONES,
    mandarin: '#DAE6F8',
    cantonese: '#F8DDCD',
  },
  lantern: {
    name: 'Lantern',
    dark: false,
    bg: '#F1E6DE',
    surface: '#FFF8F2',
    ink: '#2A1F1C',
    soft: '#5E4E48',
    line: '#E2D2C6',
    paper: '#FFE3D6',
    track: '#E8DAD0',
    accent: '#F0643C',
    accentInk: '#2A1F1C',
    link: '#9C3510',
    shown: '#2A1F1C',
    warnInk: '#8A4B00',
    tones: LIGHT_TONES,
    mandarin: '#DAE6F8',
    cantonese: '#F8DDCD',
  },
  porcelain: {
    name: 'Porcelain',
    dark: false,
    bg: '#E4E8F0',
    surface: '#F9FAFD',
    ink: '#1C2333',
    soft: '#4A5468',
    line: '#D2D8E4',
    paper: '#E3EAFF',
    track: '#DCE1EB',
    accent: '#3E6BE8',
    accentInk: '#FFFFFF',
    link: '#2747B5',
    shown: '#1C2333',
    warnInk: '#8A4B00',
    tones: LIGHT_TONES,
    mandarin: '#DAE6F8',
    cantonese: '#F8DDCD',
  },
  ink: {
    name: 'Ink',
    dark: true,
    bg: '#16161A',
    surface: '#222227',
    ink: '#EEEAE0',
    soft: '#B5B0A5',
    line: '#3A3A40',
    paper: '#3A3420',
    track: '#2E2E34',
    accent: '#FFD21E',
    accentInk: '#16161A',
    link: '#9CC1FF',
    shown: '#FFE27A',
    warnInk: '#FFB54D',
    tones: DARK_TONES,
    mandarin: '#233A5E',
    cantonese: '#52301F',
  },
  midnight: {
    name: 'Midnight Jade',
    dark: true,
    bg: '#121917',
    surface: '#1B2421',
    ink: '#E6F0EA',
    soft: '#A9BDB2',
    line: '#2F3D38',
    paper: '#1F3A30',
    track: '#26322E',
    accent: '#3CCB9A',
    accentInk: '#0B1512',
    link: '#86D9FF',
    shown: '#A6F0D3',
    warnInk: '#FFB54D',
    tones: DARK_TONES,
    mandarin: '#233A5E',
    cantonese: '#52301F',
  },
};

/**
 * Learning states, shared by every theme. Fills use the bright colour; text on
 * a filled chip uses the matching `on` colour, which passes AA on it.
 */
export const STATE_COLOURS = {
  mastered: { fill: '#3E8E5E', chip: '#2E6E48', on: '#FFFFFF' },
  learning: { fill: '#3B7CF6', chip: '#2558C9', on: '#FFFFFF' },
  due: { fill: '#FF9D00', chip: '#FF9D00', on: '#202634' },
  lapsed: { fill: '#EF3E36', chip: '#C62E28', on: '#FFFFFF' },
} as const;

/** The theme Auto picks: Paper by day, Ink when the system asks for dark. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ThemeId {
  if (choice !== 'auto') {
    return choice;
  }
  return prefersDark ? 'ink' : 'paper';
}

/** CSS custom properties for a theme, with the Calm visuals variant applied. */
export function themeVariables(palette: ThemePalette, calm: boolean): Record<string, string> {
  const vars: Record<string, string> = {
    '--c-bg': palette.bg,
    '--c-surface': palette.surface,
    '--c-ink': palette.ink,
    '--c-soft': palette.soft,
    '--c-line': palette.line,
    '--c-paper': palette.paper,
    '--c-track': palette.track,
    '--c-accent': palette.accent,
    '--c-accent-ink': palette.accentInk,
    '--c-link': palette.link,
    '--c-shown': palette.shown,
    '--c-warn-ink': palette.warnInk,
    '--c-mandarin': palette.mandarin,
    '--c-cantonese': palette.cantonese,
    '--c-border': calm ? palette.line : 'color-mix(in srgb, var(--c-ink) 16%, var(--c-surface))',
    '--bw': calm ? '1px' : '2px',
    '--shadow-s': calm ? 'none' : `0 2px 5px rgb(15 25 46 / 7%)`,
    '--shadow-m': calm ? 'none' : `0 5px 18px rgb(15 25 46 / 7%)`,
    '--shadow-l': calm ? 'none' : `0 12px 32px rgb(15 25 46 / 10%)`,
    '--hatch': calm ? 'transparent' : palette.dark ? 'rgb(255 255 255 / 12%)' : 'rgb(0 0 0 / 8%)',
    // How strongly light falls into the drawn scenes: soft at night.
    '--scene-light': palette.dark ? '0.12' : '0.38',
  };
  palette.tones.forEach((colour, index) => {
    vars[index === 6 ? '--tone-0' : `--tone-${String(index + 1)}`] = colour;
  });
  return vars;
}
