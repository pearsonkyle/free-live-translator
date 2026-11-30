/** Phase 1 decision gate: decoding must take at most half the audio's length. */
export const RTF_GATE = 0.5;

export interface Timing {
  durationSec: number;
  decodeMs: number;
}

export interface TimingSummary {
  count: number;
  audioSec: number;
  /** Total decode time over total audio time. */
  meanRtf: number;
  worstRtf: number;
  passesGate: boolean;
}

/** Real-time factor: processing time divided by audio duration. */
export function realTimeFactor(decodeMs: number, durationSec: number): number {
  return durationSec > 0 ? decodeMs / 1000 / durationSec : 0;
}

export function summarise(timings: readonly Timing[]): TimingSummary {
  let audioSec = 0;
  let decodeMs = 0;
  let worstRtf = 0;
  for (const t of timings) {
    audioSec += t.durationSec;
    decodeMs += t.decodeMs;
    worstRtf = Math.max(worstRtf, realTimeFactor(t.decodeMs, t.durationSec));
  }
  const meanRtf = realTimeFactor(decodeMs, audioSec);
  return { count: timings.length, audioSec, meanRtf, worstRtf, passesGate: meanRtf <= RTF_GATE };
}
