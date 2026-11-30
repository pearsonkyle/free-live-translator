import workletUrl from './resampler.worklet.ts?worker&url';

export interface CaptureHandle {
  /** Native sample rate of the microphone before resampling. */
  inputSampleRate: number;
  stop: () => Promise<void>;
}

/** PLAN.md section 5: raw-ish audio for the recogniser; compare against defaults on device. */
export const MIC_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: true,
  channelCount: 1,
};

/**
 * Starts the microphone and delivers 16 kHz mono Float32 frames (100 ms each).
 * Must be called from a user gesture: iOS only allows audio to start on a tap.
 */
export async function startCapture(
  onFrame: (samples: Float32Array) => void,
): Promise<CaptureHandle> {
  const context = new AudioContext();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: MIC_CONSTRAINTS });
    await context.audioWorklet.addModule(workletUrl);
    await context.resume();

    const source = context.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(context, 'resampler', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCountMode: 'explicit',
      channelCount: 1,
    });
    node.port.onmessage = (event: MessageEvent<unknown>): void => {
      if (event.data instanceof Float32Array) {
        onFrame(event.data);
      }
    };
    // Safari only runs a worklet that is connected to the destination; mute it.
    const mute = context.createGain();
    mute.gain.value = 0;
    source.connect(node).connect(mute).connect(context.destination);

    return {
      inputSampleRate: context.sampleRate,
      stop: async (): Promise<void> => {
        node.port.onmessage = null;
        source.disconnect();
        node.disconnect();
        for (const track of stream.getTracks()) {
          track.stop();
        }
        await context.close();
      },
    };
  } catch (error) {
    await context.close();
    throw error;
  }
}
