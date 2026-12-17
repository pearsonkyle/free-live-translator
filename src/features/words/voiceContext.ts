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

// Syllable offsets are relative to the exact take, with an exclusive end.
export type Recording =
  | string
  | { src: string; solo: string }
  | {
      src: string;
      solo?: string | undefined;
      first: number;
      last: number;
      total: number;
      starts?: readonly number[] | undefined;
    };

export interface VoiceApi {
  castReady?: boolean;
  /**
   * True if some offline voice can read this language now, or, given a word
   * (and its reading), if there is a recording of it.
   */
  canSpeak: (language: ChineseVoice | 'en', text?: string, reading?: string) => boolean;
  /**
   * True if the word sounds pack has a recording of this Mandarin word in
   * this reading (numbered pinyin; its usual reading if none is given), or
   * of a lone character's syllable.
   */
  hasRecording: (text: string, reading?: string) => boolean;
  /**
   * Reads text aloud; rate 1 is normal speed. `onEnd` runs when the audio
   * finishes by itself, not when it is stopped or replaced; `onStart` when it
   * starts playing (`startedAt` is on the performance.now() clock, in ms).
   * A Mandarin word with a recording plays the recording: `reading`
   * (numbered pinyin) picks the reading of a word that has more than one.
   */
  speak: (
    text: string,
    language: ChineseVoice | 'en',
    rate?: number,
    onEnd?: () => void,
    onStart?: (timing: SpeechTiming) => void,
    reading?: string,
    pitch?: number,
    sid?: number,
    recording?: Recording,
    onUnavailable?: () => void,
  ) => void;
  stop: () => void;
  /** True from the request until the audio ends (approximately, for system voices). */
  speaking: boolean;
}

const NO_VOICE: VoiceApi = {
  canSpeak: () => false,
  hasRecording: () => false,
  speak: () => undefined,
  stop: () => undefined,
  speaking: false,
};

export const VoiceContext = createContext<VoiceApi>(NO_VOICE);

export function useVoice(): VoiceApi {
  return use(VoiceContext);
}
