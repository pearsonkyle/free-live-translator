import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkerRequest } from '../../src/asr/types';
import { Spike, type SpikeDeps, type WorkerLike } from '../../src/ui/Spike';

class FakeWorker implements WorkerLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: WorkerRequest[] = [];
  terminated = false;
  postMessage(message: WorkerRequest): void {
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

function setup(): {
  worker: FakeWorker;
  deps: SpikeDeps;
  frames: { push?: (s: Float32Array) => void };
  stop: ReturnType<typeof vi.fn>;
} {
  const worker = new FakeWorker();
  const frames: { push?: (s: Float32Array) => void } = {};
  const stop = vi.fn(() => Promise.resolve());
  const deps: SpikeDeps = {
    createWorker: () => worker,
    startCapture: (onFrame) => {
      frames.push = onFrame;
      return Promise.resolve({ inputSampleRate: 48000, stop });
    },
    baseUrl: '/translation-website/sherpa/',
  };
  return { worker, deps, frames, stop };
}

describe('Spike', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with only the model download available', () => {
    render(<Spike deps={setup().deps} />);
    expect(screen.getByRole('button', { name: /load speech model/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeDisabled();
  });

  it('asks the worker to load and shows download progress', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    expect(worker.sent).toEqual([{ type: 'init', baseUrl: '/translation-website/sherpa/' }]);
    worker.emit({
      type: 'progress',
      stage: 'download',
      loaded: 50 * 1048576,
      total: 200 * 1048576,
    });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText(/50 of 200 MB/)).toBeInTheDocument();
  });

  it('enables listening once the model is ready and shows load stats', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    worker.emit(READY);
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
    expect(screen.getByText(/3\.0 s/)).toBeInTheDocument();
    expect(screen.getByText(/512 MB/)).toBeInTheDocument();
  });

  it('forwards mic frames, renders utterances and stops cleanly', async () => {
    const { worker, deps, frames, stop } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    worker.emit(READY);
    await userEvent.click(screen.getByRole('button', { name: /start listening/i }));

    const samples = new Float32Array(1600);
    frames.push?.(samples);
    expect(worker.sent.at(-1)).toEqual({ type: 'audio', samples });

    worker.emit({
      type: 'utterance',
      text: '呢几个字',
      lang: 'yue',
      startSec: 0,
      durationSec: 3,
      decodeMs: 600,
      rtf: 0.2,
    });
    expect(screen.getByText('呢几个字')).toBeInTheDocument();
    expect(screen.getByText('Cantonese')).toBeInTheDocument();
    expect(screen.getByText(/PASS/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /stop/i }));
    expect(stop).toHaveBeenCalled();
    expect(worker.sent.at(-1)).toEqual({ type: 'flush' });
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
  });

  it('renders transcript text as plain text, never HTML', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    worker.emit(READY);
    worker.emit({
      type: 'utterance',
      text: '<img src=x onerror=alert(1)>',
      lang: 'en',
      startSec: 0,
      durationSec: 1,
      decodeMs: 1,
      rtf: 0.001,
    });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  it('ignores malformed worker messages and shows worker errors', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    worker.emit({ type: 'utterance', text: 'bad', lang: 'klingon' });
    worker.emit('garbage');
    expect(screen.queryByText('bad')).toBeNull();
    worker.emit({ type: 'error', message: 'Hash mismatch for x' });
    expect(screen.getByRole('alert')).toHaveTextContent('Hash mismatch for x');
    expect(screen.getByRole('button', { name: /load speech model/i })).toBeEnabled();
  });

  it('reports a previous session that was killed', () => {
    localStorage.setItem('spike.session', JSON.stringify({ startedAt: 0, lastBeatAt: 125000 }));
    render(<Spike deps={setup().deps} />);
    expect(screen.getByText(/ended unexpectedly after 2 min 5 s/i)).toBeInTheDocument();
  });

  it('terminates the worker on unmount', async () => {
    const { worker, deps } = setup();
    const view = render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load speech model/i }));
    view.unmount();
    expect(worker.terminated).toBe(true);
  });
});
