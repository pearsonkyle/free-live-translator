import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkerRequest } from '../../../src/asr/types';
import type { MtRequest } from '../../../src/mt/types';
import {
  MAX_ROWS,
  Spike,
  type SpikeDeps,
  type WorkerLike,
} from '../../../src/features/translator/Spike';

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
  /** Delivers many messages in one render pass, for tests with hundreds of them. */
  emitAll(messages: readonly unknown[]): void {
    act(() => {
      for (const data of messages) {
        this.onmessage?.(new MessageEvent('message', { data }));
      }
    });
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

const MT_READY = { type: 'ready', loadMs: 4000, modelBytes: 128 * 1048576, fromCache: false };

/** Settings and diagnostics live behind the gear button. */
async function openSettings(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
}

function setup(): {
  worker: FakeWorker;
  mt: FakeWorker<MtRequest>;
  deps: SpikeDeps;
  frames: { push?: (s: Float32Array) => void };
  stop: ReturnType<typeof vi.fn>;
} {
  const worker = new FakeWorker();
  const mt = new FakeWorker<MtRequest>();
  const frames: { push?: (s: Float32Array) => void } = {};
  const stop = vi.fn(() => Promise.resolve());
  const deps: SpikeDeps = {
    createWorker: () => worker,
    createMtWorker: () => mt,
    mtBaseUrl: '/free-live-translator/mt/',
    startCapture: (onFrame) => {
      frames.push = onFrame;
      return Promise.resolve({ inputSampleRate: 48000, stop });
    },
    baseUrl: '/free-live-translator/sherpa/',
  };
  return { worker, mt, deps, frames, stop };
}

describe('Spike', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with only the model download available', () => {
    render(<Spike deps={setup().deps} />);
    expect(screen.getByRole('heading', { name: /download the translator/i })).toBeInTheDocument();
    expect(screen.getByText(/505 MB/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download models/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeDisabled();
  });

  it('loads the models by itself when they were downloaded before', async () => {
    const { worker, mt, deps } = setup();
    deps.hasCachedModels = () => Promise.resolve(true);
    render(<Spike deps={deps} />);
    expect(screen.getByText(/getting ready/i)).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
    });
    expect(worker.sent[0]).toEqual({
      type: 'init',
      baseUrl: '/free-live-translator/sherpa/',
      chineseOnly: false,
    });
    expect(mt.sent[0]).toEqual({ type: 'init', baseUrl: '/free-live-translator/mt/' });
    expect(screen.queryByRole('button', { name: /download models/i })).toBeNull();
    worker.emit(READY);
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
    expect(screen.getByText(/tap start listening/i)).toBeInTheDocument();
  });

  it('asks before the first download when nothing is stored yet', async () => {
    const { worker, deps } = setup();
    deps.hasCachedModels = () => Promise.resolve(false);
    render(<Spike deps={deps} />);
    expect(await screen.findByRole('button', { name: /download models/i })).toBeEnabled();
    expect(worker.sent).toEqual([]);
  });

  it('asks before downloading when the storage check fails', async () => {
    const { worker, deps } = setup();
    deps.hasCachedModels = () => Promise.reject(new Error('denied'));
    render(<Spike deps={deps} />);
    expect(await screen.findByRole('button', { name: /download models/i })).toBeEnabled();
    expect(worker.sent).toEqual([]);
  });

  it('offers to load again, not download, after the engine stops', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /download models/i }));
    worker.emit({ type: 'error', message: 'network down' });
    expect(screen.getByRole('button', { name: /load models again/i })).toBeEnabled();
  });

  it('keeps settings in a sheet that opens from the gear and closes with Escape', async () => {
    render(<Spike deps={setup().deps} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('switch', { name: /battery saver/i })).toBeNull();
    const gear = screen.getByRole('button', { name: 'Settings' });
    await userEvent.click(gear);
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    expect(screen.getByText(/Version \d+\.\d+\.\d+/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(gear).toHaveFocus();
  });

  it('shows an offline badge only when offline', () => {
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<Spike deps={setup().deps} />);
    expect(screen.getByRole('status')).toHaveTextContent('Offline');
    spy.mockRestore();
  });

  it('asks the worker to load and shows download progress', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    expect(worker.sent).toEqual([
      { type: 'init', baseUrl: '/free-live-translator/sherpa/', chineseOnly: false },
    ]);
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
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
    await openSettings();
    expect(screen.getByText(/3\.0 s/)).toBeInTheDocument();
    expect(screen.getByText(/512 MB/)).toBeInTheDocument();
  });

  it('forwards mic frames, renders utterances and stops cleanly', async () => {
    const { worker, deps, frames, stop } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    await userEvent.click(screen.getByRole('button', { name: /start listening/i }));

    const samples = new Float32Array(1600);
    frames.push?.(samples);
    expect(worker.sent.at(-1)).toMatchObject({ type: 'audio', samples });
    expect((worker.sent.at(-1) as { sentAt?: unknown }).sentAt).toBeTypeOf('number');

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
    // Timings are diagnostics: off the main screen unless asked for.
    expect(screen.queryByText(/RTF 0\.20/)).toBeNull();
    await openSettings();
    expect(screen.getByText(/PASS/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: /show timings/i }));
    expect(screen.getByText(/RTF 0\.20/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await userEvent.click(screen.getByRole('button', { name: /stop/i }));
    expect(stop).toHaveBeenCalled();
    expect(worker.sent.at(-1)).toEqual({ type: 'flush' });
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
  });

  it('renders transcript text as plain text, never HTML', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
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
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit({ type: 'utterance', text: 'bad', lang: 'klingon' });
    worker.emit('garbage');
    expect(screen.queryByText('bad')).toBeNull();
    worker.emit({ type: 'error', message: 'Hash mismatch for x' });
    expect(screen.getByRole('alert')).toHaveTextContent('Hash mismatch for x');
    expect(screen.getByRole('button', { name: /load models/i })).toBeEnabled();
  });

  it('reports a previous session that was killed', () => {
    localStorage.setItem('spike.session', JSON.stringify({ startedAt: 0, lastBeatAt: 125000 }));
    render(<Spike deps={setup().deps} />);
    expect(screen.getByText(/ended unexpectedly after 2 min 5 s/i)).toBeInTheDocument();
  });

  it('terminates the worker on unmount', async () => {
    const { worker, deps } = setup();
    const view = render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    view.unmount();
    expect(worker.terminated).toBe(true);
  });

  it('loads the translation model alongside the speech model', async () => {
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    expect(mt.sent).toEqual([{ type: 'init', baseUrl: '/free-live-translator/mt/' }]);
    mt.emit({ type: 'progress', direction: 'zh-en', loaded: 64 * 1048576, total: 128 * 1048576 });
    expect(screen.getByText(/translation model: 64 of 128 MB/i)).toBeInTheDocument();
    mt.emit(MT_READY);
    expect(screen.queryByText(/translation model/i)).toBeNull();
    await openSettings();
    expect(screen.getByText(/translation ready/i)).toBeInTheDocument();
  });

  it('translates Chinese utterances and shows the English under them', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    worker.emit({
      type: 'utterance',
      text: '你好吗',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    });
    expect(mt.sent.at(-1)).toEqual({
      type: 'translate',
      id: 0,
      text: '你好吗',
      direction: 'zh-en',
    });
    expect(screen.getByText(/translating/i)).toBeInTheDocument();
    mt.emit({ type: 'translation', id: 0, text: 'How are you?', ms: 320 });
    expect(screen.getByText('How are you?')).toBeInTheDocument();
    expect(screen.queryByText(/translating/i)).toBeNull();
  });

  it('does not translate English utterances when Translate my English is off', async () => {
    localStorage.setItem('my-english', 'off');
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    worker.emit({
      type: 'utterance',
      text: 'Hello there.',
      lang: 'en',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    });
    expect(mt.sent).toHaveLength(1);
  });

  it('marks skipped and failed translations', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    const utterance = {
      type: 'utterance',
      lang: 'yue',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    };
    worker.emit({ ...utterance, text: '一' });
    worker.emit({ ...utterance, text: '二' });
    mt.emit({ type: 'skipped', id: 0 });
    mt.emit({ type: 'error', id: 1, message: 'bad' });
    expect(screen.getByText(/translation skipped/i)).toBeInTheDocument();
    expect(screen.getByText(/translation failed/i)).toBeInTheDocument();
  });

  it('still transcribes when the translation model fails to load', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit({ type: 'error', message: 'Hash mismatch for enc' });
    worker.emit(READY);
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
    worker.emit({
      type: 'utterance',
      text: '你好',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    });
    expect(screen.getByText('你好')).toBeInTheDocument();
    expect(screen.getByText(/no translation/i)).toBeInTheDocument();
    expect(mt.sent).toHaveLength(1);
  });

  it('turns typed English into Chinese to show someone', async () => {
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    expect(screen.getByRole('button', { name: /show in chinese/i })).toBeDisabled();
    mt.emit(MT_READY);
    await userEvent.type(screen.getByLabelText(/type english/i), '  Where is the station?  ');
    await userEvent.click(screen.getByRole('button', { name: /show in chinese/i }));
    expect(mt.sent.at(-1)).toEqual({
      type: 'translate',
      id: 0,
      text: 'Where is the station?',
      direction: 'en-zh',
      target: 'mandarin',
    });
    expect(screen.getByText('Where is the station?')).toBeInTheDocument();
    mt.emit({ type: 'translation', id: 0, text: '车站在哪里？', ms: 100 });
    const chinese = screen.getByText('车站在哪里？');
    expect(chinese).toHaveClass('shown');
    expect(chinese).toHaveAttribute('lang', 'zh-Hans');
    expect(screen.getByText('Typed')).toBeInTheDocument();
  });

  it('translates pasted Mandarin on the English interface', async () => {
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit(MT_READY);
    await userEvent.type(screen.getByLabelText(/type english/i), '你好');
    await userEvent.click(screen.getByRole('button', { name: /show in english/i }));
    expect(mt.sent.at(-1)).toMatchObject({ text: '你好', direction: 'zh-en' });
  });

  it('does not rewrite typed English as if it were Cantonese', async () => {
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit(MT_READY);
    await userEvent.type(screen.getByLabelText(/type english/i), 'OK 唔该');
    await userEvent.click(screen.getByRole('button', { name: /show in chinese/i }));
    expect(mt.sent.at(-1)).toMatchObject({ text: 'OK 唔该', direction: 'en-zh' });
  });

  it('shows the first-use download of the Chinese output model', async () => {
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit(MT_READY);
    mt.emit({ type: 'progress', direction: 'en-zh', loaded: 32 * 1048576, total: 128 * 1048576 });
    expect(screen.getByText(/chinese output model: 32 of 128 MB/i)).toBeInTheDocument();
    mt.emit({ type: 'progress', direction: 'en-zh', loaded: 128 * 1048576, total: 128 * 1048576 });
    expect(screen.queryByText(/chinese output model/i)).toBeNull();
  });

  it('no longer offers a noisy place switch', () => {
    render(<Spike deps={setup().deps} />);
    expect(screen.queryByRole('switch', { name: /noisy/i })).toBeNull();
  });

  const ENGLISH = {
    type: 'utterance',
    text: 'This food is delicious.',
    lang: 'en',
    startSec: 0,
    durationSec: 1.5,
    decodeMs: 200,
    rtf: 0.13,
  };

  it('translates my spoken English into the chosen Chinese and shows it large', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await openSettings();
    const choice = screen.getByRole('combobox', { name: /translate my english/i });
    expect(choice).toHaveValue('track');
    await userEvent.selectOptions(choice, 'cantonese');
    expect(localStorage.getItem('my-english')).toBe('cantonese');
    expect(screen.getByText(/not spoken-style cantonese/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    // The English to Chinese model starts loading as soon as translation is ready.
    expect(mt.sent.at(-1)).toEqual({ type: 'prepare', direction: 'en-zh' });
    worker.emit(ENGLISH);
    expect(mt.sent.at(-1)).toEqual({
      type: 'translate',
      id: 0,
      text: 'This food is delicious.',
      direction: 'en-zh',
      target: 'cantonese',
    });
    mt.emit({ type: 'translation', id: 0, text: '這食物很好吃', ms: 150 });
    const chinese = screen.getByText('這食物很好吃');
    expect(chinese).toHaveClass('shown');
    expect(chinese).toHaveAttribute('lang', 'zh-HK');
    expect(screen.getByText('This food is delicious.')).toHaveClass('source');
    expect(screen.getByText('English')).toBeInTheDocument();
  });

  it('switches target from the next line and loads the model when picked', async () => {
    localStorage.setItem('my-english', 'off');
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    expect(mt.sent.some((m) => m.type === 'prepare')).toBe(false);
    await openSettings();
    const choice = screen.getByRole('combobox', { name: /translate my english/i });
    await userEvent.selectOptions(choice, 'mandarin');
    expect(mt.sent.at(-1)).toEqual({ type: 'prepare', direction: 'en-zh' });
    worker.emit(ENGLISH);
    expect(mt.sent.at(-1)).toMatchObject({ direction: 'en-zh', target: 'mandarin' });
    await userEvent.selectOptions(choice, 'off');
    const before = mt.sent.length;
    worker.emit({ ...ENGLISH, text: 'Thanks.' });
    expect(mt.sent).toHaveLength(before);
    expect(screen.getByText('Thanks.')).toHaveAttribute('lang', 'en');
  });

  it('remembers the choice and uses it for typed English too', async () => {
    localStorage.setItem('my-english', 'cantonese');
    const { mt, deps } = setup();
    render(<Spike deps={deps} />);
    await openSettings();
    expect(screen.getByRole('combobox', { name: /translate my english/i })).toHaveValue(
      'cantonese',
    );
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit(MT_READY);
    await userEvent.type(screen.getByLabelText(/type english/i), 'Thank you');
    await userEvent.click(screen.getByRole('button', { name: /show in chinese/i }));
    expect(mt.sent.at(-1)).toMatchObject({ direction: 'en-zh', target: 'cantonese' });
  });

  it('warns that Chinese only stops English being heard', async () => {
    localStorage.setItem('my-english', 'off');
    render(<Spike deps={setup().deps} />);
    await openSettings();
    await userEvent.click(screen.getByRole('switch', { name: /chinese only/i }));
    expect(screen.queryByText(/english speech is not recognised/i)).toBeNull();
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /translate my english/i }),
      'mandarin',
    );
    expect(screen.getByText(/english speech is not recognised/i)).toBeInTheDocument();
  });

  it('ends the download line when English to Chinese fails for a spoken line', async () => {
    localStorage.setItem('my-english', 'mandarin');
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    mt.emit({ type: 'progress', direction: 'en-zh', loaded: 10 * 1048576, total: 128 * 1048576 });
    expect(screen.getByText(/chinese output model/i)).toBeInTheDocument();
    worker.emit(ENGLISH);
    mt.emit({ type: 'error', id: 0, message: 'offline' });
    expect(screen.queryByText(/chinese output model/i)).toBeNull();
    expect(screen.getByText(/translation failed/i)).toBeInTheDocument();
  });

  it('keeps English by default and remembers turning Chinese only on', async () => {
    const first = setup();
    const { unmount } = render(<Spike deps={first.deps} />);
    await openSettings();
    const toggle = screen.getByRole('switch', { name: /chinese only/i });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    expect(first.worker.sent[0]).toEqual({
      type: 'init',
      baseUrl: '/free-live-translator/sherpa/',
      chineseOnly: true,
    });
    // Not while the engine is loading.
    expect(toggle).toBeDisabled();
    unmount();

    const second = setup();
    render(<Spike deps={second.deps} />);
    await openSettings();
    expect(screen.getByRole('switch', { name: /chinese only/i })).toBeChecked();
  });

  it('restarts only the speech engine when Chinese only changes after loading', async () => {
    const workers: FakeWorker[] = [];
    const mtWorkers: FakeWorker<MtRequest>[] = [];
    const { deps } = setup();
    deps.createWorker = () => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    };
    deps.createMtWorker = () => {
      const mt = new FakeWorker<MtRequest>();
      mtWorkers.push(mt);
      return mt;
    };
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    workers[0]?.emit(READY);
    mtWorkers[0]?.emit(MT_READY);
    await openSettings();
    await userEvent.click(screen.getByRole('switch', { name: /chinese only/i }));
    expect(workers).toHaveLength(2);
    expect(workers[0]?.terminated).toBe(true);
    expect(workers[1]?.sent[0]).toEqual({
      type: 'init',
      baseUrl: '/free-live-translator/sherpa/',
      chineseOnly: true,
    });
    // The translation model stays loaded.
    expect(mtWorkers).toHaveLength(1);
    expect(mtWorkers[0]?.terminated).toBe(false);
    expect(screen.getByRole('switch', { name: /chinese only/i })).toBeDisabled();
    workers[1]?.emit(READY);
    expect(screen.getByRole('switch', { name: /chinese only/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /start listening/i })).toBeEnabled();
  });

  it('does not restart a translation model that is still loading', async () => {
    const mtWorkers: FakeWorker<MtRequest>[] = [];
    const { deps, worker } = setup();
    deps.createMtWorker = () => {
      const mt = new FakeWorker<MtRequest>();
      mtWorkers.push(mt);
      return mt;
    };
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    await openSettings();
    await userEvent.click(screen.getByRole('switch', { name: /chinese only/i }));
    expect(mtWorkers).toHaveLength(1);
    expect(screen.getByText(/translation model: starting/i)).toBeInTheDocument();
  });

  it('rewrites Cantonese into Mandarin before translating but shows the original', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    worker.emit({
      type: 'utterance',
      text: '佢喺边度？',
      lang: 'yue',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    });
    expect(mt.sent.at(-1)).toEqual({
      type: 'translate',
      id: 0,
      text: '他在哪里？',
      direction: 'zh-en',
    });
    expect(screen.getByText('佢喺边度？')).toBeInTheDocument();
  });

  it('shows the newest block first', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    const utterance = {
      type: 'utterance',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    };
    worker.emit({ ...utterance, text: '第一句' });
    worker.emit({ ...utterance, text: '第二句' });
    await userEvent.type(screen.getByLabelText(/type english/i), 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: /show in chinese/i }));
    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Thanks'),
      expect.stringContaining('第二句'),
      expect.stringContaining('第一句'),
    ]);
  });

  describe('copy translation', () => {
    it('copies only the translated text of a line', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await user.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({
        type: 'utterance',
        text: '你好',
        lang: 'zh',
        startSec: 0,
        durationSec: 1,
        decodeMs: 200,
        rtf: 0.2,
      });
      // Nothing to copy until the translation arrives.
      expect(screen.queryByRole('button', { name: /copy translation/i })).toBeNull();
      mt.emit({ type: 'translation', id: 0, text: 'Hello', ms: 100 });

      await user.click(screen.getByRole('button', { name: /copy translation/i }));
      expect(writeText).toHaveBeenCalledWith('Hello');
      expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    });

    it('copies the Chinese shown for typed English', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await user.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      await user.type(screen.getByLabelText(/type english/i), 'Thanks');
      await user.click(screen.getByRole('button', { name: /show in chinese/i }));
      mt.emit({ type: 'translation', id: 0, text: '谢谢', ms: 100 });
      await user.click(screen.getByRole('button', { name: /copy translation/i }));
      expect(writeText).toHaveBeenCalledWith('谢谢');
    });

    it('says so when the browser refuses to copy', async () => {
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn(() => Promise.reject(new Error('denied'))) },
        configurable: true,
      });
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await user.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({
        type: 'utterance',
        text: '你好',
        lang: 'zh',
        startSec: 0,
        durationSec: 1,
        decodeMs: 200,
        rtf: 0.2,
      });
      mt.emit({ type: 'translation', id: 0, text: 'Hello', ms: 100 });
      await user.click(screen.getByRole('button', { name: /copy translation/i }));
      expect(await screen.findByRole('button', { name: /could not copy/i })).toBeInTheDocument();
    });
  });

  describe('clear transcript', () => {
    const utterance = {
      type: 'utterance',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 200,
      rtf: 0.2,
    };

    it('is hidden until there is something to clear', async () => {
      const { worker, deps } = setup();
      render(<Spike deps={deps} />);
      expect(screen.queryByRole('button', { name: /clear transcript/i })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      expect(screen.queryByRole('button', { name: /clear transcript/i })).toBeNull();
      worker.emit({ ...utterance, text: '第一句' });
      expect(screen.getByRole('button', { name: /clear transcript/i })).toBeInTheDocument();
    });

    it('asks for a second tap, then clears the lines but keeps session totals', async () => {
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({ ...utterance, text: '第一句' });
      worker.emit({ ...utterance, text: '第二句' });

      await userEvent.click(screen.getByRole('button', { name: /clear transcript/i }));
      // One tap only arms it, so a stray touch never wipes the conversation.
      expect(screen.getByText('第一句')).toBeInTheDocument();
      const confirm = screen.getByRole('button', { name: /tap again to clear/i });
      await userEvent.click(confirm);

      expect(screen.queryAllByRole('listitem')).toHaveLength(0);
      expect(screen.queryByText('第一句')).toBeNull();
      expect(screen.getByText(/tap.*start listening/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /clear transcript/i })).toBeNull();

      // A translation that arrives for a cleared line does not bring it back.
      mt.emit({ type: 'translation', id: 0, text: 'First line.', ms: 100 });
      expect(screen.queryByText('First line.')).toBeNull();

      // New lines still appear after clearing.
      worker.emit({ ...utterance, text: '第三句' });
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      await openSettings();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('goes back to unarmed if the second tap does not come', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { worker, deps } = setup();
        render(<Spike deps={deps} />);
        await userEvent.click(screen.getByRole('button', { name: /load models/i }));
        worker.emit(READY);
        worker.emit({ ...utterance, text: '第一句' });
        await userEvent.click(screen.getByRole('button', { name: /clear transcript/i }));
        expect(screen.getByRole('button', { name: /tap again to clear/i })).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(4000);
        });
        expect(screen.getByRole('button', { name: /clear transcript/i })).toBeInTheDocument();
        expect(screen.getByText('第一句')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('also removes the note about older lines', async () => {
      const { worker, deps } = setup();
      render(<Spike deps={deps} />);
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      worker.emitAll(
        Array.from({ length: MAX_ROWS + 1 }, (_, i) => ({ ...utterance, text: `句${String(i)}` })),
      );
      expect(screen.getByText(/older lines are removed/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /clear transcript/i }));
      await userEvent.click(screen.getByRole('button', { name: /tap again to clear/i }));
      expect(screen.queryByText(/older lines are removed/i)).toBeNull();
    });
  });

  it('keeps only recent blocks on screen but counts the whole session', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    const total = MAX_ROWS + 5;
    const indexes = Array.from({ length: total }, (_, i) => i);
    worker.emitAll(
      indexes.map((i) => ({
        type: 'utterance',
        text: `句子${String(i)}。`,
        lang: 'zh',
        startSec: i,
        durationSec: 1,
        decodeMs: 200,
        rtf: 0.2,
      })),
    );
    mt.emitAll(
      indexes.map((i) => ({ type: 'translation', id: i, text: `Sentence ${String(i)}.`, ms: 100 })),
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(MAX_ROWS);
    expect(items[0]).toHaveTextContent(`句子${String(total - 1)}。`);
    expect(screen.queryByText('句子0。')).toBeNull();
    expect(screen.getByText(/older lines are removed/i)).toBeInTheDocument();
    await openSettings();
    expect(screen.getByText(String(total))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${String(total)} done, mean 100 ms`))).toBeInTheDocument();
  });

  it('previews English in Chinese and replaces it with the final pair', async () => {
    const { worker, mt, deps } = setup();
    render(<Spike deps={deps} />);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    worker.emit(READY);
    mt.emit(MT_READY);
    worker.emit({ type: 'partial', text: 'Where is', lang: 'en' });
    expect(mt.sent.at(-1)).toMatchObject({ direction: 'en-zh', target: 'mandarin', id: 0 });
    mt.emit({ type: 'translation', id: 0, text: '在哪里', ms: 50 });
    expect(screen.getByText('在哪里')).toBeInTheDocument();
    worker.emit({
      type: 'utterance',
      text: 'Where is the station?',
      lang: 'en',
      startSec: 0,
      durationSec: 2,
      decodeMs: 20,
      rtf: 0.01,
    });
    mt.emit({ type: 'translation', id: 1, text: '车站在哪里？', ms: 50 });
    expect(screen.queryByText('在哪里')).toBeNull();
    expect(screen.getByText('车站在哪里？')).toBeInTheDocument();
    expect(screen.getByText('Where is the station?')).toBeInTheDocument();
  });
  describe('words so far', () => {
    beforeEach(() => {
      // Only heard Chinese here: no English model is prepared.
      localStorage.setItem('my-english', 'off');
    });

    const utterance = {
      type: 'utterance',
      lang: 'zh',
      startSec: 0,
      durationSec: 3,
      decodeMs: 600,
      rtf: 0.2,
    };

    it('shows and translates speech that has not finished, then replaces it', async () => {
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({ type: 'partial', text: '你今天', lang: 'zh' });
      expect(screen.getByText('你今天')).toBeInTheDocument();
      expect(screen.getByText(/still talking/i)).toBeInTheDocument();
      expect(mt.sent.at(-1)).toEqual({
        type: 'translate',
        id: 0,
        text: '你今天',
        direction: 'zh-en',
      });
      // A second partial does not queue another translation while one is running.
      worker.emit({ type: 'partial', text: '你今天怎么', lang: 'zh' });
      expect(mt.sent).toHaveLength(2);
      mt.emit({ type: 'translation', id: 0, text: 'You today', ms: 200 });
      expect(screen.queryByText('You today')).toBeNull();
      expect(mt.sent.at(-1)).toMatchObject({ text: '你今天怎么' });
      mt.emit({ type: 'translation', id: 1, text: 'How are you today', ms: 50 });
      expect(screen.getByText('How are you today')).toBeInTheDocument();
      expect(screen.queryAllByRole('listitem')).toHaveLength(0);

      worker.emit({ ...utterance, text: '你今天怎么样？' });
      expect(screen.queryByText(/still talking/i)).toBeNull();
      expect(screen.queryByText('You today')).toBeNull();
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(mt.sent.at(-1)).toMatchObject({ text: '你今天怎么样？', direction: 'zh-en' });
      // Partial translations are not counted as session translations.
      expect(screen.queryByText(/1 done/)).toBeNull();
    });

    it('withdraws them on an empty partial and does not translate English', async () => {
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({ type: 'partial', text: 'Hello there', lang: 'en' });
      expect(screen.getByText('Hello there')).toBeInTheDocument();
      expect(mt.sent).toHaveLength(1);
      worker.emit({ type: 'partial', text: '', lang: 'unknown' });
      expect(screen.queryByText('Hello there')).toBeNull();
    });

    it('ignores a late translation of words that have been replaced', async () => {
      const { worker, mt, deps } = setup();
      render(<Spike deps={deps} />);
      await userEvent.click(screen.getByRole('button', { name: /load models/i }));
      worker.emit(READY);
      mt.emit(MT_READY);
      worker.emit({ type: 'partial', text: '你今天', lang: 'zh' });
      worker.emit({ ...utterance, text: '你今天怎么样？' });
      mt.emit({ type: 'translation', id: 0, text: 'You today', ms: 200 });
      expect(screen.queryByText('You today')).toBeNull();
      worker.emit({ type: 'partial', text: '我很好', lang: 'zh' });
      expect(screen.queryByText('You today')).toBeNull();
      expect(mt.sent.at(-1)).toMatchObject({ text: '我很好' });
    });
  });

  it('turns live previews off for battery saver, before or after loading', async () => {
    const { worker, deps } = setup();
    render(<Spike deps={deps} />);
    await openSettings();
    const toggle = screen.getByRole('switch', { name: /battery saver/i });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    expect(worker.sent).toEqual([
      { type: 'init', baseUrl: '/free-live-translator/sherpa/', chineseOnly: false },
      { type: 'previews', enabled: false },
    ]);
    await userEvent.click(toggle);
    expect(worker.sent.at(-1)).toEqual({ type: 'previews', enabled: true });
  });
});
