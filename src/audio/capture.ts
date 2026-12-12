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
 * Rumble from traffic, air conditioning, wind and handling sits below speech.
 * Cutting it costs nothing audible and keeps it from holding down the quiet
 * voice boost (src/audio/inputGain.ts), which follows the loudest sound.
 */
export const HIGH_PASS_HZ = 100;

export interface CaptureOptions {
  /**
   * Called once if capture stops by itself: the microphone was unplugged or
   * taken by another app, or the browser closed the audio. Not called after stop().
   */
  onEnded?: (reason: string) => void;
  /** Where the sound comes from; the microphone unless given (e.g. a browser tab's sound). */
  getStream?: () => Promise<MediaStream>;
}

/**
 * Starts the microphone and delivers 16 kHz mono Float32 frames (100 ms each).
 * Must be called from a user gesture: iOS only allows audio to start on a tap.
 * iOS suspends audio for calls, Siri and backgrounding; capture resumes it as
 * soon as the page is visible again.
 */
export async function startCapture(
  onFrame: (samples: Float32Array) => void,
  options: CaptureOptions = {},
): Promise<CaptureHandle> {
  const context = new AudioContext();
  let stopped = false;
  let stream: MediaStream | null = null;
  try {
    stream = await (options.getStream?.() ??
      navigator.mediaDevices.getUserMedia({ audio: MIC_CONSTRAINTS }));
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
    const highPass = context.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = HIGH_PASS_HZ;
    source.connect(highPass).connect(node).connect(mute).connect(context.destination);

    let ended = false;
    const end = (reason: string): void => {
      if (!stopped && !ended) {
        ended = true;
        options.onEnded?.(reason);
      }
    };
    const resumeIfPaused = (): void => {
      // Safari reports 'interrupted' for calls and Siri, 'suspended' in the background.
      const state = context.state;
      if (stopped) {
        return;
      }
      if (state === 'closed') {
        end('The browser closed the audio session');
      } else if (state !== 'running' && document.visibilityState === 'visible') {
        context.resume().catch(() => undefined); // retried on the next change
      }
    };
    const onTrackEnded = (): void => {
      end('The microphone was disconnected or taken by another app');
    };
    const tracks = stream.getTracks();
    for (const track of tracks) {
      track.addEventListener('ended', onTrackEnded);
    }
    context.addEventListener('statechange', resumeIfPaused);
    document.addEventListener('visibilitychange', resumeIfPaused);

    return {
      inputSampleRate: context.sampleRate,
      stop: async (): Promise<void> => {
        if (stopped) {
          return;
        }
        stopped = true;
        context.removeEventListener('statechange', resumeIfPaused);
        document.removeEventListener('visibilitychange', resumeIfPaused);
        for (const track of tracks) {
          track.removeEventListener('ended', onTrackEnded);
        }
        node.port.onmessage = null;
        source.disconnect();
        highPass.disconnect();
        node.disconnect();
        for (const track of tracks) {
          track.stop();
        }
        await context.close();
      },
    };
  } catch (error) {
    // Release the mic too, or iOS keeps showing the recording indicator.
    for (const track of stream?.getTracks() ?? []) {
      track.stop();
    }
    await context.close();
    throw error;
  }
}
