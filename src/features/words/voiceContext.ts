import { createContext, use } from 'react';

export type ChineseVoice = 'mandarin' | 'cantonese';

export interface VoiceApi {
  /** True if some offline voice can read this language now. */
  canSpeak: (language: ChineseVoice) => boolean;
  /**
   * Reads text aloud; rate 1 is normal speed. `onEnd` runs when the audio
   * finishes by itself, not when it is stopped or replaced.
   */
  speak: (text: string, language: ChineseVoice, rate?: number, onEnd?: () => void) => void;
  stop: () => void;
  /** True from the request until the audio ends (approximately, for system voices). */
  speaking: boolean;
}

const NO_VOICE: VoiceApi = {
  canSpeak: () => false,
  speak: () => undefined,
  stop: () => undefined,
  speaking: false,
};

export const VoiceContext = createContext<VoiceApi>(NO_VOICE);

export function useVoice(): VoiceApi {
  return use(VoiceContext);
}
