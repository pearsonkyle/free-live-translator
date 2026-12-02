import type { LanguageCode } from './language';

/** Messages from the page to the ASR worker. */
export type WorkerRequest =
  /** `chineseOnly` fixes the recogniser's language; it cannot change after loading. */
  | { type: 'init'; baseUrl: string; chineseOnly?: boolean }
  /** `sentAt` (Date.now() on the page) lets the worker see how far behind it is. */
  | { type: 'audio'; samples: Float32Array; sentAt?: number }
  /** Switches between normal and noisy-room speech detection. */
  | { type: 'configure'; noisy: boolean }
  /** Turns the words-so-far previews on or off (off saves battery). */
  | { type: 'previews'; enabled: boolean }
  | { type: 'flush' }
  | { type: 'reset' };

export const PROGRESS_STAGES = ['download', 'init'] as const;
export type ProgressStage = (typeof PROGRESS_STAGES)[number];

export interface ProgressMessage {
  type: 'progress';
  stage: ProgressStage;
  loaded: number;
  total: number;
}

export interface ReadyMessage {
  type: 'ready';
  /** Total time from init request to ready. */
  loadMs: number;
  downloadMs: number;
  initMs: number;
  /** WebAssembly heap size after the models are loaded. */
  heapBytes: number;
  modelBytes: number;
  fromCache: boolean;
  version: string;
}

export interface UtteranceMessage {
  type: 'utterance';
  text: string;
  lang: LanguageCode;
  /** Offset of the utterance from the start of listening. */
  startSec: number;
  durationSec: number;
  decodeMs: number;
  rtf: number;
}

/**
 * The words recognised so far in speech that has not finished yet. Replaced by
 * the next partial or by the utterance; empty text withdraws it.
 */
export interface PartialMessage {
  type: 'partial';
  text: string;
  lang: LanguageCode;
}

/** Messages from the ASR worker to the page. */
export type WorkerResponse =
  | ProgressMessage
  | ReadyMessage
  | UtteranceMessage
  | PartialMessage
  | { type: 'speech'; active: boolean }
  | { type: 'error'; message: string };
