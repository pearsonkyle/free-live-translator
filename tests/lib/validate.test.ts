import { describe, expect, it } from 'vitest';
import {
  parseMtRequest,
  parseMtResponse,
  parseWorkerRequest,
  parseWorkerResponse,
} from '../../src/lib/validate';

describe('parseWorkerRequest', () => {
  it('accepts init with a safe base URL', () => {
    expect(parseWorkerRequest({ type: 'init', baseUrl: '/free-live-translator/sherpa/' })).toEqual({
      type: 'init',
      baseUrl: '/free-live-translator/sherpa/',
    });
  });

  it('accepts the Chinese only choice on init and rejects a non-boolean one', () => {
    expect(
      parseWorkerRequest({
        type: 'init',
        baseUrl: '/free-live-translator/sherpa/',
        chineseOnly: true,
      }),
    ).toEqual({ type: 'init', baseUrl: '/free-live-translator/sherpa/', chineseOnly: true });
    expect(
      parseWorkerRequest({
        type: 'init',
        baseUrl: '/free-live-translator/sherpa/',
        chineseOnly: 'yes',
      }),
    ).toBeNull();
  });

  it.each([
    'https://evil.example/sherpa/',
    '//evil.example/',
    '/a/../b/',
    'sherpa/',
    '/no-trailing-slash',
    7,
  ])('rejects init baseUrl %s', (baseUrl) => {
    expect(parseWorkerRequest({ type: 'init', baseUrl })).toBeNull();
  });

  it('accepts audio as a non-empty Float32Array', () => {
    const samples = new Float32Array(1600);
    expect(parseWorkerRequest({ type: 'audio', samples })).toEqual({ type: 'audio', samples });
  });

  it.each([[[0, 1]], [new Float32Array(0)], [new Int16Array(4)], [new Float32Array(16000 * 61)]])(
    'rejects bad audio payloads',
    (samples) => {
      expect(parseWorkerRequest({ type: 'audio', samples })).toBeNull();
    },
  );

  it('no longer accepts the removed noisy-place switch', () => {
    expect(parseWorkerRequest({ type: 'configure', noisy: true })).toBeNull();
  });

  it('accepts flush and reset', () => {
    expect(parseWorkerRequest({ type: 'flush' })).toEqual({ type: 'flush' });
    expect(parseWorkerRequest({ type: 'reset' })).toEqual({ type: 'reset' });
  });

  it.each([null, undefined, 'init', {}, { type: 'nope' }, []])('rejects %s', (msg) => {
    expect(parseWorkerRequest(msg)).toBeNull();
  });
});

describe('parseWorkerResponse', () => {
  it('accepts a well-formed utterance', () => {
    const msg = {
      type: 'utterance',
      text: '你好',
      lang: 'zh',
      startSec: 1,
      durationSec: 2,
      decodeMs: 300,
      rtf: 0.15,
    };
    expect(parseWorkerResponse(msg)).toEqual(msg);
  });

  it('rejects utterances with bad fields', () => {
    const base = {
      type: 'utterance',
      text: 'x',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 1,
      rtf: 1,
    };
    expect(parseWorkerResponse({ ...base, lang: 'klingon' })).toBeNull();
    expect(parseWorkerResponse({ ...base, text: 5 })).toBeNull();
    expect(parseWorkerResponse({ ...base, rtf: Number.NaN })).toBeNull();
    expect(parseWorkerResponse({ ...base, durationSec: -1 })).toBeNull();
    expect(parseWorkerResponse({ ...base, text: 'x'.repeat(20001) })).toBeNull();
  });

  it('accepts progress, ready, speech and error', () => {
    expect(
      parseWorkerResponse({ type: 'progress', stage: 'download', loaded: 5, total: 10 }),
    ).not.toBeNull();
    expect(
      parseWorkerResponse({
        type: 'ready',
        loadMs: 1200,
        downloadMs: 0,
        initMs: 1200,
        heapBytes: 5,
        modelBytes: 9,
        fromCache: true,
        version: '1.12.20',
      }),
    ).not.toBeNull();
    expect(parseWorkerResponse({ type: 'speech', active: true })).toEqual({
      type: 'speech',
      active: true,
    });
    expect(parseWorkerResponse({ type: 'flushed' })).toEqual({ type: 'flushed' });
    expect(parseWorkerResponse({ type: 'error', message: 'boom' })).toEqual({
      type: 'error',
      message: 'boom',
    });
  });

  it('rejects malformed progress, ready, speech and error', () => {
    expect(
      parseWorkerResponse({ type: 'progress', stage: 'hack', loaded: 5, total: 10 }),
    ).toBeNull();
    expect(
      parseWorkerResponse({ type: 'progress', stage: 'download', loaded: -1, total: 10 }),
    ).toBeNull();
    expect(parseWorkerResponse({ type: 'ready', loadMs: 'fast' })).toBeNull();
    expect(parseWorkerResponse({ type: 'speech', active: 'yes' })).toBeNull();
    expect(parseWorkerResponse({ type: 'error', message: {} })).toBeNull();
  });
});

describe('parseMtRequest', () => {
  it('accepts init and translate', () => {
    expect(parseMtRequest({ type: 'init', baseUrl: '/free-live-translator/mt/' })).toEqual({
      type: 'init',
      baseUrl: '/free-live-translator/mt/',
    });
    expect(parseMtRequest({ type: 'translate', id: 3, text: '你好', direction: 'en-zh' })).toEqual({
      type: 'translate',
      id: 3,
      text: '你好',
      direction: 'en-zh',
    });
  });

  it('accepts a Chinese target for English and a request to prepare it', () => {
    expect(
      parseMtRequest({
        type: 'translate',
        id: 4,
        text: 'Hi',
        direction: 'en-zh',
        target: 'cantonese',
      }),
    ).toEqual({ type: 'translate', id: 4, text: 'Hi', direction: 'en-zh', target: 'cantonese' });
    expect(parseMtRequest({ type: 'prepare', direction: 'en-zh' })).toEqual({
      type: 'prepare',
      direction: 'en-zh',
    });
  });

  it('rejects an unknown target or preparation', () => {
    expect(
      parseMtRequest({ type: 'translate', id: 4, text: 'Hi', direction: 'en-zh', target: 'wuu' }),
    ).toBeNull();
    expect(
      parseMtRequest({
        type: 'translate',
        id: 4,
        text: '你好',
        direction: 'zh-en',
        target: 'mandarin',
      }),
    ).toBeNull();
    expect(parseMtRequest({ type: 'prepare', direction: 'xx' })).toBeNull();
  });

  it('rejects bad input', () => {
    expect(parseMtRequest({ type: 'init', baseUrl: 'https://evil.example/' })).toBeNull();
    expect(parseMtRequest({ type: 'translate', id: -1, text: 'x', direction: 'en-zh' })).toBeNull();
    expect(
      parseMtRequest({ type: 'translate', id: 1.5, text: 'x', direction: 'en-zh' }),
    ).toBeNull();
    expect(parseMtRequest({ type: 'translate', id: 1, text: '', direction: 'en-zh' })).toBeNull();
    expect(
      parseMtRequest({ type: 'translate', id: 1, text: 'x'.repeat(2001), direction: 'en-zh' }),
    ).toBeNull();
    expect(parseMtRequest({ type: 'translate', id: 1, text: 5, direction: 'en-zh' })).toBeNull();
    expect(parseMtRequest({ type: 'translate', id: 1, text: 'x' })).toBeNull();
    expect(parseMtRequest({ type: 'translate', id: 1, text: 'x', direction: 'fr-de' })).toBeNull();
    expect(parseMtRequest(null)).toBeNull();
  });
});

describe('parseMtResponse', () => {
  it('accepts every message type', () => {
    expect(parseMtResponse({ type: 'progress', direction: 'en-zh', loaded: 1, total: 2 })).toEqual({
      type: 'progress',
      direction: 'en-zh',
      loaded: 1,
      total: 2,
    });
    expect(
      parseMtResponse({ type: 'ready', loadMs: 900, modelBytes: 5, fromCache: false }),
    ).toEqual({ type: 'ready', loadMs: 900, modelBytes: 5, fromCache: false });
    expect(parseMtResponse({ type: 'translation', id: 2, text: 'Hello', ms: 120 })).toEqual({
      type: 'translation',
      id: 2,
      text: 'Hello',
      ms: 120,
    });
    expect(parseMtResponse({ type: 'skipped', id: 2 })).toEqual({ type: 'skipped', id: 2 });
    expect(parseMtResponse({ type: 'error', message: 'x' })).toEqual({
      type: 'error',
      message: 'x',
    });
    expect(parseMtResponse({ type: 'error', id: 4, message: 'x' })).toEqual({
      type: 'error',
      id: 4,
      message: 'x',
    });
  });

  it('rejects malformed messages', () => {
    expect(parseMtResponse({ type: 'translation', id: 'a', text: 'Hello', ms: 1 })).toBeNull();
    expect(parseMtResponse({ type: 'translation', id: 1, text: {}, ms: 1 })).toBeNull();
    expect(
      parseMtResponse({ type: 'ready', loadMs: -1, modelBytes: 5, fromCache: false }),
    ).toBeNull();
    expect(parseMtResponse({ type: 'skipped' })).toBeNull();
    expect(parseMtResponse({ type: 'error', id: 'x', message: 'x' })).toBeNull();
    expect(parseMtResponse({ type: 'progress', loaded: 1, total: 2 })).toBeNull();
    expect(parseMtResponse('nope')).toBeNull();
  });
});

describe('partial messages from the speech worker', () => {
  it('accepts words so far, including the empty withdrawal', async () => {
    const { parseWorkerResponse } = await import('../../src/lib/validate');
    expect(parseWorkerResponse({ type: 'partial', text: '你好', lang: 'zh' })).toEqual({
      type: 'partial',
      text: '你好',
      lang: 'zh',
    });
    expect(parseWorkerResponse({ type: 'partial', text: '', lang: 'unknown' })).not.toBeNull();
  });

  it('rejects bad text or language', async () => {
    const { parseWorkerResponse } = await import('../../src/lib/validate');
    expect(parseWorkerResponse({ type: 'partial', text: 5, lang: 'zh' })).toBeNull();
    expect(parseWorkerResponse({ type: 'partial', text: 'x', lang: 'klingon' })).toBeNull();
    expect(parseWorkerResponse({ type: 'partial', text: 'x'.repeat(2001), lang: 'zh' })).toBeNull();
  });
});

describe('audio send time', () => {
  it('accepts a send time and rejects a bad one', async () => {
    const { parseWorkerRequest } = await import('../../src/lib/validate');
    const samples = new Float32Array(1600);
    expect(parseWorkerRequest({ type: 'audio', samples, sentAt: 1700000000000 })).toEqual({
      type: 'audio',
      samples,
      sentAt: 1700000000000,
    });
    expect(parseWorkerRequest({ type: 'audio', samples })).toEqual({ type: 'audio', samples });
    expect(parseWorkerRequest({ type: 'audio', samples, sentAt: 'now' })).toBeNull();
    expect(parseWorkerRequest({ type: 'audio', samples, sentAt: Number.NaN })).toBeNull();
    expect(parseWorkerRequest({ type: 'audio', samples, sentAt: -1 })).toBeNull();
  });
});

describe('previews request', () => {
  it('accepts a boolean only', async () => {
    const { parseWorkerRequest } = await import('../../src/lib/validate');
    expect(parseWorkerRequest({ type: 'previews', enabled: false })).toEqual({
      type: 'previews',
      enabled: false,
    });
    expect(parseWorkerRequest({ type: 'previews', enabled: 'no' })).toBeNull();
    expect(parseWorkerRequest({ type: 'previews' })).toBeNull();
  });
});
