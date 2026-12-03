/** Languages the interface can be shown in. Speech translation is separate. */
export const LOCALES = ['en', 'zh-Hans', 'zh-Hant'] as const;
export type Locale = (typeof LOCALES)[number];

const LOCALE_KEY = 'ui-language';

/**
 * The language the typing box takes, which follows the interface: someone
 * reading the app in Chinese types Chinese to show in English, and someone
 * reading it in English types English to show in Chinese.
 */
export function typingLanguage(locale: Locale): 'en' | 'zh' {
  return locale === 'en' ? 'en' : 'zh';
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Hong Kong, Macau and Taiwan write Traditional characters; so does most written Cantonese. */
const TRADITIONAL = /^(?:zh-(?:hant|hk|mo|tw)|yue)(?:-|$)/i;
const SIMPLIFIED_SCRIPT = /-hans(?:-|$)/i;

/**
 * The interface language a browser asks for: the first English or Chinese
 * entry in its language list decides, and anything else gets English.
 */
export function detectLocale(languages: readonly string[]): Locale {
  for (const tag of languages) {
    if (/^en(?:-|$)/i.test(tag)) {
      return 'en';
    }
    if (/^(?:zh|yue)(?:-|$)/i.test(tag)) {
      return TRADITIONAL.test(tag) && !SIMPLIFIED_SCRIPT.test(tag) ? 'zh-Hant' : 'zh-Hans';
    }
  }
  return 'en';
}

/** The interface language chosen on this browser, or null if none was chosen. */
export function readLocale(storage: Storage | null): Locale | null {
  try {
    const value = storage?.getItem(LOCALE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLocale(storage: Storage | null, locale: Locale): void {
  try {
    storage?.setItem(LOCALE_KEY, locale);
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}
