import { jyutpingTone } from '../../engines/romanise/jyutping';
import { markSyllable, toneOf } from '../../engines/romanise/pinyin';
import { estimatedDuration, evenSpans, syllableSpans, type Span } from '../../engines/voice/timing';
import { waveformBars } from '../speak/waveform';
import type { ReadingKind } from '../words/reading';
import type { SpeechTiming } from '../words/voiceContext';

/**
 * The numbers behind the voice waveform in Talk: bar heights for a line, and
 * when each syllable is said, so that every syllable's bars can wear its tone
 * colour and its reading. Kept apart from the drawing so it can be tested.
 */

export interface WaveSyllable {
  /** The reading as shown: pinyin with tone marks, or Jyutping. Empty when unknown. */
  reading: string;
  /** Tone number (Mandarin 1–5, Cantonese 1–6), 0 when unknown. */
  tone: number;
  start: number;
  end: number;
}

export interface WaveLine {
  /** Bar heights, 0–1. */
  bars: number[];
  syllables: WaveSyllable[];
  /** Seconds. */
  duration: number;
  /** When the sound began, on the performance.now() clock, in ms. */
  startedAt: number;
}

/** Bars across the wave: enough to look like speech, few enough to stay calm. */
export const WAVE_BARS = 56;

/** A syllable's reading and tone from its numbered form ("wo3", "ngo5"). */
export function readingOf(
  sound: string | null,
  kind: ReadingKind,
): { reading: string; tone: number } {
  if (sound === null || sound === '') {
    return { reading: '', tone: 0 };
  }
  if (kind === 'jyutping') {
    return { reading: sound, tone: jyutpingTone(sound) ?? 0 };
  }
  return { reading: markSyllable(sound), tone: toneOf(sound) };
}

/** A small, repeatable wobble, so that bars made up for a system voice are not all alike. */
function wobble(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Bars for a voice with no audio to read (the system's own voice): each
 * syllable is drawn as a rounded swell where it is expected to be said.
 */
export function madeUpBars(spans: readonly Span[], duration: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const time = ((i + 0.5) / count) * duration;
    const index = spans.findIndex((span) => time >= span.start && time < span.end);
    const span = spans[index];
    if (!span) {
      return 0.04;
    }
    const along = (time - span.start) / Math.max(1e-6, span.end - span.start);
    const swell = Math.sin(Math.PI * along) ** 0.7;
    return Math.max(0.06, swell * (0.62 + 0.38 * wobble(index * 7 + i)));
  });
}

/** Softens loud and quiet so that quiet syllables still show. */
const shaped = (value: number): number => Math.max(0.04, value ** 0.65);

/** Everything the waveform needs for a line as it starts to play. */
export function waveLine(
  sounds: readonly (string | null)[],
  kind: ReadingKind,
  timing: SpeechTiming,
  count = WAVE_BARS,
): WaveLine {
  const readings = sounds.map((sound) => readingOf(sound, kind));
  if (timing.kind === 'audio') {
    const duration = timing.samples.length / Math.max(1, timing.sampleRate);
    const spans = syllableSpans(timing.samples, timing.sampleRate, readings.length);
    return {
      bars: waveformBars(timing.samples, count).map(shaped),
      syllables: readings.map((reading, i) => ({
        ...reading,
        start: spans[i]?.start ?? 0,
        end: spans[i]?.end ?? 0,
      })),
      duration,
      startedAt: timing.startedAt,
    };
  }
  const lead = 0.05;
  const spoken = estimatedDuration(readings.length, timing.rate);
  const duration = lead * 2 + spoken;
  const spans = evenSpans(readings.length, lead, lead + spoken);
  return {
    bars: madeUpBars(spans, duration, count),
    syllables: readings.map((reading, i) => ({
      ...reading,
      start: spans[i]?.start ?? 0,
      end: spans[i]?.end ?? 0,
    })),
    duration,
    startedAt: timing.startedAt,
  };
}

/** Which syllable each bar belongs to, or -1 for the pauses between them. */
export function barSyllables(line: WaveLine): number[] {
  const count = line.bars.length;
  return Array.from({ length: count }, (_, i) => {
    const time = ((i + 0.5) / count) * line.duration;
    return line.syllables.findIndex((syllable) => time >= syllable.start && time < syllable.end);
  });
}

/** Bars from the microphone's loudness while the learner speaks, newest on the right. */
export function liveBars(loudness: readonly number[], count = WAVE_BARS): number[] {
  const recent = loudness.slice(-count);
  const bars = recent.map((value) => shaped(Math.min(1, value * 8)));
  return [...new Array<number>(count - bars.length).fill(0.04), ...bars];
}
