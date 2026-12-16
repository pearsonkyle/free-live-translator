import { isSafeBaseUrl } from '../lib/validate';
import { isVoiceId } from './voices';

/** Longest text spoken in one request. */
export const MAX_SPEAK_LENGTH = 1000;
/** Speaking rate limits (1 is the voice's normal pace). */
export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2;
/** Longest speech accepted back from the worker: two minutes at 48 kHz. */
const MAX_SAMPLES = 48000 * 120;

/** Messages from the page to a speech output worker. */
export type TtsRequest =
  /** Stores the voice (and the shared runtime) on the device without loading it. */
  | { type: 'download'; baseUrl: string; voiceId: string }
  /** Downloads if needed, then loads the voice; one voice per worker. */
  | { type: 'load'; baseUrl: string; voiceId: string }
  | { type: 'speak'; id: number; text: string; speed: number; sid?: number };

/** Messages from a speech output worker to the page. */
export type TtsResponse =
  | { type: 'progress'; voiceId: string; loaded: number; total: number }
  | { type: 'downloaded'; voiceId: string }
  | { type: 'ready'; voiceId: string; loadMs: number; heapBytes: number }
  | { type: 'audio'; id: number; samples: Float32Array; sampleRate: number; ms: number }
  | { type: 'error'; id?: number; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Validates a message arriving in the speech output worker. Returns null if malformed. */
export function parseTtsRequest(msg: unknown): TtsRequest | null {
  if (!isRecord(msg)) {
    return null;
  }
  const { type } = msg;
  if (type === 'download' || type === 'load') {
    const { baseUrl, voiceId } = msg;
    return isSafeBaseUrl(baseUrl) && isVoiceId(voiceId) ? { type, baseUrl, voiceId } : null;
  }
  if (type === 'speak') {
    const { id, text, speed, sid } = msg;
    if (sid !== undefined && (!isId(sid) || sid >= 174)) return null;
    if (
      !isId(id) ||
      typeof text !== 'string' ||
      text.trim() === '' ||
      text.length > MAX_SPEAK_LENGTH ||
      typeof speed !== 'number' ||
      !(speed >= MIN_SPEED && speed <= MAX_SPEED)
    ) {
      return null;
    }
    return { type, id, text, speed, ...(sid === undefined ? {} : { sid }) };
  }
  return null;
}

/** Validates a message from the speech output worker. Returns null if malformed. */
export function parseTtsResponse(msg: unknown): TtsResponse | null {
  if (!isRecord(msg)) {
    return null;
  }
  switch (msg['type']) {
    case 'progress': {
      const { voiceId, loaded, total } = msg;
      return isVoiceId(voiceId) && isCount(loaded) && isCount(total)
        ? { type: 'progress', voiceId, loaded, total }
        : null;
    }
    case 'downloaded': {
      const { voiceId } = msg;
      return isVoiceId(voiceId) ? { type: 'downloaded', voiceId } : null;
    }
    case 'ready': {
      const { voiceId, loadMs, heapBytes } = msg;
      return isVoiceId(voiceId) && isCount(loadMs) && isCount(heapBytes)
        ? { type: 'ready', voiceId, loadMs, heapBytes }
        : null;
    }
    case 'audio': {
      const { id, samples, sampleRate, ms } = msg;
      return isId(id) &&
        samples instanceof Float32Array &&
        samples.length <= MAX_SAMPLES &&
        isCount(sampleRate) &&
        sampleRate >= 8000 &&
        sampleRate <= 48000 &&
        isCount(ms)
        ? { type: 'audio', id, samples, sampleRate, ms }
        : null;
    }
    case 'error': {
      const { id, message } = msg;
      if (typeof message !== 'string') {
        return null;
      }
      const text = message.slice(0, 500);
      if (id === undefined) {
        return { type: 'error', message: text };
      }
      return isId(id) ? { type: 'error', id, message: text } : null;
    }
    default:
      return null;
  }
}
