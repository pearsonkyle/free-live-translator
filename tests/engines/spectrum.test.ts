import { expect, it } from 'vitest';
import { BIN_HZ, spectrogram } from '../../src/engines/pitch/spectrum';
import { SAMPLE_RATE } from '../../src/engines/pitch/track';
it('locates changing frequencies without treating silence as signal', () => {
  const data = Float32Array.from({ length: SAMPLE_RATE }, (_, i) =>
    Math.sin((2 * Math.PI * (i < SAMPLE_RATE / 2 ? 250 : 1000) * i) / SAMPLE_RATE),
  );
  const columns = spectrogram(data);
  const peaks = columns.map((col) => col.indexOf(Math.max(...col)) * BIN_HZ);
  expect(peaks[0]).toBe(250);
  expect(peaks.at(-1)).toBe(1000);
  expect(spectrogram(new Float32Array(1024)).every((c) => c.every((v) => v === 0))).toBe(true);
  expect(spectrogram(new Float32Array())).toEqual([]);
});
