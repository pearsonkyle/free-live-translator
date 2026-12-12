import { useSettings } from '../../app/settings';
import { systemEnvironment } from '../../app/appearance';
import {
  envelope,
  estimatedDuration,
  evenSpans,
  syllableSpans,
} from '../../engines/lipsync/timing';
import { buildTrack, type MouthTrack } from '../../engines/lipsync/track';
import { lineShapes, type ReadingSystem } from '../../engines/lipsync/visemes';
import type { SpeechTiming } from '../words/voiceContext';

/** A line the buddy is saying: how its mouth moves, and when the sound began. */
export interface BuddySpeech {
  track: MouthTrack;
  /** On the `performance.now()` clock, in milliseconds. */
  startedAt: number;
}

/**
 * The mouth track for a line from its syllables' readings. Our own voices
 * give the audio, so syllables are timed from its loudness; a system voice
 * gives only its rate, so syllables are spread evenly.
 */
export function speechTrack(
  sounds: readonly (string | null)[],
  system: ReadingSystem,
  timing: SpeechTiming,
): BuddySpeech {
  const shapes = lineShapes(sounds, system);
  if (timing.kind === 'audio') {
    const spans = syllableSpans(timing.samples, timing.sampleRate, shapes.length);
    return {
      track: buildTrack(shapes, spans, envelope(timing.samples, timing.sampleRate)),
      startedAt: timing.startedAt,
    };
  }
  const spans = evenSpans(
    shapes.length,
    0.05,
    0.05 + estimatedDuration(shapes.length, timing.rate),
  );
  return { track: buildTrack(shapes, spans), startedAt: timing.startedAt };
}

/** True when the learner (or their device) asks for less motion. */
export function useReducedMotion(): boolean {
  const motion = useSettings((state) => state.motion);
  return motion === 'reduce' || (motion === 'system' && systemEnvironment().prefersReducedMotion);
}
