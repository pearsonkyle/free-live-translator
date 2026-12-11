import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaptureHandle } from '../../audio/capture';
import { SAMPLE_RATE, type PitchFrame } from '../../engines/pitch/track';
import { yin } from '../../engines/pitch/yin';
import { useSpeakDeps } from './speakDeps';

/**
 * Recording a few seconds from the microphone for speaking practice: the
 * pitch so far for a live chart, a loudness level, and the whole recording
 * when it stops: by the Stop button, after a pause once the learner has
 * spoken, or at the time limit. Nothing is stored or sent anywhere.
 */

export type RecorderState = 'idle' | 'starting' | 'recording' | 'denied' | 'failed';

export interface RecorderOptions {
  maxSeconds?: number;
  /** Stop after this much quiet once a voice has been heard; 0 to wait for Stop. */
  stopAfterSilence?: number;
  onDone: (samples: Float32Array) => void;
}

export interface Recorder {
  state: RecorderState;
  /** Pitch frames so far (raw), for drawing while recording. */
  live: readonly PitchFrame[];
  /** Loudness of the last frame, 0–1. */
  level: number;
  start: () => void;
  stop: () => void;
}

const HOP = Math.round(0.01 * SAMPLE_RATE);
const WINDOW = Math.round(0.04 * SAMPLE_RATE);
/** Louder than this (RMS) is voice; quieter than QUIET is a pause. */
const VOICE = 0.02;
const QUIET = 0.01;
/** Voice must last this long (seconds) before a pause can end the recording. */
const MIN_VOICE = 0.15;

function rms(samples: Float32Array): number {
  let sum = 0;
  for (const value of samples) {
    sum += value * value;
  }
  return Math.sqrt(sum / Math.max(1, samples.length));
}

export function useRecorder({
  maxSeconds = 4,
  stopAfterSilence = 0.8,
  onDone,
}: RecorderOptions): Recorder {
  const deps = useSpeakDeps();
  const [state, setState] = useState<RecorderState>('idle');
  const [live, setLive] = useState<readonly PitchFrame[]>([]);
  const [level, setLevel] = useState(0);
  const session = useRef<{
    handle: CaptureHandle | null;
    buffer: Float32Array;
    length: number;
    nextFrame: number;
    frames: PitchFrame[];
    voiced: number;
    quiet: number;
    done: boolean;
  } | null>(null);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const finish = useCallback(() => {
    const current = session.current;
    if (!current || current.done) {
      return;
    }
    current.done = true;
    session.current = null;
    void current.handle?.stop();
    setState('idle');
    setLevel(0);
    onDoneRef.current(current.buffer.slice(0, current.length));
  }, []);

  const start = useCallback(() => {
    if (session.current) {
      return;
    }
    const current = {
      handle: null as CaptureHandle | null,
      buffer: new Float32Array(Math.ceil(maxSeconds * SAMPLE_RATE)),
      length: 0,
      nextFrame: 0,
      frames: [] as PitchFrame[],
      voiced: 0,
      quiet: 0,
      done: false,
    };
    session.current = current;
    setLive([]);
    setState('starting');
    const onFrame = (samples: Float32Array): void => {
      if (current.done) {
        return;
      }
      const room = current.buffer.length - current.length;
      const taken = samples.subarray(0, Math.min(room, samples.length));
      current.buffer.set(taken, current.length);
      current.length += taken.length;
      // Pitch for each new 40 ms window, every 10 ms.
      while (current.nextFrame + WINDOW <= current.length) {
        const window = current.buffer.subarray(current.nextFrame, current.nextFrame + WINDOW);
        const loudness = rms(window);
        const estimate = loudness >= 0.004 ? yin(window, SAMPLE_RATE) : null;
        current.frames.push({
          time: (current.nextFrame + WINDOW / 2) / SAMPLE_RATE,
          hz: estimate?.hz ?? null,
          rms: loudness,
        });
        current.nextFrame += HOP;
      }
      const loudness = rms(taken);
      const seconds = taken.length / SAMPLE_RATE;
      if (loudness >= VOICE) {
        current.voiced += seconds;
        current.quiet = 0;
      } else if (loudness < QUIET) {
        current.quiet += seconds;
      }
      setLive([...current.frames]);
      setLevel(Math.min(1, loudness * 8));
      const paused =
        stopAfterSilence > 0 && current.voiced >= MIN_VOICE && current.quiet >= stopAfterSilence;
      if (paused || current.length >= current.buffer.length) {
        finish();
      }
    };
    deps.startCapture(onFrame).then(
      (handle) => {
        if (current.done) {
          void handle.stop();
          return;
        }
        current.handle = handle;
        setState('recording');
      },
      (error: unknown) => {
        current.done = true;
        session.current = null;
        const denied =
          error instanceof DOMException &&
          (error.name === 'NotAllowedError' || error.name === 'SecurityError');
        setState(denied ? 'denied' : 'failed');
      },
    );
  }, [deps, finish, maxSeconds, stopAfterSilence]);

  // Let go of the microphone when the page closes.
  useEffect(
    () => () => {
      const current = session.current;
      if (current) {
        current.done = true;
        session.current = null;
        void current.handle?.stop();
      }
    },
    [],
  );

  return { state, live, level, start, stop: finish };
}
