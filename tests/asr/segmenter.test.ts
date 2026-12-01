import { describe, expect, it, vi } from 'vitest';
import {
  HARD_MAX_SPEECH_SEC,
  MAX_PARTIAL_LAG_MS,
  PARTIAL_GROWTH,
  PARTIAL_INTERVAL_SEC,
  Segmenter,
  VAD_WINDOW,
  type RecognizerLike,
  type VadLike,
} from '../../src/asr/segmenter';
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

function fakeRecognizer(
  result: unknown,
): RecognizerLike & { freed: number; decode: ReturnType<typeof vi.fn<() => void>> } {
  const rec = {
    freed: 0,
    createStream: () => ({
      acceptWaveform: vi.fn(),
      free(): void {
        rec.freed += 1;
      },
    }),
    decode: vi.fn<() => void>(),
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

  describe('while someone is still talking', () => {
    const windowsFor = (sec: number): number => Math.ceil((sec * 16000) / VAD_WINDOW);
    const speech = (sec: number): Float32Array => new Float32Array(windowsFor(sec) * VAD_WINDOW);

    it('reports the words so far at intervals, before the segment ends', () => {
      const onPartial = vi.fn();
      const onUtterance = vi.fn();
      const rec = fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' });
      const seg = new Segmenter(fakeVad(100000), rec, { onUtterance, onPartial, now: () => 0 });
      seg.push(speech(PARTIAL_INTERVAL_SEC - 0.2));
      expect(onPartial).not.toHaveBeenCalled();
      seg.push(speech(0.3));
      expect(onPartial).toHaveBeenCalledTimes(1);
      expect(onPartial).toHaveBeenLastCalledWith({
        type: 'partial',
        text: '你好吗朋友',
        lang: 'zh',
      });
      // Each look waits longer than the last, since it re-reads everything so far.
      seg.push(speech(PARTIAL_INTERVAL_SEC + 0.1));
      expect(onPartial).toHaveBeenCalledTimes(1);
      seg.push(speech(PARTIAL_INTERVAL_SEC * (PARTIAL_GROWTH - 1)));
      expect(onPartial).toHaveBeenCalledTimes(2);
      expect(onUtterance).not.toHaveBeenCalled();
      expect(rec.freed).toBe(2);
    });

    it('does not report silence or noise as words so far', () => {
      const onPartial = vi.fn();
      const seg = new Segmenter(fakeVad(100000), fakeRecognizer({ text: '嗯', lang: '<|zh|>' }), {
        onUtterance: vi.fn(),
        onPartial,
      });
      seg.push(speech(PARTIAL_INTERVAL_SEC * 2 + 0.2));
      expect(onPartial).not.toHaveBeenCalled();
    });

    it('backs off when decoding the words so far is slow', () => {
      const onPartial = vi.fn();
      let clock = 0;
      const rec = fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' });
      rec.decode.mockImplementation(() => {
        clock += PARTIAL_INTERVAL_SEC * 1000; // as slow as the interval itself
      });
      const seg = new Segmenter(fakeVad(100000), rec, {
        onUtterance: vi.fn(),
        onPartial,
        now: () => clock,
      });
      seg.push(speech(PARTIAL_INTERVAL_SEC * 3 + 0.2));
      expect(onPartial.mock.calls.length).toBeLessThan(3);
    });

    it('skips the words so far while it is behind the microphone', () => {
      const onPartial = vi.fn();
      const rec = fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' });
      const seg = new Segmenter(fakeVad(100000), rec, {
        onUtterance: vi.fn(),
        onPartial,
        now: () => 0,
      });
      seg.push(speech(PARTIAL_INTERVAL_SEC + 0.1), MAX_PARTIAL_LAG_MS + 1);
      expect(onPartial).not.toHaveBeenCalled();
      expect(rec.freed).toBe(0);
      // Caught up again: the next chunk is looked at straight away.
      seg.push(speech(0.1), 0);
      expect(onPartial).toHaveBeenCalledTimes(1);
    });

    it('forces a cut when speech runs on with no pause', () => {
      const vad = fakeVad(100000);
      const onUtterance = vi.fn();
      const seg = new Segmenter(vad, fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' }), {
        onUtterance,
        onPartial: vi.fn(),
        now: () => 0,
      });
      seg.push(speech(HARD_MAX_SPEECH_SEC - 0.5));
      expect(vad.flushed).toBe(0);
      seg.push(speech(0.6));
      expect(vad.flushed).toBe(1);
      expect(onUtterance).toHaveBeenCalledTimes(1);
      seg.push(speech(HARD_MAX_SPEECH_SEC + 0.1));
      expect(onUtterance).toHaveBeenCalledTimes(2);
    });

    it('withdraws the words so far when the finished segment is dropped as noise', () => {
      const onPartial = vi.fn();
      const results = [
        { text: '你好吗朋友', lang: '<|zh|>' },
        { text: '', lang: '<|zh|>' },
      ];
      const rec = fakeRecognizer(null);
      rec.getResult = () => results.shift() ?? { text: '' };
      const cut = windowsFor(PARTIAL_INTERVAL_SEC) + 2;
      const seg = new Segmenter(fakeVad(cut), rec, {
        onUtterance: vi.fn(),
        onPartial,
        now: () => 0,
      });
      seg.push(new Float32Array(cut * VAD_WINDOW));
      expect(onPartial.mock.calls.map((call) => (call[0] as { text: string }).text)).toEqual([
        '你好吗朋友',
        '',
      ]);
    });

    it('withdraws the words so far when speech ends without a segment', () => {
      const onPartial = vi.fn();
      const vad = fakeVad(100000);
      const seg = new Segmenter(vad, fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' }), {
        onUtterance: vi.fn(),
        onPartial,
        now: () => 0,
      });
      seg.push(speech(PARTIAL_INTERVAL_SEC + 0.1));
      expect(onPartial).toHaveBeenCalledTimes(1);
      vad.isDetected = (): boolean => false; // the VAD decides it was not speech after all
      seg.push(new Float32Array(VAD_WINDOW));
      expect(onPartial).toHaveBeenLastCalledWith({ type: 'partial', text: '', lang: 'unknown' });
    });

    it('stops looking at the words so far when previews are turned off', () => {
      const onPartial = vi.fn();
      const rec = fakeRecognizer({ text: '你好吗朋友', lang: '<|zh|>' });
      const seg = new Segmenter(fakeVad(100000), rec, {
        onUtterance: vi.fn(),
        onPartial,
        now: () => 0,
      });
      seg.push(speech(PARTIAL_INTERVAL_SEC + 0.1));
      expect(onPartial).toHaveBeenCalledTimes(1);
      seg.setPreviews(false);
      expect(onPartial).toHaveBeenLastCalledWith({ type: 'partial', text: '', lang: 'unknown' });
      seg.push(speech(PARTIAL_INTERVAL_SEC * 4));
      expect(onPartial).toHaveBeenCalledTimes(2);
      expect(rec.freed).toBe(1);
    });
  });
});
