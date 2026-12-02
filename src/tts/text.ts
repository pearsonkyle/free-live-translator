import type { SpokenLanguage } from './voices';

/** Chinese punctuation the Chinese voices read safely, as pauses. */
const KEEP = '，。？！、…';
const TO_FULL_WIDTH: Record<string, string> = {
  ',': '，',
  '.': '。',
  '?': '？',
  '!': '！',
  ';': '，',
  ':': '，',
  '；': '，',
  '：': '，',
  '﹐': '，',
  '｡': '。',
};

/**
 * Makes text safe for a Chinese voice. The Mandarin voice's espeak-ng
 * front end in sherpa-onnx 1.12.20 crashes (memory access out of bounds) on
 * ASCII punctuation next to Chinese, decimal points and times ("3.5", "9:30"),
 * quotes and brackets. Those become Chinese pauses or are dropped; numbers
 * keep their meaning ("3.5" is read "3点5"). English text is left alone.
 */
export function prepareForSpeech(text: string, language: SpokenLanguage): string {
  if (language === 'en') {
    return text.trim();
  }
  const out = text
    // 3.5 and 9:30 are read as 3点5 and 9点30.
    .replace(/(\d)\s*[.:：．]\s*(?=\d)/g, '$1点')
    .replace(/[,.?!;:；：﹐｡]/g, (mark) => TO_FULL_WIDTH[mark] ?? '，')
    // Anything else that is not a letter, digit, space or kept pause is dropped;
    // brackets and dashes become a pause.
    .replace(/[()（）[\]【】〔〕《》〈〉—–-]/g, '，')
    .replace(new RegExp(`[^\\p{L}\\p{N}\\s${KEEP}]`, 'gu'), '')
    // One pause at a time, none at the start.
    .replace(new RegExp(`([${KEEP}])[${KEEP}\\s]*`, 'g'), '$1')
    .replace(new RegExp(`^[\\s${KEEP}]+`), '')
    .replace(/\s+/g, ' ')
    .trim();
  return out;
}
