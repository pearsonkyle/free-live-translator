import { describe, expect, it } from 'vitest';
import { parseWorkerRequest, parseWorkerResponse } from '../../src/lib/validate';

describe('parseWorkerRequest', () => {
  it('accepts init with a safe base URL', () => {
    expect(parseWorkerRequest({ type: 'init', baseUrl: '/translation-website/sherpa/' })).toEqual({
      type: 'init',
      baseUrl: '/translation-website/sherpa/',
    });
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
