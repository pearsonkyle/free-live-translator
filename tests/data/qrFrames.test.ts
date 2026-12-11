import { describe, expect, it } from 'vitest';
import {
  base45Decode,
  base45Encode,
  crc32,
  FrameCollector,
  makeFrames,
  parseFrame,
  transferId,
} from '../../src/data/qrFrames';

const text = new TextEncoder();

function bytes(length: number, seed = 7): Uint8Array {
  const out = new Uint8Array(length);
  let value = seed;
  for (let i = 0; i < length; i += 1) {
    value = (value * 1103515245 + 12345) % 2 ** 31;
    out[i] = value & 0xff;
  }
  return out;
}

describe('Base45', () => {
  it('matches the examples in RFC 9285', () => {
    expect(base45Encode(text.encode('AB'))).toBe('BB8');
    expect(base45Encode(text.encode('Hello!!'))).toBe('%69 VD92EX0');
    expect(base45Encode(text.encode('base-45'))).toBe('UJCLQE7W581');
    expect(new TextDecoder().decode(base45Decode('QED8WEX0'))).toBe('ietf!');
  });

  it('round-trips any bytes, odd lengths included', () => {
    for (const length of [0, 1, 2, 3, 255, 1000]) {
      const input = bytes(length, length + 1);
      expect(base45Decode(base45Encode(input))).toEqual(input);
    }
  });

  it('rejects text that is not Base45', () => {
    expect(() => base45Decode('abc')).toThrow();
    expect(() => base45Decode('GGW')).toThrow();
    expect(() => base45Decode('A')).toThrow();
  });
});

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(text.encode('123456789'))).toBe(0xcbf43926);
  });
});

describe('frames', () => {
  const payload = bytes(2500);
  const frames = makeFrames(payload, 'AB12C', 700);

  it('cuts bytes into numbered frames of QR alphanumeric text', () => {
    expect(frames).toHaveLength(4);
    expect(frames[0]).toMatch(/^LT1:AB12C:1\/4:[0-9A-F]{8}:/);
    for (const frame of frames) {
      expect(frame).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
    }
    expect(parseFrame(frames[3] ?? '')?.bytes).toHaveLength(400);
  });

  it('makes ids from QR alphanumeric characters', () => {
    expect(transferId(() => 0.5)).toMatch(/^[0-9A-Z]{5}$/);
  });

  it('rejects damaged and foreign frames', () => {
    const frame = frames[1] ?? '';
    const damaged = frame.slice(0, -1) + (frame.endsWith('0') ? '1' : '0');
    expect(parseFrame(damaged)).toBeNull();
    expect(parseFrame('https://example.com')).toBeNull();
    expect(parseFrame('LT1:AB12C:5/4:00000000:')).toBeNull();
  });

  it('collects frames in any order, with repeats and losses', () => {
    const collector = new FrameCollector();
    const [one = '', two = '', three = '', four = ''] = frames;
    expect(collector.add(three).result).toBe('new');
    expect(collector.add(one)).toMatchObject({ received: 2, total: 4, missing: [2, 4] });
    expect(collector.add(three).result).toBe('repeat');
    expect(collector.add(`${two.slice(0, -2)}??`).result).toBe('ignored');
    expect(collector.bytes()).toBeNull();
    collector.add(four);
    const last = collector.add(two);
    expect(last.done).toBe(true);
    expect(collector.bytes()).toEqual(payload);
  });

  it('starts again when a different transfer appears', () => {
    const collector = new FrameCollector();
    collector.add(frames[0] ?? '');
    const other = makeFrames(bytes(10), 'ZZZZZ');
    const status = collector.add(other[0] ?? '');
    expect(status).toMatchObject({ received: 1, total: 1, done: true });
    expect(collector.bytes()).toEqual(bytes(10));
  });

  it('sends an empty payload as one frame', () => {
    const empty = makeFrames(new Uint8Array(0), 'EMPTY');
    expect(empty).toHaveLength(1);
    const collector = new FrameCollector();
    expect(collector.add(empty[0] ?? '').done).toBe(true);
    expect(collector.bytes()).toEqual(new Uint8Array(0));
  });
});
