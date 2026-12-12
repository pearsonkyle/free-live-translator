import { createContext, use } from 'react';

export type ChineseVoice = 'mandarin' | 'cantonese';

/**
 * How a line is being said, as it starts, so a face can move its lips in
 * time: our own voices give their audio; a voice built into the device only
 * says when it starts.
 */
export type SpeechTiming =
  | { kind: 'audio'; samples: Float32Array; sampleRate: number; startedAt: number }
  | { kind: 'system'; rate: number; startedAt: number };

export interface VoiceApi {
  /** True if some offline voice can read this language now. */
  canSpeak: (language: ChineseVoice) => boolean;
  /**
   * Reads text aloud; rate 1 is normal speed. `onEnd` runs when the audio
   * finishes by itself, not when it is stopped or replaced; `onStart` when it
   * starts playing (`startedAt` is on the performance.now() clock, in ms).
   */
  speak: (
    text: string,
    language: ChineseVoice,
    rate?: number,
    onEnd?: () => void,
    onStart?: (timing: SpeechTiming) => void,
  ) => void;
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
