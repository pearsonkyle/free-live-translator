/** SenseVoice's audio event tag for an utterance. */
export const AUDIO_EVENTS = [
  'speech',
  'bgm',
  'applause',
  'laughter',
  'cry',
  'sneeze',
  'breath',
  'cough',
  'unknown',
] as const;
export type AudioEvent = (typeof AUDIO_EVENTS)[number];

/** Parses SenseVoice's event tag, e.g. "<|BGM|>". */
export function parseEventTag(raw: unknown): AudioEvent {
  if (typeof raw !== 'string') {
    return 'unknown';
  }
  const match = /^\s*(?:<\|)?([A-Za-z_]+)(?:\|>)?\s*$/.exec(raw);
  const name = match?.[1]?.toLowerCase();
  return (AUDIO_EVENTS as readonly string[]).includes(name ?? '')
    ? (name as AudioEvent)
    : 'unknown';
}

export interface Candidate {
  text: string;
  event: AudioEvent;
  durationSec: number;
}

/** Shorter than this is a click or a bump, not a word. */
const MIN_DURATION_SEC = 0.3;
/** Below this many characters, a non-speech tag is believed over the text. */
const MIN_CONTENT_WITH_EVENT = 4;

const FILLERS = new Set([
  '嗯',
  '啊',
  '呃',
  '哦',
  '噢',
  '唔',
  '诶',
  '欸',
  '哎',
  '唉',
  '呀',
  '哈',
  '嘿',
]);
const LATIN_FILLER = /^(?:u+h+|u+m+|m+|h+m+|a+h+|o+h+|e+r+|ha(?:ha)*|yeah|oh)$/i;

/** Letters, digits and CJK characters only: what is left once punctuation and spaces go. */
function content(text: string): string {
  return text.replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Decides whether a recognised segment is background sound rather than
 * something a person said to be translated. Speech over music is kept:
 * SenseVoice tags it "bgm" but still transcribes it correctly.
 */
export function isNoiseUtterance({ text, event, durationSec }: Candidate): boolean {
  const core = content(text);
  if (core === '') {
    return true;
  }
  if (durationSec < MIN_DURATION_SEC) {
    return true;
  }
  if (Array.from(core).every((char) => FILLERS.has(char)) || LATIN_FILLER.test(core)) {
    return true;
  }
  if (event !== 'speech' && event !== 'unknown') {
    // Latin words are several letters each; count them as one unit per word.
    const units = /^[\p{Script=Latin}\p{N}]+$/u.test(core)
      ? text.trim().split(/\s+/).length
      : Array.from(core).length;
    return units < MIN_CONTENT_WITH_EVENT;
  }
  return false;
}
