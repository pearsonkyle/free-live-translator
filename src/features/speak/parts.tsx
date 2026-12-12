import type { JSX } from 'react';
import { useSpeakMessages, type SpeakMessages } from './messages';
import type { Recogniser } from './useRecogniser';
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

/** Whether the speech recogniser is ready, with a download button when it is not. */
export function RecogniserNote({ recogniser }: { recogniser: Recogniser }): JSX.Element | null {
  const t = useSpeakMessages().shadow;
  switch (recogniser.status) {
    case 'absent':
      return (
        <div className="panel stack tight">
          <p>{t.needsModels}</p>
          <div className="row">
            <button type="button" className="btn" onClick={recogniser.load}>
              {t.download}
            </button>
          </div>
        </div>
      );
    case 'loading':
      return (
        <div className="stack tight" role="status">
          <span>{t.loading(recogniser.percent)}</span>
          <span
            className="meter"
            role="progressbar"
            aria-label={t.loading(recogniser.percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={recogniser.percent}
          >
            <span style={{ width: `${String(recogniser.percent)}%` }} />
          </span>
        </div>
      );
    case 'failed':
      return (
        <div className="row wrap">
          <p className="notice">{t.failed}</p>
          <button type="button" className="btn ghost" onClick={recogniser.load}>
            {t.again}
          </button>
        </div>
      );
    case 'checking':
      return (
        <p className="muted small" role="status">
          {t.starting}
        </p>
      );
    case 'ready':
      return null;
  }
}
