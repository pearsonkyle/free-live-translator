import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startCapture } from '../../src/audio/capture';

class FakeNode {
  connect<T>(next: T): T {
    return next;
  }
  disconnect(): void {}
}

class FakeTrack extends EventTarget {
  stop = vi.fn();
}

class FakeContext extends EventTarget {
  static last: FakeContext | null = null;
  state: string = 'running';
  sampleRate = 48000;
  destination = new FakeNode();
  audioWorklet = { addModule: vi.fn(() => Promise.resolve()) };
  resume = vi.fn(() => {
    this.state = 'running';
    return Promise.resolve();
  });
  close = vi.fn(() => {
    this.state = 'closed';
    return Promise.resolve();
  });
  constructor() {
    super();
    FakeContext.last = this;
  }
  createMediaStreamSource(): FakeNode {
    return new FakeNode();
  }
  createGain(): FakeNode & { gain: { value: number } } {
    return Object.assign(new FakeNode(), { gain: { value: 1 } });
  }
  setState(state: string): void {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

class FakeWorkletNode extends FakeNode {
  port = { onmessage: null as unknown };
}

let track: FakeTrack;

function lastContext(): FakeContext {
  if (!FakeContext.last) {
    throw new Error('No AudioContext was created');
  }
  return FakeContext.last;
}

beforeEach(() => {
  track = new FakeTrack();
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('AudioWorkletNode', FakeWorkletNode);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn(() => Promise.resolve({ getTracks: () => [track] })),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('startCapture interruptions', () => {
  it('resumes audio that iOS suspended, once the app is visible again', async () => {
    const onEnded = vi.fn();
    const handle = await startCapture(() => undefined, { onEnded });
    const context = lastContext();
    context.resume.mockClear();
    context.setState('interrupted');
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(onEnded).not.toHaveBeenCalled();
    await handle.stop();
  });

  it('reports a microphone that was taken away', async () => {
    const onEnded = vi.fn();
    await startCapture(() => undefined, { onEnded });
    track.dispatchEvent(new Event('ended'));
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(onEnded.mock.calls[0]?.[0]).toMatch(/microphone/i);
  });

  it('stays quiet about its own stop', async () => {
    const onEnded = vi.fn();
    const handle = await startCapture(() => undefined, { onEnded });
    await handle.stop();
    track.dispatchEvent(new Event('ended'));
    lastContext().setState('closed');
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('closes the audio context when the microphone is refused', async () => {
    navigator.mediaDevices.getUserMedia = vi.fn(() =>
      Promise.reject(new DOMException('denied', 'NotAllowedError')),
    );
    await expect(startCapture(() => undefined)).rejects.toThrow(/denied/);
    expect(lastContext().close).toHaveBeenCalled();
  });

  it('releases the microphone when audio setup fails after permission', async () => {
    const failing = class extends FakeContext {
      override audioWorklet = { addModule: vi.fn(() => Promise.reject(new Error('no worklet'))) };
    };
    vi.stubGlobal('AudioContext', failing);
    await expect(startCapture(() => undefined)).rejects.toThrow(/no worklet/);
    expect(track.stop).toHaveBeenCalled();
  });
});
