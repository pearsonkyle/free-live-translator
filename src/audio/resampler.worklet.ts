import { FrameChunker, StreamingResampler, TARGET_SAMPLE_RATE } from './resampler';

// Minimal AudioWorkletGlobalScope typings (not part of TypeScript's DOM lib).
declare const sampleRate: number;
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  abstract process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean;
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

/** 100 ms of 16 kHz audio per message to the page. */
const FRAME_SAMPLES = TARGET_SAMPLE_RATE / 10;

/** Downmixes the mic to mono, resamples to 16 kHz and posts 100 ms frames. */
class ResamplerProcessor extends AudioWorkletProcessor {
  private readonly resampler = new StreamingResampler(sampleRate);
  private readonly chunker = new FrameChunker(FRAME_SAMPLES);

  process(inputs: Float32Array[][]): boolean {
    const channels = inputs[0];
    const first = channels?.[0];
    if (!channels || !first || first.length === 0) {
      return true;
    }
    let mono = first;
    if (channels.length > 1) {
      mono = new Float32Array(first.length);
      for (const channel of channels) {
        for (let i = 0; i < mono.length; i++) {
          mono[i] = (mono[i] ?? 0) + (channel[i] ?? 0) / channels.length;
        }
      }
    }
    for (const frame of this.chunker.push(this.resampler.process(mono))) {
      this.port.postMessage(frame, [frame.buffer]);
    }
    return true;
  }
}

registerProcessor('resampler', ResamplerProcessor);
