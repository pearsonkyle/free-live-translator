export const LANGUAGE_CODES = ['zh', 'yue', 'en', 'ja', 'ko', 'unknown'] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

const LABELS: Record<LanguageCode, string> = {
  zh: 'Mandarin',
  yue: 'Cantonese',
  en: 'English',
  ja: 'Japanese',
  ko: 'Korean',
  unknown: 'Unknown',
};

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && (LANGUAGE_CODES as readonly string[]).includes(value);
}

/** Parses SenseVoice's language tag, e.g. "<|yue|>", into a known code. */
export function parseLanguageTag(raw: unknown): LanguageCode {
  if (typeof raw !== 'string') {
    return 'unknown';
  }
  const match = /^\s*(?:<\|)?([a-z]{2,3})(?:\|>)?\s*$/i.exec(raw);
  const code = match?.[1]?.toLowerCase();
  return isLanguageCode(code) ? code : 'unknown';
}

export function languageLabel(code: LanguageCode): string {
  return LABELS[code];
}

/** Chinese is translated; English (and anything else) is shown as heard. */
export function needsTranslation(code: LanguageCode): boolean {
  return code === 'zh' || code === 'yue';
}
