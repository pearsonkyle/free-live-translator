import { describe, expect, it, vi } from 'vitest';
import {
  HARD_MAX_SPEECH_SEC,
  MAX_PARTIAL_LAG_MS,
  PARTIAL_GROWTH,
  PARTIAL_INTERVAL_SEC,
  PRE_ROLL_SAMPLES,
  Segmenter,
  VAD_WINDOW,
  type RecognizerLike,
  type VadLike,
} from '../../src/asr/segmenter';
import type { UtteranceMessage } from '../../src/asr/types';
import { TARGET_PEAK } from '../../src/audio/inputGain';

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

  it('collapses text the recogniser repeated over and over', () => {
    const utterances: UtteranceMessage[] = [];
    const looping = `我想去${'机场'.repeat(10)}。`;
    const seg = new Segmenter(fakeVad(10), fakeRecognizer({ text: looping, lang: '<|zh|>' }), {
      onUtterance: (u) => utterances.push(u),
    });
    seg.push(new Float32Array(VAD_WINDOW * 10));
    expect(utterances[0]?.text).toBe('我想去机场。');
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

  it('raises quiet audio before the VAD hears it, and leaves loud audio alone', () => {
    const heard: Float32Array[] = [];
    const vad = fakeVad(100000);
    const accept = vad.acceptWaveform.bind(vad);
    vad.acceptWaveform = (samples: Float32Array): void => {
      heard.push(samples.slice());
      accept(samples);
    };
    const seg = new Segmenter(vad, fakeRecognizer({}), { onUtterance: vi.fn() });
    const quiet = new Float32Array(VAD_WINDOW * 400).fill(0.005);
    seg.push(quiet);
    const last = heard.at(-1)?.[0] ?? 0;
    expect(last).toBeGreaterThan(0.005 * 10);
    expect(last).toBeLessThanOrEqual(TARGET_PEAK + 1e-6);
    seg.reset();
    heard.length = 0;
    seg.push(new Float32Array(VAD_WINDOW).fill(0.5));
    expect(heard[0]?.[0]).toBeCloseTo(0.5);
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

/** Recognizer that keeps a copy of the audio handed to each stream. */
function capturingRecognizer(): RecognizerLike & { heard: Float32Array[] } {
  const heard: Float32Array[] = [];
  return {
    heard,
    createStream: () => ({
      acceptWaveform: (_rate: number, samples: Float32Array): void => {
        heard.push(samples.slice());
      },
      free: (): void => undefined,
    }),
    decode: (): void => undefined,
    getResult: () => ({ text: '你好你好', lang: '<|yue|>' }),
  };
}

/** Audio whose every sample holds its own position, so slices can be traced back. */
function ramp(from: number, length: number): Float32Array {
  return Float32Array.from({ length }, (_, i) => from + i);
}

/**
 * Fake VAD that hands back the real audio of each segment and its start index.
 * Like the fake above, its sample count survives a reset.
 */
function audioVad(cutAfter: number): VadLike {
  const queue: { samples: Float32Array; start: number }[] = [];
  const recent: number[] = [];
  let total = 0;
  return {
    acceptWaveform(samples: Float32Array): void {
      recent.push(...samples);
      total += samples.length;
      if (recent.length === cutAfter * VAD_WINDOW) {
        queue.push({ samples: Float32Array.from(recent), start: total - recent.length });
        recent.length = 0;
      }
    },
    isDetected: (): boolean => recent.length > 0,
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
      recent.length = 0;
    },
    reset(): void {
      queue.length = 0;
      recent.length = 0;
    },
  };
}

describe('Segmenter lead-in', () => {
  const cut = 20; // windows per segment, longer than the lead-in

  it('decodes the audio just before each segment along with it', () => {
    const rec = capturingRecognizer();
    const seg = new Segmenter(audioVad(cut), rec, { onUtterance: vi.fn() });
    seg.setPreviews(false);
    seg.push(ramp(0, VAD_WINDOW * cut * 2));
    const second = rec.heard[1];
    const segmentStart = VAD_WINDOW * cut;
    expect(second?.length).toBe(VAD_WINDOW * cut + PRE_ROLL_SAMPLES);
    expect(second?.[0]).toBe(segmentStart - PRE_ROLL_SAMPLES);
    expect(second?.[PRE_ROLL_SAMPLES]).toBe(segmentStart);
  });

  it('adds only the audio that exists before the first segment', () => {
    const rec = capturingRecognizer();
    const seg = new Segmenter(audioVad(cut), rec, { onUtterance: vi.fn() });
    seg.setPreviews(false);
    seg.push(ramp(0, VAD_WINDOW * cut));
    expect(rec.heard[0]?.length).toBe(VAD_WINDOW * cut);
    expect(rec.heard[0]?.[0]).toBe(0);
  });

  it('reports the speech itself, not the lead-in, as the duration', () => {
    const utterances: UtteranceMessage[] = [];
    const seg = new Segmenter(audioVad(cut), capturingRecognizer(), {
      onUtterance: (u) => utterances.push(u),
    });
    seg.setPreviews(false);
    seg.push(ramp(0, VAD_WINDOW * cut * 2));
    expect(utterances[1]?.durationSec).toBeCloseTo((VAD_WINDOW * cut) / 16000);
    expect(utterances[1]?.startSec).toBeCloseTo((VAD_WINDOW * cut) / 16000);
  });

  it('does not reach back past a reset', () => {
    const rec = capturingRecognizer();
    const seg = new Segmenter(audioVad(cut), rec, { onUtterance: vi.fn() });
    seg.setPreviews(false);
    seg.push(ramp(0, VAD_WINDOW * 5));
    seg.reset();
    // The fake VAD keeps counting samples across its reset, like a start index
    // the segmenter cannot trust; the lead-in must come from after the reset only.
    seg.push(ramp(1_000_000, VAD_WINDOW * cut));
    for (const audio of rec.heard) {
      expect(audio[0]).toBeGreaterThanOrEqual(1_000_000);
    }
  });
});

describe('Segmenter with the language fixed to Chinese', () => {
  function scripted(texts: string[]): RecognizerLike {
    let call = 0;
    return {
      createStream: () => ({ acceptWaveform: (): void => undefined, free: (): void => undefined }),
      decode: (): void => undefined,
      // The engine reports the fixed language whatever was said.
      getResult: () => ({ text: texts[Math.min(call++, texts.length - 1)], lang: '<|yue|>' }),
    };
  }

  it('labels Mandarin or Cantonese from the words, keeping the last label when unclear', () => {
    const utterances: UtteranceMessage[] = [];
    const seg = new Segmenter(
      fakeVad(10),
      scripted(['我们去吃饭了。', '好呀好呀。', '佢哋去咗边度？', '好呀好呀。']),
      { onUtterance: (u) => utterances.push(u) },
      { chineseOnly: true },
    );
    seg.setPreviews(false);
    seg.push(new Float32Array(VAD_WINDOW * 40));
    expect(utterances.map((u) => u.lang)).toEqual(['zh', 'zh', 'yue', 'yue']);
  });

  it('labels the words so far the same way', () => {
    const partials: string[] = [];
    const seg = new Segmenter(
      fakeVad(1000),
      scripted(['我们去吃饭了。']),
      { onUtterance: vi.fn(), onPartial: (p) => partials.push(p.lang) },
      { chineseOnly: true },
    );
    seg.push(
      new Float32Array(Math.ceil((PARTIAL_INTERVAL_SEC * 16000) / VAD_WINDOW + 2) * VAD_WINDOW),
    );
    expect(partials).toContain('zh');
    expect(partials).not.toContain('yue');
  });

  it('uses the engine tag when the language is not fixed', () => {
    const utterances: UtteranceMessage[] = [];
    const seg = new Segmenter(fakeVad(10), scripted(['我们去吃饭了。']), {
      onUtterance: (u) => utterances.push(u),
    });
    seg.push(new Float32Array(VAD_WINDOW * 10));
    expect(utterances[0]?.lang).toBe('yue');
  });
});

describe('Segmenter in the default English, Cantonese and Mandarin mode', () => {
  function tagged(results: { text: string; lang: string }[]): RecognizerLike {
    let call = 0;
    return {
      createStream: () => ({ acceptWaveform: (): void => undefined, free: (): void => undefined }),
      decode: (): void => undefined,
      getResult: () => results[Math.min(call++, results.length - 1)],
    };
  }

  it('turns a Japanese or Korean guess on Chinese text back into Chinese', () => {
    const utterances: UtteranceMessage[] = [];
    const seg = new Segmenter(
      fakeVad(10),
      tagged([
        { text: '佢哋去咗边度？', lang: '<|yue|>' },
        { text: '他全回来了。', lang: '<|ja|>' },
        { text: '欧洲签证申请。', lang: '<|ko|>' },
        { text: 'See you tomorrow.', lang: '<|en|>' },
      ]),
      { onUtterance: (u) => utterances.push(u) },
    );
    seg.setPreviews(false);
    seg.push(new Float32Array(VAD_WINDOW * 40));
    expect(utterances.map((u) => u.lang)).toEqual(['yue', 'zh', 'zh', 'en']);
  });

  it('drops Japanese or Korean script, which no one here speaks', () => {
    const onUtterance = vi.fn();
    const onDropped = vi.fn();
    const seg = new Segmenter(
      fakeVad(10),
      tagged([
        { text: 'ありがとうございます', lang: '<|ja|>' },
        { text: '감사합니다', lang: '<|ko|>' },
      ]),
      { onUtterance, onDropped },
    );
    seg.setPreviews(false);
    seg.push(new Float32Array(VAD_WINDOW * 20));
    expect(onUtterance).not.toHaveBeenCalled();
    expect(onDropped).toHaveBeenCalledTimes(2);
  });
});
