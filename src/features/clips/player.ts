import type { ClipLine } from '../../content/clips';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { displayPinyin, type ReadingKind } from '../words/reading';
import type { SaveRequest } from '../words/saved';

/** Playback speeds the Slow button steps through. */
export const RATES = [1, 0.75, 0.5] as const;
export type Rate = (typeof RATES)[number] | 0.85;

export function nextRate(rate: Rate, teaching = false): Rate {
  if (teaching && rate === 1) return 0.85;
  if (rate === 0.85) return 0.75;
  return RATES[(RATES.indexOf(rate) + 1) % RATES.length] ?? 1;
}

export const clipProgressId = (id: string): string => `clip:${id}`;

/**
 * What plays the lines of a clip: the device's voice for a scene, the media
 * element for the learner's own file, the embedded player for online video.
 */
export interface LinePlayer {
  /** False when lines cannot be played here (no voice, or a site we cannot control). */
  ready: boolean;
  /** Plays one line; `onEnd` runs when it finishes by itself, not when stopped. */
  play: (
    line: ClipLine,
    index: number,
    rate: Rate,
    onEnd: () => void,
    onUnavailable?: () => void,
  ) => void;
  stop: () => void;
}

/** A keyboard shortcut of the player. */
export type ClipKey = 'toggle' | 'previous' | 'next' | 'loop' | 'slow' | 'translation';

const KEYS: Readonly<Record<string, ClipKey>> = {
  ' ': 'toggle',
  ArrowLeft: 'previous',
  ArrowRight: 'next',
  l: 'loop',
  L: 'loop',
  s: 'slow',
  S: 'slow',
  t: 'translation',
  T: 'translation',
};

/**
 * The shortcut for a key press, or null when the key belongs to something
 * else: a text field, a menu, an open dialog, or (for Space) a focused button
 * that Space already presses.
 */
export function clipKey(event: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  target: EventTarget | null;
}): ClipKey | null {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  const action = KEYS[event.key];
  if (!action) {
    return null;
  }
  const target = event.target instanceof Element ? event.target : null;
  if (
    target?.closest('input, textarea, select, [contenteditable="true"], dialog, [role="dialog"]')
  ) {
    return null;
  }
  if (action === 'toggle' && target?.closest('button, a, summary, [role="button"]')) {
    return null;
  }
  return action;
}

/** What saving the focus word of a line keeps: its reading, meaning, line and time. */
export function focusSave(
  clipId: string,
  line: ClipLine,
  word: string,
  dictionary: Dictionary | null,
  kind: ReadingKind,
  lang: SaveRequest['lang'],
): SaveRequest {
  const entry = dictionary?.first(word) ?? null;
  const romanisation = entry
    ? kind === 'jyutping' && entry.jyutping !== ''
      ? entry.jyutping
      : displayPinyin(entry.pinyin)
    : '';
  return {
    word: entry?.simplified ?? word,
    romanisation: line.hint?.reading ?? romanisation,
    gloss: line.hint?.meaning ?? (entry ? entry.definitions.slice(0, 3).join('; ') : ''),
    lang,
    sentence: line.zh,
    translation: line.en,
    source: `clip:${clipId}`,
    time: line.start,
  };
}

/** The reading of a word for its chip: pinyin with marks, or Jyutping. */
export function chipReading(
  dictionary: Dictionary | null,
  word: string,
  kind: ReadingKind,
): string {
  const entry = dictionary?.first(word) ?? null;
  if (!entry) {
    return '';
  }
  return kind === 'jyutping' && entry.jyutping !== ''
    ? entry.jyutping
    : displayPinyin(entry.pinyin);
}

export function chipGloss(dictionary: Dictionary | null, word: string): string {
  return dictionary?.first(word)?.definitions[0] ?? '';
}
