import { THEMES, resolveTheme, themeVariables } from '../design/themes';
import type { Settings, Size } from './settings';

const TEXT_SCALE: Record<Size, string> = { s: '0.9', m: '1', l: '1.15', xl: '1.3' };
const HANZI_SCALE: Record<Size, string> = { s: '0.9', m: '1', l: '1.25', xl: '1.5' };

export interface Environment {
  prefersDark: boolean;
  prefersReducedMotion: boolean;
}

export function systemEnvironment(): Environment {
  const query = (media: string): boolean =>
    typeof window.matchMedia === 'function' && window.matchMedia(media).matches;
  return {
    prefersDark: query('(prefers-color-scheme: dark)'),
    prefersReducedMotion: query('(prefers-reduced-motion: reduce)'),
  };
}

type AppearanceSettings = Pick<Settings, 'theme' | 'calm' | 'motion' | 'textSize' | 'hanziSize'>;

/**
 * Puts the chosen theme and comfort settings on the page: colour variables,
 * data attributes that CSS keys on, and the browser chrome colour.
 */
export function applyAppearance(
  root: HTMLElement,
  settings: AppearanceSettings,
  environment: Environment,
): void {
  const themeId = resolveTheme(settings.theme, environment.prefersDark);
  const palette = THEMES[themeId];
  for (const [name, value] of Object.entries(themeVariables(palette, settings.calm))) {
    root.style.setProperty(name, value);
  }
  root.style.setProperty('--text-scale', TEXT_SCALE[settings.textSize]);
  root.style.setProperty('--hanzi-scale', HANZI_SCALE[settings.hanziSize]);
  root.style.colorScheme = palette.dark ? 'dark' : 'light';
  root.dataset['theme'] = themeId;
  // Light or dark, for drawings that keep their own colours (the flat scenes).
  root.dataset['scheme'] = palette.dark ? 'dark' : 'light';
  root.dataset['calm'] = settings.calm ? 'true' : 'false';
  const reduce =
    settings.motion === 'reduce' ||
    (settings.motion === 'system' && environment.prefersReducedMotion);
  root.dataset['motion'] = reduce ? 'reduce' : 'full';
  const meta = root.ownerDocument.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', palette.bg);
}

/** True when the page should not animate. */
export function motionReduced(root: HTMLElement = document.documentElement): boolean {
  return root.dataset['motion'] === 'reduce';
}

/**
 * Applies the saved appearance now, then again whenever the settings or the
 * device's dark mode or motion preference change. Returns a stop function.
 */
export function startAppearance(
  root: HTMLElement,
  store: {
    getState: () => AppearanceSettings;
    subscribe: (listener: (state: AppearanceSettings) => void) => () => void;
  },
): () => void {
  const apply = (): void => {
    applyAppearance(root, store.getState(), systemEnvironment());
  };
  apply();
  const unsubscribe = store.subscribe(apply);
  const queries =
    typeof window.matchMedia === 'function'
      ? ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)'].map((media) =>
          window.matchMedia(media),
        )
      : [];
  for (const query of queries) {
    query.addEventListener('change', apply);
  }
  return () => {
    unsubscribe();
    for (const query of queries) {
      query.removeEventListener('change', apply);
    }
  };
}
