import { describe, expect, it } from 'vitest';
import { MAX_SPEAK_LENGTH, parseTtsRequest, parseTtsResponse } from '../../src/tts/types';

describe('parseTtsRequest', () => {
  it('accepts well-formed requests', () => {
    expect(parseTtsRequest({ type: 'load', baseUrl: '/app/tts/', voiceId: 'en-ryan' })).toEqual({
      type: 'load',
      baseUrl: '/app/tts/',
      voiceId: 'en-ryan',
    });
    expect(
      parseTtsRequest({ type: 'download', baseUrl: '/tts/', voiceId: 'zh-huayan' }),
    ).not.toBeNull();
    expect(parseTtsRequest({ type: 'speak', id: 3, text: '你好', speed: 1 })).toEqual({
      type: 'speak',
      id: 3,
      text: '你好',
      speed: 1,
    });
  });

  it('rejects unknown voices, foreign URLs, empty or long text and odd speeds', () => {
    expect(parseTtsRequest({ type: 'load', baseUrl: '/tts/', voiceId: 'en-nobody' })).toBeNull();
    expect(
      parseTtsRequest({ type: 'load', baseUrl: 'https://evil.example/', voiceId: 'en-ryan' }),
    ).toBeNull();
    expect(parseTtsRequest({ type: 'load', baseUrl: '/a/../b/', voiceId: 'en-ryan' })).toBeNull();
    expect(parseTtsRequest({ type: 'speak', id: 1, text: '  ', speed: 1 })).toBeNull();
    expect(
      parseTtsRequest({ type: 'speak', id: 1, text: 'x'.repeat(MAX_SPEAK_LENGTH + 1), speed: 1 }),
    ).toBeNull();
    expect(parseTtsRequest({ type: 'speak', id: 1, text: 'hi', speed: 9 })).toBeNull();
    expect(parseTtsRequest({ type: 'speak', id: -1, text: 'hi', speed: 1 })).toBeNull();
    expect(parseTtsRequest({ type: 'speak', id: 1, text: 'hi', speed: Number.NaN })).toBeNull();
    expect(parseTtsRequest('speak')).toBeNull();
  });
});

describe('parseTtsResponse', () => {
  it('accepts audio, progress, ready and errors', () => {
    const samples = new Float32Array(10);
    expect(
      parseTtsResponse({ type: 'audio', id: 2, samples, sampleRate: 22050, ms: 300 }),
    ).toMatchObject({ type: 'audio', id: 2, sampleRate: 22050 });
    expect(
      parseTtsResponse({ type: 'progress', voiceId: 'en-ryan', loaded: 1, total: 2 }),
    ).not.toBeNull();
    expect(
      parseTtsResponse({ type: 'ready', voiceId: 'en-ryan', loadMs: 1, heapBytes: 2 }),
    ).not.toBeNull();
    expect(parseTtsResponse({ type: 'downloaded', voiceId: 'zh-huayan' })).not.toBeNull();
    expect(parseTtsResponse({ type: 'error', message: 'x'.repeat(900) })).toEqual({
      type: 'error',
      message: 'x'.repeat(500),
    });
    expect(parseTtsResponse({ type: 'error', id: 4, message: 'bad' })).toEqual({
      type: 'error',
      id: 4,
      message: 'bad',
    });
  });

  it('rejects malformed audio', () => {
    expect(
      parseTtsResponse({ type: 'audio', id: 2, samples: [0, 1], sampleRate: 22050, ms: 1 }),
    ).toBeNull();
    expect(
      parseTtsResponse({
        type: 'audio',
        id: 2,
        samples: new Float32Array(1),
        sampleRate: 1000,
        ms: 1,
      }),
    ).toBeNull();
    expect(parseTtsResponse({ type: 'downloaded', voiceId: 'x' })).toBeNull();
    expect(parseTtsResponse({ type: 'what' })).toBeNull();
  });
});
