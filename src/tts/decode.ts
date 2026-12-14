/** Turns compressed audio (a recorded word's MP3) into samples at `sampleRate`. */
export type AudioDecoder = (bytes: ArrayBuffer, sampleRate: number) => Promise<Float32Array>;

/** The browser's own decoder; an offline context needs no tap and plays nothing. */
export const decodeAudio: AudioDecoder = async (bytes, sampleRate) => {
  if (typeof OfflineAudioContext === 'undefined') {
    throw new Error('This browser cannot decode audio.');
  }
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await context.decodeAudioData(bytes);
  return buffer.getChannelData(0).slice();
};
