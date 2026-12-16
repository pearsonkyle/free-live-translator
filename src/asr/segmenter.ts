import { InputGain } from '../audio/inputGain';
import { TARGET_SAMPLE_RATE } from '../audio/resampler';
import { collapseRepeats } from '../lib/repetition';
import { isNoiseUtterance, parseEventTag } from './filter';
import { chineseVariety, hasKanaOrHangul, parseLanguageTag, type LanguageCode } from './language';
import { realTimeFactor } from './metrics';
import type { PartialMessage, UtteranceMessage } from './types';

/** Silero VAD consumes fixed windows of 512 samples at 16 kHz. */
export const VAD_WINDOW = 512;

/** How much new speech is heard between looks at the words so far. */
export const PARTIAL_INTERVAL_SEC = 1.2;

/**
 * The VAD only cuts long speech at a weak point, and a fast talker may not
 * leave one. Past this length the segment is cut regardless.
 */
export const HARD_MAX_SPEECH_SEC = 8;

/** Audio kept from just before speech was detected, so first words are not clipped. */
const PRE_ROLL_SEC = 0.3;

/**
 * How far back the final decode can reach for that lead-in. A segment is
 * handed over at most HARD_MAX_SPEECH_SEC after it starts plus the VAD's
 * silence wait, so a few seconds of margin is enough.
 */
const HISTORY_SEC = HARD_MAX_SPEECH_SEC + 4;

/** Share of the interval a look at the words so far may take before backing off. */
const PARTIAL_BUDGET = 1 / 3;

/**
 * Each look re-reads all the speech so far, so its cost grows with the segment.
 * Waiting this much longer each time keeps the total under one extra pass.
 */
export const PARTIAL_GROWTH = 2;

/** No look at the words so far while audio is waiting this long to be processed. */
export const MAX_PARTIAL_LAG_MS = 400;

export const PRE_ROLL_SAMPLES = Math.round(PRE_ROLL_SEC * TARGET_SAMPLE_RATE);
const HISTORY_SAMPLES = HISTORY_SEC * TARGET_SAMPLE_RATE;
const HARD_MAX_SAMPLES = HARD_MAX_SPEECH_SEC * TARGET_SAMPLE_RATE;
const PARTIAL_INTERVAL_SAMPLES = PARTIAL_INTERVAL_SEC * TARGET_SAMPLE_RATE;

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

export interface SegmenterOptions {
  /**
   * The recogniser was told the language is Chinese, so its tag says nothing:
   * label Mandarin or Cantonese from the words instead.
   */
  chineseOnly?: boolean;
}

export interface SegmenterEvents {
  onUtterance: (utterance: UtteranceMessage) => void;
  onSpeech?: (active: boolean) => void;
  /** Words so far in unfinished speech; empty text withdraws them. */
  onPartial?: (partial: PartialMessage) => void;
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
  /** One VAD window, reused: audio arrives ten times a second for hours. */
  private readonly window = new Float32Array(VAD_WINDOW);
  /** Raises quiet voices before detection; the recogniser hears the same audio. */
  private readonly gain = new InputGain();
  private filled = 0;
  private speaking = false;
  /** The speech in progress (plus pre-roll), for looking at the words so far. */
  private readonly current = new Float32Array(HARD_MAX_SAMPLES + PRE_ROLL_SAMPLES + VAD_WINDOW);
  private currentLength = 0;
  /** Length of `current` at the last look, and the gap wanted before the next. */
  private lastPartialAt = 0;
  /** Where in `current` the speech itself began (after the pre-roll). */
  private speechStart = 0;
  private partialGap = PARTIAL_INTERVAL_SAMPLES;
  private partialShown = false;
  private behind = false;
  /** The audio most recently given to the VAD, as a ring, for the lead-in. */
  private readonly history = new Float32Array(HISTORY_SAMPLES);
  /** Samples given to the current VAD so far; its segment starts count from here. */
  private fed = 0;
  /** Last Chinese variety heard, for text that shows neither (Chinese only mode). */
  private variety: 'zh' | 'yue' = 'yue';
  private previews = true;
  private readonly now: () => number;

  constructor(
    private vad: VadLike,
    private readonly recognizer: RecognizerLike,
    private readonly events: SegmenterEvents,
    private readonly options: SegmenterOptions = {},
  ) {
    this.now = events.now ?? (() => performance.now());
  }

  /**
   * @param lagMs how long these samples waited before reaching us; previews
   *   of unfinished speech are skipped while the engine is behind.
   */
  push(samples: Float32Array, lagMs = 0): void {
    this.behind = lagMs > MAX_PARTIAL_LAG_MS;
    let offset = 0;
    while (offset < samples.length) {
      const take = Math.min(VAD_WINDOW - this.filled, samples.length - offset);
      this.window.set(samples.subarray(offset, offset + take), this.filled);
      this.filled += take;
      offset += take;
      if (this.filled === VAD_WINDOW) {
        this.filled = 0;
        this.gain.process(this.window);
        // The VAD copies the window into its own memory before returning.
        this.vad.acceptWaveform(this.window);
        this.remember(this.window);
        this.reportSpeech();
        this.track();
        this.drain();
        this.settle();
      }
    }
  }

  /** Force the VAD to close any open speech segment and decode it. */
  flush(): void {
    this.vad.flush();
    this.drain();
    this.reportSpeech();
    this.clearCurrent();
    this.settle();
  }

  /** Previews roughly double the processing while someone talks; off saves battery. */
  setPreviews(enabled: boolean): void {
    this.previews = enabled;
    if (!enabled) {
      this.withdrawPartial();
    }
  }

  /** Swaps in a VAD with different settings (e.g. for a noisy room). */
  setVad(vad: VadLike): void {
    this.vad.free?.();
    this.vad = vad;
    this.filled = 0;
    this.fed = 0;
    this.speaking = false;
    this.clearCurrent();
    this.withdrawPartial();
  }

  reset(): void {
    this.vad.reset();
    this.gain.reset();
    this.filled = 0;
    this.fed = 0;
    this.speaking = false;
    this.clearCurrent();
    this.withdrawPartial();
  }

  /** Follows the speech in progress: partial results and the hard cut. */
  private track(): void {
    if (!this.speaking) {
      // Keep only the pre-roll while nobody is talking.
      if (this.currentLength > PRE_ROLL_SAMPLES) {
        this.current.copyWithin(0, this.currentLength - PRE_ROLL_SAMPLES, this.currentLength);
        this.currentLength = PRE_ROLL_SAMPLES;
      }
      this.appendCurrent();
      this.lastPartialAt = this.currentLength;
      this.speechStart = this.currentLength;
      return;
    }
    this.appendCurrent();
    if (this.currentLength - this.speechStart >= HARD_MAX_SAMPLES) {
      this.vad.flush(); // drained and decoded by the caller
      return;
    }
    if (
      this.events.onPartial &&
      this.previews &&
      !this.behind &&
      this.currentLength - this.lastPartialAt >= this.partialGap
    ) {
      this.lastPartialAt = this.currentLength;
      this.decodePartial();
    }
  }

  /** Speech that ended without producing a segment leaves no words behind. */
  private settle(): void {
    if (!this.speaking) {
      this.withdrawPartial();
    }
  }

  /**
   * The language to report, or null for text to drop. Only English, Cantonese
   * and Mandarin are spoken here: a Japanese or Korean guess on Chinese
   * characters is Chinese misheard, and kana or hangul is noise. `settled`
   * text also becomes the Chinese label to keep for unclear text.
   */
  private languageOf(text: string, result: unknown, settled: boolean): LanguageCode | null {
    const tag = parseLanguageTag(readField(result, 'lang'));
    if (hasKanaOrHangul(text)) return null;
    const han = /\p{Script=Han}/u.test(text);
    if (tag === 'unknown' && !han)
      return /[a-z]/i.test(text) && !this.options.chineseOnly ? 'en' : null;
    if ((tag === 'ja' || tag === 'ko') && !han) return null;
    if (!this.options.chineseOnly && tag !== 'unknown' && tag !== 'ja' && tag !== 'ko') {
      if (settled && (tag === 'zh' || tag === 'yue')) {
        this.variety = tag;
      }
      return tag;
    }
    const variety = chineseVariety(text, this.variety);
    if (settled) {
      this.variety = variety;
    }
    return variety;
  }

  private remember(window: Float32Array): void {
    const at = this.fed % HISTORY_SAMPLES;
    const head = Math.min(window.length, HISTORY_SAMPLES - at);
    this.history.set(window.subarray(0, head), at);
    this.history.set(window.subarray(head), 0);
    this.fed += window.length;
  }

  /**
   * The segment with up to PRE_ROLL_SAMPLES of the audio before it. The VAD
   * only marks speech once it is sure, which can clip the first syllable;
   * decoding without that lead-in measurably raised the error rate
   * (docs/asr-eval.md). Falls back to the bare segment when its start does
   * not match the audio still held.
   */
  private withLeadIn(samples: Float32Array, start: number): Float32Array {
    const lead = Math.min(PRE_ROLL_SAMPLES, start);
    const from = start - lead;
    if (lead <= 0 || start + samples.length > this.fed || this.fed - from > HISTORY_SAMPLES) {
      return samples;
    }
    const out = new Float32Array(lead + samples.length);
    for (let i = 0; i < lead; i++) {
      out[i] = this.history[(from + i) % HISTORY_SAMPLES] ?? 0;
    }
    out.set(samples, lead);
    return out;
  }

  private appendCurrent(): void {
    if (this.currentLength + VAD_WINDOW <= this.current.length) {
      this.current.set(this.window, this.currentLength);
      this.currentLength += VAD_WINDOW;
    }
  }

  private clearCurrent(): void {
    this.currentLength = 0;
    this.lastPartialAt = 0;
    this.speechStart = 0;
    this.partialGap = PARTIAL_INTERVAL_SAMPLES;
  }

  private withdrawPartial(): void {
    if (this.partialShown) {
      this.partialShown = false;
      this.events.onPartial?.({ type: 'partial', text: '', lang: 'unknown' });
    }
  }

  private decodePartial(): void {
    const samples = this.current.subarray(0, this.currentLength);
    const stream = this.recognizer.createStream();
    try {
      stream.acceptWaveform(TARGET_SAMPLE_RATE, samples);
      const t0 = this.now();
      this.recognizer.decode(stream);
      const decodeMs = this.now() - t0;
      // Looking must stay cheap next to listening: if this took more than a
      // third of the interval, wait twice as long before the next look.
      if (decodeMs > (this.partialGap / TARGET_SAMPLE_RATE) * 1000 * PARTIAL_BUDGET) {
        this.partialGap *= 2;
      }
      this.partialGap *= PARTIAL_GROWTH;
      const result = this.recognizer.getResult(stream);
      const rawText = readField(result, 'text');
      const text = typeof rawText === 'string' ? collapseRepeats(rawText.trim()) : '';
      const durationSec = samples.length / TARGET_SAMPLE_RATE;
      const event = parseEventTag(readField(result, 'event'));
      const lang = isNoiseUtterance({ text, event, durationSec })
        ? null
        : this.languageOf(text, result, false);
      if (lang !== null) {
        this.partialShown = true;
        this.events.onPartial?.({ type: 'partial', text, lang });
      }
    } finally {
      stream.free();
    }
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
      this.clearCurrent();
      this.decode(segment.samples, segment.start);
    }
  }

  private decode(samples: Float32Array, start: number): void {
    const stream = this.recognizer.createStream();
    try {
      stream.acceptWaveform(TARGET_SAMPLE_RATE, this.withLeadIn(samples, start));
      const t0 = this.now();
      this.recognizer.decode(stream);
      const decodeMs = this.now() - t0;
      const result = this.recognizer.getResult(stream);
      const rawText = readField(result, 'text');
      const text = typeof rawText === 'string' ? collapseRepeats(rawText.trim()) : '';
      const durationSec = samples.length / TARGET_SAMPLE_RATE;
      const event = parseEventTag(readField(result, 'event'));
      const lang = isNoiseUtterance({ text, event, durationSec })
        ? null
        : this.languageOf(text, result, true);
      if (lang === null) {
        if (text !== '') {
          this.events.onDropped?.();
        }
        this.withdrawPartial();
        return;
      }
      this.partialShown = false; // the utterance replaces it
      this.events.onUtterance({
        type: 'utterance',
        text,
        lang,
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
