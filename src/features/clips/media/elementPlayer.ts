import type { LinePlayer } from '../player';

/** The parts of a media element (or an embedded player) that playing lines needs. */
export interface MediaLike {
  currentTime: number;
  playbackRate: number;
  readonly ended: boolean;
  play: () => Promise<void> | void;
  pause: () => void;
}

export interface Scheduler {
  request: (callback: () => void) => number;
  cancel: (handle: number) => void;
}

const frames: Scheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => {
    cancelAnimationFrame(handle);
  },
};

/** Stop this close to a line's end: a frame is about 16 ms. */
const EARLY = 0.03;

/**
 * Plays lines of a recording: seeks to a line's start, plays at the chosen
 * speed, and pauses at its end, watching the time every frame.
 */
export function elementLinePlayer(
  media: () => MediaLike | null,
  scheduler: Scheduler = frames,
): Pick<LinePlayer, 'play' | 'stop'> {
  let frame: number | null = null;
  let pending: { end: number; onEnd: () => void } | null = null;

  const unwatch = (): void => {
    if (frame !== null) {
      scheduler.cancel(frame);
      frame = null;
    }
  };

  const watch = (): void => {
    frame = null;
    const element = media();
    if (!element || !pending) {
      return;
    }
    if (element.ended || element.currentTime >= pending.end - EARLY) {
      const done = pending;
      pending = null;
      element.pause();
      done.onEnd();
      return;
    }
    frame = scheduler.request(watch);
  };

  return {
    play: (line, _index, rate, onEnd) => {
      const element = media();
      unwatch();
      pending = null;
      if (!element || line.start === undefined) {
        return;
      }
      element.currentTime = line.start;
      element.playbackRate = rate;
      pending = { end: line.end ?? Number.POSITIVE_INFINITY, onEnd };
      const started = element.play();
      if (started instanceof Promise) {
        started.catch(() => {
          pending = null;
          unwatch();
        });
      }
      frame = scheduler.request(watch);
    },
    stop: () => {
      pending = null;
      unwatch();
      media()?.pause();
    },
  };
}
