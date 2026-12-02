import type { ChineseTarget } from './target';

/** Longest text accepted for one translation request. */
export const MAX_SOURCE_LENGTH = 2000;

/**
 * zh-en translates Chinese that is heard; en-zh translates the user's English,
 * typed or spoken, to show someone.
 */
export const DIRECTIONS = ['zh-en', 'en-zh'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** Messages from the page to the translation worker. */
export type MtRequest =
  | { type: 'init'; baseUrl: string }
  /** `target` picks Mandarin or Cantonese output; only for en-zh (default Mandarin). */
  | { type: 'translate'; id: number; text: string; direction: Direction; target?: ChineseTarget }
  /** Loads a direction's model ahead of its first use (downloads it if needed). */
  | { type: 'prepare'; direction: Direction };

export interface MtReadyMessage {
  type: 'ready';
  loadMs: number;
  modelBytes: number;
  fromCache: boolean;
}

export interface TranslationMessage {
  type: 'translation';
  /** The id given in the matching translate request. */
  id: number;
  text: string;
  ms: number;
}

/** Messages from the translation worker to the page. */
export type MtResponse =
  /** Download progress for one direction's model. */
  | { type: 'progress'; direction: Direction; loaded: number; total: number }
  | MtReadyMessage
  | TranslationMessage
  /** Dropped because the queue fell too far behind live speech. */
  | { type: 'skipped'; id: number }
  | { type: 'error'; id?: number; message: string };
