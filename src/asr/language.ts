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

/** Characters that only occur in written Cantonese. */
const CANTONESE_MARKERS = /[唔喺嘅咗佢冇乜啲嘢哋嚟睇揾搵俾畀嗰咁噉㗎嘞喎係]/g;

/** Everyday Mandarin words that colloquial Cantonese writes differently. */
const MANDARIN_MARKERS = /[是的了这那他她们吗没么這們嗎沒麼]/g;

/** True if the text contains characters that only occur in written Cantonese. */
export function looksCantonese(text: string): boolean {
  return countMatches(text, CANTONESE_MARKERS) > 0;
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

/**
 * Mandarin or Cantonese, judged from the words, for when the recogniser is
 * told the language and so cannot report it. Text that shows neither (a short
 * "好。") keeps the previous label. Cantonese read aloud from formal written
 * Chinese has no Cantonese words and is labelled Mandarin.
 */
export function chineseVariety(text: string, previous: 'zh' | 'yue'): 'zh' | 'yue' {
  const cantonese = countMatches(text, CANTONESE_MARKERS);
  const mandarin = countMatches(text, MANDARIN_MARKERS);
  if (cantonese === 0 && mandarin === 0) {
    return previous;
  }
  return cantonese > 0 && cantonese >= mandarin ? 'yue' : 'zh';
}

/** Japanese kana or Korean hangul: text no one in these conversations writes. */
const KANA_OR_HANGUL = /[\u3040-\u30ff\u3130-\u318f\uac00-\ud7af]/;

export function hasKanaOrHangul(text: string): boolean {
  return KANA_OR_HANGUL.test(text);
}
