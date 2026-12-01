import { describe, expect, it, vi } from 'vitest';
import { Segmenter, VAD_WINDOW, type RecognizerLike, type VadLike } from '../../src/asr/segmenter';
import type { UtteranceMessage } from '../../src/asr/types';

/** Fake VAD: emits one segment of the audio seen so far each time `cutAfter` windows arrive. */
function fakeVad(cutAfter: number): VadLike & { windows: number; flushed: number } {
  const queue: { samples: Float32Array; start: number }[] = [];
  let sinceCut = 0;
  let total = 0;
  const vad = {
    windows: 0,
    flushed: 0,
    acceptWaveform(samples: Float32Array): void {
      expect(samples.length).toBe(VAD_WINDOW);
      vad.windows += 1;
      sinceCut += 1;
      total += samples.length;
      if (sinceCut === cutAfter) {
        queue.push({
          samples: new Float32Array(cutAfter * VAD_WINDOW),
          start: total - cutAfter * VAD_WINDOW,
        });
        sinceCut = 0;
      }
    },
    isDetected: (): boolean => sinceCut > 0,
    isEmpty: (): boolean => queue.length === 0,
    front: () => {
      const seg = queue[0];
      if (!seg) throw new Error('empty');
      return seg;
    },
    pop(): void {
      queue.shift();
    },
    flush(): void {
      vad.flushed += 1;
      if (sinceCut > 0) {
        queue.push({ samples: new Float32Array(sinceCut * VAD_WINDOW), start: 0 });
        sinceCut = 0;
      }
    },
    reset(): void {
      queue.length = 0;
      sinceCut = 0;
    },
  };
  return vad;
}

function fakeRecognizer(result: unknown): RecognizerLike & { freed: number } {
  const rec = {
    freed: 0,
    createStream: () => ({
      acceptWaveform: vi.fn(),
      free(): void {
        rec.freed += 1;
      },
    }),
    decode: vi.fn(),
    getResult: () => result,
  };
  return rec;
}

describe('Segmenter', () => {
  it('feeds the VAD in fixed windows regardless of chunk size', () => {
    const vad = fakeVad(1000);
    const seg = new Segmenter(vad, fakeRecognizer({}), { onUtterance: vi.fn() });
    seg.push(new Float32Array(1600));
    expect(vad.windows).toBe(3);
    seg.push(new Float32Array(1600));
    expect(vad.windows).toBe(6);
  });

  it('decodes each VAD segment and reports text, language and timings', () => {
    const utterances: UtteranceMessage[] = [];
    let clock = 1000;
    const rec = fakeRecognizer({ text: ' 你好 ', lang: '<|yue|>' });
    const seg = new Segmenter(fakeVad(10), rec, {
      onUtterance: (u) => utterances.push(u),
      now: () => {
        clock += 80;
        return clock;
      },
    });
    seg.push(new Float32Array(VAD_WINDOW * 10));
    expect(utterances).toHaveLength(1);
    const u = utterances[0];
    expect(u?.text).toBe('你好');
    expect(u?.lang).toBe('yue');
    expect(u?.durationSec).toBeCloseTo(0.32);
    expect(u?.decodeMs).toBe(80);
    expect(u?.rtf).toBeCloseTo(0.25);
    expect(u?.startSec).toBe(0);
    expect(rec.freed).toBe(1);
  });

  it('skips empty transcripts but still frees the stream', () => {
    const onUtterance = vi.fn();
    const rec = fakeRecognizer({ text: '', lang: '<|zh|>' });
    new Segmenter(fakeVad(2), rec, { onUtterance }).push(new Float32Array(VAD_WINDOW * 2));
    expect(onUtterance).not.toHaveBeenCalled();
    expect(rec.freed).toBe(1);
  });

  it('tolerates malformed recognizer output', () => {
    const utterances: UtteranceMessage[] = [];
    const seg = new Segmenter(fakeVad(10), fakeRecognizer({ text: 'hi there', lang: 7 }), {
      onUtterance: (u) => utterances.push(u),
    });
    seg.push(new Float32Array(VAD_WINDOW * 10));
    expect(utterances[0]?.lang).toBe('unknown');
  });

  it('reports speech start and end once each', () => {
    const onSpeech = vi.fn();
    const seg = new Segmenter(fakeVad(3), fakeRecognizer({ text: 'x' }), {
      onUtterance: vi.fn(),
      onSpeech,
    });
    seg.push(new Float32Array(VAD_WINDOW * 2));
    seg.push(new Float32Array(VAD_WINDOW));
    expect(onSpeech.mock.calls).toEqual([[true], [false]]);
  });

  it('flush decodes speech that is still open', () => {
    const onUtterance = vi.fn();
    const vad = fakeVad(100);
    const seg = new Segmenter(vad, fakeRecognizer({ text: 'tail', lang: '<|en|>' }), {
      onUtterance,
    });
    seg.push(new Float32Array(VAD_WINDOW * 12));
    expect(onUtterance).not.toHaveBeenCalled();
    seg.flush();
    expect(vad.flushed).toBe(1);
    expect(onUtterance).toHaveBeenCalledTimes(1);
  });

  it('drops background sounds and reports that it did', () => {
    const onUtterance = vi.fn();
    const onDropped = vi.fn();
    const rec = fakeRecognizer({ text: '嗯。', lang: '<|zh|>', event: '<|Speech|>' });
    new Segmenter(fakeVad(10), rec, { onUtterance, onDropped }).push(
      new Float32Array(VAD_WINDOW * 10),
    );
    expect(onUtterance).not.toHaveBeenCalled();
    expect(onDropped).toHaveBeenCalledTimes(1);
    expect(rec.freed).toBe(1);
  });

  it('keeps speech over background music', () => {
    const onUtterance = vi.fn();
    const rec = fakeRecognizer({ text: '你今天去哪里？', lang: '<|zh|>', event: '<|BGM|>' });
    new Segmenter(fakeVad(10), rec, { onUtterance }).push(new Float32Array(VAD_WINDOW * 10));
    expect(onUtterance).toHaveBeenCalledTimes(1);
  });

  it('can switch to a different VAD', () => {
    const first = Object.assign(fakeVad(1000), { free: vi.fn() });
    const second = fakeVad(1000);
    const seg = new Segmenter(first, fakeRecognizer({}), { onUtterance: vi.fn() });
    seg.push(new Float32Array(VAD_WINDOW + 100));
    seg.setVad(second);
    expect(first.free).toHaveBeenCalled();
    seg.push(new Float32Array(VAD_WINDOW));
    expect(first.windows).toBe(1);
    expect(second.windows).toBe(1);
  });
});
