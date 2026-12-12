import { isLanguageCode } from '../asr/language';
import {
  PROGRESS_STAGES,
  type ProgressStage,
  type WorkerRequest,
  type WorkerResponse,
} from '../asr/types';
import {
  DIRECTIONS,
  MAX_SOURCE_LENGTH,
  type Direction,
  type MtRequest,
  type MtResponse,
} from '../mt/types';
import { isChineseTarget } from '../mt/target';

/** Longest audio message accepted by the worker (60 s at 16 kHz). */
const MAX_AUDIO_SAMPLES = 16000 * 60;
const MAX_TEXT_LENGTH = 20000;
const SAFE_BASE_URL = /^\/(?:[A-Za-z0-9._~-]+\/)*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH;
}

/** A same-origin absolute directory path such as "/free-live-translator/sherpa/". */
export function isSafeBaseUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    SAFE_BASE_URL.test(value) &&
    !value.split('/').some((part) => part === '..' || part === '.')
  );
}

/** Longest partial transcript accepted from the ASR worker. */
const MAX_PARTIAL_LENGTH = 2000;

/** Validates a message arriving in the ASR worker. Returns null if malformed. */
export function parseWorkerRequest(msg: unknown): WorkerRequest | null {
  if (!isRecord(msg)) {
    return null;
  }
  switch (msg['type']) {
    case 'init': {
      const chineseOnly = msg['chineseOnly'];
      if (!isSafeBaseUrl(msg['baseUrl'])) {
        return null;
      }
      if (chineseOnly === undefined) {
        return { type: 'init', baseUrl: msg['baseUrl'] };
      }
      return typeof chineseOnly === 'boolean'
        ? { type: 'init', baseUrl: msg['baseUrl'], chineseOnly }
        : null;
    }
    case 'audio': {
      const samples = msg['samples'];
      const sentAt = msg['sentAt'];
      if (
        !(samples instanceof Float32Array) ||
        samples.length === 0 ||
        samples.length > MAX_AUDIO_SAMPLES ||
        (sentAt !== undefined && !isCount(sentAt))
      ) {
        return null;
      }
      return sentAt === undefined ? { type: 'audio', samples } : { type: 'audio', samples, sentAt };
    }
    case 'previews':
      return typeof msg['enabled'] === 'boolean'
        ? { type: 'previews', enabled: msg['enabled'] }
        : null;
    case 'flush':
      return { type: 'flush' };
    case 'reset':
      return { type: 'reset' };
    default:
      return null;
  }
}

/** Validates a message arriving from the ASR worker. Returns null if malformed. */
export function parseWorkerResponse(msg: unknown): WorkerResponse | null {
  if (!isRecord(msg)) {
    return null;
  }
  switch (msg['type']) {
    case 'progress': {
      const { stage, loaded, total } = msg;
      return typeof stage === 'string' &&
        (PROGRESS_STAGES as readonly string[]).includes(stage) &&
        isCount(loaded) &&
        isCount(total)
        ? { type: 'progress', stage: stage as ProgressStage, loaded, total }
        : null;
    }
    case 'ready': {
      const { loadMs, downloadMs, initMs, heapBytes, modelBytes, fromCache, version } = msg;
      return isCount(loadMs) &&
        isCount(downloadMs) &&
        isCount(initMs) &&
        isCount(heapBytes) &&
        isCount(modelBytes) &&
        typeof fromCache === 'boolean' &&
        isText(version)
        ? { type: 'ready', loadMs, downloadMs, initMs, heapBytes, modelBytes, fromCache, version }
        : null;
    }
    case 'utterance': {
      const { text, lang, startSec, durationSec, decodeMs, rtf } = msg;
      return isText(text) &&
        isLanguageCode(lang) &&
        isCount(startSec) &&
        isCount(durationSec) &&
        isCount(decodeMs) &&
        isCount(rtf)
        ? { type: 'utterance', text, lang, startSec, durationSec, decodeMs, rtf }
        : null;
    }
    case 'partial': {
      const { text, lang } = msg;
      return typeof text === 'string' && text.length <= MAX_PARTIAL_LENGTH && isLanguageCode(lang)
        ? { type: 'partial', text, lang }
        : null;
    }
    case 'speech':
      return typeof msg['active'] === 'boolean' ? { type: 'speech', active: msg['active'] } : null;
    case 'flushed':
      return { type: 'flushed' };
    case 'error':
      return isText(msg['message']) ? { type: 'error', message: msg['message'] } : null;
    default:
      return null;
  }
}

function isDirection(value: unknown): value is Direction {
  return typeof value === 'string' && (DIRECTIONS as readonly string[]).includes(value);
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Validates a message arriving in the translation worker. Returns null if malformed. */
export function parseMtRequest(msg: unknown): MtRequest | null {
  if (!isRecord(msg)) {
    return null;
  }
  switch (msg['type']) {
    case 'init':
      return isSafeBaseUrl(msg['baseUrl']) ? { type: 'init', baseUrl: msg['baseUrl'] } : null;
    case 'translate': {
      const { id, text, direction, target } = msg;
      if (
        !isId(id) ||
        typeof text !== 'string' ||
        text.length === 0 ||
        text.length > MAX_SOURCE_LENGTH ||
        !isDirection(direction)
      ) {
        return null;
      }
      if (target === undefined) {
        return { type: 'translate', id, text, direction };
      }
      // Only Chinese output has a choice of variety.
      return direction === 'en-zh' && isChineseTarget(target)
        ? { type: 'translate', id, text, direction, target }
        : null;
    }
    case 'prepare':
      return isDirection(msg['direction'])
        ? { type: 'prepare', direction: msg['direction'] }
        : null;
    default:
      return null;
  }
}

/** Validates a message arriving from the translation worker. Returns null if malformed. */
export function parseMtResponse(msg: unknown): MtResponse | null {
  if (!isRecord(msg)) {
    return null;
  }
  switch (msg['type']) {
    case 'progress': {
      const { direction, loaded, total } = msg;
      return isDirection(direction) && isCount(loaded) && isCount(total)
        ? { type: 'progress', direction, loaded, total }
        : null;
    }
    case 'ready': {
      const { loadMs, modelBytes, fromCache } = msg;
      return isCount(loadMs) && isCount(modelBytes) && typeof fromCache === 'boolean'
        ? { type: 'ready', loadMs, modelBytes, fromCache }
        : null;
    }
    case 'translation': {
      const { id, text, ms } = msg;
      return isId(id) && isText(text) && isCount(ms) ? { type: 'translation', id, text, ms } : null;
    }
    case 'skipped':
      return isId(msg['id']) ? { type: 'skipped', id: msg['id'] } : null;
    case 'error': {
      const { id, message } = msg;
      if (!isText(message) || (id !== undefined && !isId(id))) {
        return null;
      }
      return id === undefined ? { type: 'error', message } : { type: 'error', id, message };
    }
    default:
      return null;
  }
}
