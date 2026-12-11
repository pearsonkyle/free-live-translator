/**
 * Audio from a media file for the speech recogniser: decoded and resampled
 * to 16 kHz by the browser, then mixed down to one channel.
 */

const RATE = 16_000;

/** The length of a file in seconds from its metadata alone, or null if unknown. */
export function probeDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const element = document.createElement('video');
    element.preload = 'metadata';
    const done = (value: number | null): void => {
      URL.revokeObjectURL(url);
      element.removeAttribute('src');
      element.load();
      resolve(value);
    };
    element.onloadedmetadata = () => {
      done(Number.isFinite(element.duration) ? element.duration : null);
    };
    element.onerror = () => {
      done(null);
    };
    element.src = url;
  });
}

export async function decodeAudio(file: Blob): Promise<Float32Array> {
  // decodeAudioData resamples to the context's own rate.
  const context = new OfflineAudioContext(1, 1, RATE);
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  const channels = buffer.numberOfChannels;
  const mono = new Float32Array(buffer.length);
  for (let channel = 0; channel < channels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      mono[i] = (mono[i] ?? 0) + (data[i] ?? 0) / channels;
    }
  }
  return mono;
}
