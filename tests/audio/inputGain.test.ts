import { describe, expect, it } from 'vitest';
import { InputGain, MAX_GAIN, TARGET_PEAK } from '../../src/audio/inputGain';

const WINDOW = 512;

function tone(amplitude: number, length = WINDOW, phase = 0): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = amplitude * Math.sin((2 * Math.PI * 440 * (i + phase)) / 16000);
  }
  return out;
}

function peak(samples: Float32Array): number {
  let p = 0;
  for (const s of samples) {
    p = Math.max(p, Math.abs(s));
  }
  return p;
}

describe('InputGain', () => {
  it('leaves normal speech levels alone', () => {
    const gain = new InputGain();
    const loud = tone(0.5);
    const copy = loud.slice();
    gain.process(loud);
    expect(loud).toEqual(copy);
    expect(gain.gain).toBe(1);
  });

  it('never makes audio quieter', () => {
    const gain = new InputGain();
    const veryLoud = tone(0.95);
    gain.process(veryLoud);
    expect(peak(veryLoud)).toBeCloseTo(0.95, 2);
  });

  it('raises quiet speech towards the target level', () => {
    const gain = new InputGain();
    const quiet = 0.02;
    let window = tone(quiet);
    // Ten seconds of a quiet talker: the boost rises and settles.
    for (let n = 0; n < 320; n++) {
      window = tone(quiet, WINDOW, n * WINDOW);
      gain.process(window);
    }
    expect(peak(window)).toBeGreaterThan(TARGET_PEAK * 0.9);
    expect(peak(window)).toBeLessThanOrEqual(TARGET_PEAK + 1e-6);
  });

  it('caps the boost so silence and faint hiss are not blown up', () => {
    const gain = new InputGain();
    let window = tone(0.0001);
    for (let n = 0; n < 1000; n++) {
      window = tone(0.0001);
      gain.process(window);
    }
    expect(gain.gain).toBeCloseTo(MAX_GAIN, 5);
    expect(peak(window)).toBeCloseTo(0.0001 * MAX_GAIN, 5);
  });

  it('drops the boost at once when a loud sound arrives, without clipping', () => {
    const gain = new InputGain();
    for (let n = 0; n < 1000; n++) {
      gain.process(tone(0.001));
    }
    expect(gain.gain).toBeGreaterThan(10);
    const bang = tone(0.6);
    gain.process(bang);
    expect(peak(bang)).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(gain.gain).toBe(1);
  });

  it('raises the boost again slowly after a loud sound', () => {
    const gain = new InputGain();
    gain.process(tone(0.6));
    // Half a second later the boost has not come back yet...
    for (let n = 0; n < 16; n++) {
      gain.process(tone(0.01));
    }
    expect(gain.gain).toBe(1);
    // ...and after two seconds it is only partly back.
    for (let n = 0; n < 47; n++) {
      gain.process(tone(0.01));
    }
    expect(gain.gain).toBeGreaterThan(1.5);
    expect(gain.gain).toBeLessThan(4);
  });

  it('starts over on reset', () => {
    const gain = new InputGain();
    for (let n = 0; n < 1000; n++) {
      gain.process(tone(0.001));
    }
    gain.reset();
    expect(gain.gain).toBe(1);
  });

  it('ignores non-finite samples when measuring the level', () => {
    const gain = new InputGain();
    const window = tone(0.01);
    window[3] = Number.NaN;
    gain.process(window);
    expect(Number.isFinite(gain.gain)).toBe(true);
  });
});
