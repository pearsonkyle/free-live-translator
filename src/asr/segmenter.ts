import { TARGET_SAMPLE_RATE } from '../audio/resampler';
import { isNoiseUtterance, parseEventTag } from './filter';
import { parseLanguageTag } from './language';
import { realTimeFactor } from './metrics';
import type { UtteranceMessage } from './types';

/** Silero VAD consumes fixed windows of 512 samples at 16 kHz. */
export const VAD_WINDOW = 512;

export interface VadLike {
  acceptWaveform(samples: Float32Array): void;
  isDetected(): boolean;
  isEmpty(): boolean;
  front(): { samples: Float32Array; start: number };
  pop(): void;
  flush(): void;
  reset(): void;
  free?: () => void;
}

export interface StreamLike {
  acceptWaveform(sampleRate: number, samples: Float32Array): void;
  free(): void;
}

export interface RecognizerLike {
  createStream(): StreamLike;
  decode(stream: StreamLike): void;
  getResult(stream: StreamLike): unknown;
}

export interface SegmenterEvents {
  onUtterance: (utterance: UtteranceMessage) => void;
  onSpeech?: (active: boolean) => void;
  /** A segment was recognised but judged to be background sound. */
  onDropped?: () => void;
  now?: () => number;
}

function readField(result: unknown, key: string): unknown {
  return typeof result === 'object' && result !== null
    ? (result as Record<string, unknown>)[key]
    : undefined;
}

/** Cuts a 16 kHz stream into utterances with the VAD and decodes each one. */
export class Segmenter {
  private pending = new Float32Array(0);
  private speaking = false;
  private readonly now: () => number;

  constructor(
    private vad: VadLike,
    private readonly recognizer: RecognizerLike,
    private readonly events: SegmenterEvents,
  ) {
    this.now = events.now ?? (() => performance.now());
  }

  push(samples: Float32Array): void {
    const joined = new Float32Array(this.pending.length + samples.length);
    joined.set(this.pending);
    joined.set(samples, this.pending.length);
    let offset = 0;
    while (offset + VAD_WINDOW <= joined.length) {
      this.vad.acceptWaveform(joined.subarray(offset, offset + VAD_WINDOW));
      offset += VAD_WINDOW;
      this.reportSpeech();
      this.drain();
    }
    this.pending = joined.slice(offset);
  }

  /** Force the VAD to close any open speech segment and decode it. */
  flush(): void {
    this.vad.flush();
    this.drain();
    this.reportSpeech();
  }

  /** Swaps in a VAD with different settings (e.g. for a noisy room). */
  setVad(vad: VadLike): void {
    this.vad.free?.();
    this.vad = vad;
    this.pending = new Float32Array(0);
    this.speaking = false;
  }

  reset(): void {
    this.vad.reset();
    this.pending = new Float32Array(0);
    this.speaking = false;
  }

  private reportSpeech(): void {
    const detected = this.vad.isDetected();
    if (detected !== this.speaking) {
      this.speaking = detected;
      this.events.onSpeech?.(detected);
    }
  }

  private drain(): void {
    while (!this.vad.isEmpty()) {
      const segment = this.vad.front();
      this.vad.pop();
      this.decode(segment.samples, segment.start);
    }
  }

  private decode(samples: Float32Array, start: number): void {
    const stream = this.recognizer.createStream();
    try {
      stream.acceptWaveform(TARGET_SAMPLE_RATE, samples);
      const t0 = this.now();
      this.recognizer.decode(stream);
      const decodeMs = this.now() - t0;
      const result = this.recognizer.getResult(stream);
      const rawText = readField(result, 'text');
      const text = typeof rawText === 'string' ? rawText.trim() : '';
      const durationSec = samples.length / TARGET_SAMPLE_RATE;
      const event = parseEventTag(readField(result, 'event'));
      if (isNoiseUtterance({ text, event, durationSec })) {
        if (text !== '') {
          this.events.onDropped?.();
        }
        return;
      }
      this.events.onUtterance({
        type: 'utterance',
        text,
        lang: parseLanguageTag(readField(result, 'lang')),
        startSec: start / TARGET_SAMPLE_RATE,
        durationSec,
        decodeMs,
        rtf: realTimeFactor(decodeMs, durationSec),
      });
    } finally {
      stream.free();
    }
  }
}
