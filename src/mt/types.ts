/** Longest text accepted for one translation request. */
export const MAX_SOURCE_LENGTH = 2000;

/** zh-en translates what is heard; en-zh translates what the user types to show someone. */
export const DIRECTIONS = ['zh-en', 'en-zh'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** Messages from the page to the translation worker. */
export type MtRequest =
  | { type: 'init'; baseUrl: string }
  | { type: 'translate'; id: number; text: string; direction: Direction };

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
