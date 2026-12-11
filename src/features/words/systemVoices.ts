import type { SpokenLanguage } from '../../tts/voices';

/**
 * Voices built into the device. Only those that run on the device
 * (localService) are used: a network voice would send the text elsewhere.
 */

const PATTERNS: Record<Exclude<SpokenLanguage, 'en'>, RegExp[]> = {
  mandarin: [/^(zh[-_](CN|SG|Hans)|cmn)/i, /^zh$/i, /^zh[-_]TW/i],
  cantonese: [/^(zh[-_]HK|yue)/i],
};

export function pickSystemVoice(
  voices: readonly SpeechSynthesisVoice[],
  language: Exclude<SpokenLanguage, 'en'>,
): SpeechSynthesisVoice | null {
  const local = voices.filter((voice) => voice.localService);
  for (const pattern of PATTERNS[language]) {
    const found = local.find((voice) => pattern.test(voice.lang));
    if (found) {
      return found;
    }
  }
  return null;
}

export function systemSynthesis(): SpeechSynthesis | null {
  return typeof globalThis.speechSynthesis === 'undefined' ? null : globalThis.speechSynthesis;
}
