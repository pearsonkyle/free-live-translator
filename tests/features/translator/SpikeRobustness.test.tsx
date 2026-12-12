import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkerRequest } from '../../../src/asr/types';
import type { CaptureOptions } from '../../../src/audio/capture';
import type { MtRequest } from '../../../src/mt/types';
import { Spike, type SpikeDeps, type WorkerLike } from '../../../src/features/translator/Spike';

class FakeWorker<T = WorkerRequest> implements WorkerLike<T> {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: T[] = [];
  terminated = false;
  postMessage(message: T): void {
    this.sent.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(data: unknown): void {
    act(() => {
      this.onmessage?.(new MessageEvent('message', { data }));
    });
  }
  crash(message: string): void {
    act(() => {
      this.onerror?.(new ErrorEvent('error', { message }));
    });
  }
}

const READY = {
  type: 'ready',
  loadMs: 3000,
  downloadMs: 2000,
  initMs: 1000,
  heapBytes: 512 * 1048576,
  modelBytes: 252 * 1048576,
  fromCache: false,
  version: '1.12.20',
};

const UTTERANCE = {
  type: 'utterance',
  text: 'hello',
  lang: 'en',
  startSec: 0,
  durationSec: 1,
  decodeMs: 100,
  rtf: 0.1,
};

interface Harness {
  workers: FakeWorker[];
  deps: SpikeDeps;
  starts: number;
  stop: ReturnType<typeof vi.fn<() => Promise<void>>>;
  ended: { fire?: ((reason: string) => void) | undefined };
  release: () => void;
}

/** `startCapture` resolves only when `release()` is called, like a permission prompt. */
function setup(): Harness {
  const harness: Harness = {
    workers: [],
    starts: 0,
    stop: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    ended: {},
    release: () => undefined,
    deps: undefined as unknown as SpikeDeps,
  };
  harness.deps = {
    createWorker: () => {
      const worker = new FakeWorker();
      harness.workers.push(worker);
      return worker;
    },
    createMtWorker: () => new FakeWorker<MtRequest>(),
    baseUrl: '/sherpa/',
    mtBaseUrl: '/mt/',
    startCapture: (_onFrame, options?: CaptureOptions) => {
      harness.starts += 1;
      harness.ended.fire = options?.onEnded;
      return new Promise((resolve) => {
        harness.release = () => {
          resolve({ inputSampleRate: 48000, stop: harness.stop });
        };
      });
    },
  };
  return harness;
}

async function loadAndReady(h: Harness): Promise<FakeWorker> {
  await userEvent.click(screen.getByRole('button', { name: /load models/i }));
  const worker = h.workers.at(-1);
  if (!worker) {
    throw new Error('No speech worker was created');
  }
  worker.emit(READY);
  return worker;
}

async function startListening(h: Harness): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: /start listening/i }));
  await act(async () => {
    h.release();
    await Promise.resolve();
  });
}

describe('Spike robustness', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts the microphone only once on a double tap', async () => {
    const h = setup();
    render(<Spike deps={h.deps} />);
    await loadAndReady(h);
    const button = screen.getByRole('button', { name: /start listening/i });
    await userEvent.dblClick(button);
    expect(h.starts).toBe(1);
    expect(screen.getByRole('button', { name: /starting/i })).toBeDisabled();
    await act(async () => {
      h.release();
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: /stop/i })).toBeInTheDocument();
  });

  it('releases a microphone that finishes starting after the page closed', async () => {
    const h = setup();
    const { unmount } = render(<Spike deps={h.deps} />);
    await loadAndReady(h);
    await userEvent.click(screen.getByRole('button', { name: /start listening/i }));
    unmount();
    await act(async () => {
      h.release();
      await Promise.resolve();
    });
    expect(h.stop).toHaveBeenCalled();
  });

  it('returns to ready and explains when the microphone is taken away', async () => {
    const h = setup();
    render(<Spike deps={h.deps} />);
    const worker = await loadAndReady(h);
    await startListening(h);
    await act(async () => {
      h.ended.fire?.('The microphone was disconnected or taken by another app');
      await Promise.resolve();
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/microphone was disconnected/i);
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
    expect(h.stop).toHaveBeenCalled();
    expect(worker.sent).toContainEqual({ type: 'flush' });
  });

  it('recovers from a speech engine crash so the models can be reloaded', async () => {
    const h = setup();
    render(<Spike deps={h.deps} />);
    const worker = await loadAndReady(h);
    await startListening(h);
    worker.crash('out of memory');
    await act(async () => {
      await Promise.resolve();
    });
    expect(h.stop).toHaveBeenCalled();
    expect(worker.terminated).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent(/out of memory/i);
    expect(screen.getByRole('button', { name: /load models/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeDisabled();
  });

  it('still renders when localStorage is unusable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    render(<Spike deps={setup().deps} />);
    expect(screen.getByRole('button', { name: /load models/i })).toBeEnabled();
  });

  it('keeps the newest transcript line, at the top, in view', async () => {
    const scrolled: Element[] = [];
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      const h = setup();
      render(<Spike deps={h.deps} />);
      const worker = await loadAndReady(h);
      worker.emit(UTTERANCE);
      worker.emit({ ...UTTERANCE, text: 'second line' });
      expect(scrolled.at(-1)).toHaveTextContent('second line');
      const items = screen.getAllByRole('listitem');
      expect(items[0]).toHaveTextContent('second line');
      expect(items[0]).toBe(scrolled.at(-1));
    } finally {
      if (original) {
        Object.defineProperty(Element.prototype, 'scrollIntoView', original);
      } else {
        delete (Element.prototype as Partial<Element>).scrollIntoView;
      }
    }
  });
});
