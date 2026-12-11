import type { JSX } from 'react';
import type { SpeakMessages } from './messages';
import type { Recorder } from './useRecorder';
import { waveformBars } from './waveform';

/** Why the microphone is not recording, if it failed. */
export function MicNote({
  recorder,
  t,
}: {
  recorder: Recorder;
  t: SpeakMessages;
}): JSX.Element | null {
  if (recorder.state === 'denied') {
    return <p className="notice">{t.mic.denied}</p>;
  }
  if (recorder.state === 'failed') {
    return <p className="notice">{t.mic.failed}</p>;
  }
  return null;
}

/** How loud the microphone is right now. */
export function LevelMeter({ level }: { level: number }): JSX.Element {
  return (
    <span className="level-meter" aria-hidden="true">
      <span style={{ width: `${String(Math.round(level * 100))}%` }} />
    </span>
  );
}

const BARS = 96;
const WIDTH = 320;
const HEIGHT = 56;

/** A recording drawn as loudness bars. */
export function Waveform({
  samples,
  label,
}: {
  samples: Float32Array;
  label: string;
}): JSX.Element {
  const bars = waveformBars(samples, BARS);
  const slot = WIDTH / BARS;
  return (
    <svg
      className="waveform"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      role="img"
      aria-label={label}
    >
      {bars.map((value, i) => {
        const height = Math.max(1, value * (HEIGHT - 4));
        return (
          <rect
            key={i}
            x={i * slot + 0.5}
            y={(HEIGHT - height) / 2}
            width={Math.max(1, slot - 1)}
            height={height}
            rx={1}
          />
        );
      })}
    </svg>
  );
}
