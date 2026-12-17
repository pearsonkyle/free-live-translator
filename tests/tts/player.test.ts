import { describe, expect, it, vi } from 'vitest';
import { createPlayer, normalise, type AudioContextLike } from '../../src/tts/player';

class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  connect = vi.fn();
  start(): void {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
    this.onended?.();
  }
}

function fakeContext(): { ctx: AudioContextLike; sources: FakeSource[]; copied: Float32Array[] } {
  const sources: FakeSource[] = [];
  const copied: Float32Array[] = [];
  const ctx = {
    state: 'suspended',
    destination: {} as AudioNode,
    resume: vi.fn(() => Promise.resolve()),
    createBuffer: (_channels: number, length: number, sampleRate: number) =>
      ({
        length,
        sampleRate,
        copyToChannel: (data: Float32Array) => {
          copied.push(data);
        },
      }) as unknown as AudioBuffer,
    createBufferSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source as unknown as AudioBufferSourceNode;
    },
  };
  return { ctx, sources, copied };
}

describe('normalise', () => {
  it('raises quiet speech towards a 0.9 peak, at most 4 times', () => {
    expect(Array.from(normalise(new Float32Array([0.45, -0.3])))).toEqual([
      expect.closeTo(0.9, 5),
      expect.closeTo(-0.6, 5),
    ]);
    expect(Array.from(normalise(new Float32Array([0.01])))).toEqual([expect.closeTo(0.04, 5)]);
  });

  it('leaves loud or silent clips alone, and returns a copy', () => {
    const loud = new Float32Array([0.95, -1]);
    const out = normalise(loud);
    expect(Array.from(out)).toEqual(Array.from(loud));
    expect(out).not.toBe(loud);
    expect(Array.from(normalise(new Float32Array(3)))).toEqual([0, 0, 0]);
  });
});

describe('createPlayer', () => {
  it('creates the audio context lazily, resumes it on unlock and plays a clip', async () => {
    const { ctx, sources, copied } = fakeContext();
    const create = vi.fn(() => ctx);
    const player = createPlayer(create);
    expect(create).not.toHaveBeenCalled();
    player.unlock();
    expect(create).toHaveBeenCalledTimes(1);
    expect(ctx.resume).toHaveBeenCalled();

    const done = player.play(new Float32Array([0.1, 0.2]), 22050);
    expect(sources[0]?.started).toBe(true);
    expect(copied[0]?.[1]).toBeCloseTo(0.8);
    sources[0]?.onended?.();
    await expect(done).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('stops the previous clip when a new one starts, and on stop()', async () => {
    const { ctx, sources } = fakeContext();
    const player = createPlayer(() => ctx);
    const first = player.play(new Float32Array(4), 16000);
    const second = player.play(new Float32Array(4), 16000);
    await expect(first).resolves.toBeUndefined();
    expect(sources[0]?.stopped).toBe(true);
    player.stop();
    await expect(second).resolves.toBeUndefined();
    expect(sources[1]?.stopped).toBe(true);
  });
});

it('keeps chat usable after a failed audio unlock and retries on the next tap', () => {
  const { ctx } = fakeContext();
  let count = 0;
  const player = createPlayer(() => {
    if (++count === 1) throw new Error('audio unavailable');
    return ctx;
  });
  expect(() => {
    player.unlock();
  }).not.toThrow();
  player.unlock();
  expect(count).toBe(2);
});
