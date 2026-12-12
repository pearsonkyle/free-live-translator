import { describe, expect, it } from 'vitest';
import { summarise } from '../../../src/asr/metrics';
import { buildReport, type SpikeSnapshot } from '../../../src/features/translator/spikeReport';

const snapshot: SpikeSnapshot = {
  appVersion: '0.2.0',
  userAgent: 'TestAgent/1.0',
  standalone: true,
  crossOriginIsolated: false,
  inputSampleRate: 48000,
  myEnglish: 'cantonese',
  chineseOnly: true,
  batterySaver: false,
  ready: {
    type: 'ready',
    loadMs: 5200,
    downloadMs: 4000,
    initMs: 1200,
    heapBytes: 512 * 1048576,
    modelBytes: 240 * 1048576,
    fromCache: false,
    version: '1.12.20',
  },
  listeningSec: 605,
  // One 2 s Mandarin utterance decoded in 400 ms, one 4 s Cantonese in 1200 ms.
  summary: summarise([
    { durationSec: 2, decodeMs: 400 },
    { durationSec: 4, decodeMs: 1200 },
  ]),
  languages: { zh: 1, yue: 1 },
  mt: { type: 'ready', loadMs: 6500, modelBytes: 128 * 1048576, fromCache: true },
  translations: { done: 2, skipped: 1, failed: 0, meanMs: 345.4 },
  previousCrashSec: 120,
  errors: ['boom'],
};

describe('buildReport', () => {
  const report = buildReport(snapshot);

  it('says whether the language was fixed to Chinese', () => {
    expect(report).toContain('Chinese only: on');
  });

  it('says what my English is translated into', () => {
    expect(report).toContain('Translate my English: cantonese');
  });

  it('includes the gate numbers', () => {
    expect(report).toContain('Mean RTF: 0.267');
    expect(report).toContain('Worst RTF: 0.300');
    expect(report).toContain('Gate (mean RTF <= 0.5): PASS');
  });

  it('includes load time, memory and environment', () => {
    expect(report).toContain('Model load: 5.2 s (download 4.0 s, init 1.2 s, from network)');
    expect(report).toContain('WASM heap: 512 MB');
    expect(report).toContain('Mode: home screen (standalone)');
    expect(report).toContain('Cross-origin isolated: no');
    expect(report).toContain('Mic sample rate: 48000 Hz');
    expect(report).toContain('Listening time: 10 min 5 s');
    expect(report).toContain('TestAgent/1.0');
  });

  it('counts languages, crashes and errors', () => {
    expect(report).toContain('Mandarin: 1');
    expect(report).toContain('Cantonese: 1');
    expect(report).toContain('Previous session was killed after 2 min 0 s');
    expect(report).toContain('boom');
  });

  it('includes translation stats', () => {
    expect(report).toContain('Translation model: 6.5 s (from cache), 128 MB');
    expect(report).toContain('Translations: 2 done, 1 skipped, 0 failed, mean 345 ms');
  });

  it('handles a session where the model never loaded', () => {
    const empty = buildReport({
      ...snapshot,
      ready: null,
      mt: null,
      summary: summarise([]),
      languages: {},
      previousCrashSec: null,
      errors: [],
    });
    expect(empty).toContain('Model load: not loaded');
    expect(empty).toContain('Utterances: 0');
    expect(empty).toContain('Translation model: not loaded');
  });
});
