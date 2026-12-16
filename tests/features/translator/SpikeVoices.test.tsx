import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkerRequest } from '../../../src/asr/types';
import { LocaleContext } from '../../../src/i18n/context';
import type { Locale } from '../../../src/i18n/locale';
import type { MtRequest } from '../../../src/mt/types';
import type { Player } from '../../../src/tts/player';
import type { TtsRequest } from '../../../src/tts/types';
import { Spike, type SpikeDeps, type WorkerLike } from '../../../src/features/translator/Spike';
import { manifestJson } from '../../tts/fixture';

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
}

const READY = {
  type: 'ready',
  loadMs: 3000,
  downloadMs: 2000,
  initMs: 1000,
  heapBytes: 512 * 1048576,
  modelBytes: 252 * 1048576,
  fromCache: true,
  version: '1.12.20',
};

function memoryCaches(stored: string[]): { caches: CacheStorage; keys: Set<string> } {
  const keys = new Set(stored);
  const cache = {
    match: (url: string) => Promise.resolve(keys.has(url) ? new Response('x') : undefined),
    put: (url: string) => {
      keys.add(url);
      return Promise.resolve();
    },
    delete: (url: string) => Promise.resolve(keys.delete(url)),
  };
  return {
    caches: { open: () => Promise.resolve(cache) } as unknown as CacheStorage,
    keys,
  };
}

interface Setup {
  worker: FakeWorker;
  mt: FakeWorker<MtRequest>;
  tts: FakeWorker<TtsRequest>[];
  player: Player & { finish: () => void };
  keys: Set<string>;
  frames: (samples: Float32Array) => void;
}

function setup(stored: string[] = [], locale: Locale = 'en'): Setup {
  const worker = new FakeWorker();
  const mt = new FakeWorker<MtRequest>();
  const tts: FakeWorker<TtsRequest>[] = [];
  let finish = (): void => undefined;
  const player = {
    play: vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    ),
    stop: vi.fn(),
    unlock: vi.fn(),
    finish: () => {
      finish();
    },
  };
  const { caches, keys } = memoryCaches(stored.map((id) => `/tts/voices/${id}/part-000.bin`));
  const result: Setup = { worker, mt, tts, player, keys, frames: () => undefined };
  const deps: SpikeDeps = {
    createWorker: () => worker,
    createMtWorker: () => mt,
    startCapture: (onFrame) => {
      result.frames = onFrame;
      return Promise.resolve({ inputSampleRate: 48000, stop: () => Promise.resolve() });
    },
    baseUrl: '/sherpa/',
    mtBaseUrl: '/mt/',
    speech: {
      baseUrl: '/tts/',
      createWorker: () => {
        const created = new FakeWorker<TtsRequest>();
        tts.push(created);
        return created;
      },
      player,
      caches,
      fetchFn: () => Promise.resolve(Response.json(manifestJson())),
    },
  };
  render(
    <LocaleContext value={locale}>
      <Spike deps={deps} />
    </LocaleContext>,
  );
  return result;
}

async function loadAll(s: Setup): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Download models' }));
  s.worker.emit(READY);
  s.mt.emit({ type: 'ready', loadMs: 4000, modelBytes: 1, fromCache: true });
}

async function openVoices(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('region', { name: 'Voices' });
}

describe('Voices', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lists the voices with their sizes and downloads one on request', async () => {
    const s = setup();
    const voices = await openVoices();
    // The name on its own line, so it does not wrap beside the button on a phone.
    expect(await within(voices).findByText('Huayan')).toBeInTheDocument();
    expect(within(voices).getByText('Mandarin, female · 62 MB')).toBeInTheDocument();
    expect(within(voices).getByText('Xiaomai')).toBeInTheDocument();
    expect(within(voices).getByText('Ryan')).toBeInTheDocument();
    expect(within(voices).getByText(/^English, male · \d+ MB$/)).toBeInTheDocument();
    expect(within(voices).getByText(/about 3 seconds of work per second/)).toBeInTheDocument();
    expect(within(voices).getByText(/also downloads the 12 MB voice engine/)).toBeInTheDocument();
    expect(
      within(voices).getByText(/Download a Mandarin or Cantonese voice first/),
    ).toBeInTheDocument();

    await userEvent.click(within(voices).getByRole('button', { name: 'Download Huayan' }));
    expect(s.player.unlock).toHaveBeenCalled();
    const downloader = s.tts[0];
    expect(downloader?.sent).toEqual([
      { type: 'download', baseUrl: '/tts/', voiceId: 'zh-huayan' },
    ]);
    downloader?.emit({
      type: 'progress',
      voiceId: 'zh-huayan',
      loaded: 10 * 1048576,
      total: 74 * 1048576,
    });
    expect(within(voices).getByText('Mandarin, female · 10 of 74 MB')).toBeInTheDocument();
    expect(within(voices).getByRole('button', { name: 'Download Huayan' })).toBeDisabled();

    s.keys.add('/tts/voices/zh-huayan/part-000.bin');
    downloader?.emit({ type: 'downloaded', voiceId: 'zh-huayan' });
    expect(downloader?.terminated).toBe(true);
    expect(
      await within(voices).findByText('Mandarin, female · On this device · 62 MB'),
    ).toBeInTheDocument();
    expect(within(voices).queryByText(/Download a Mandarin or Cantonese voice first/)).toBeNull();
  });

  it('deletes a stored voice', async () => {
    const s = setup(['en-ryan']);
    const voices = await openVoices();
    await userEvent.click(await within(voices).findByRole('button', { name: 'Delete Ryan' }));
    await waitFor(() => {
      expect(within(voices).getByRole('button', { name: 'Download Ryan' })).toBeInTheDocument();
    });
    expect(s.keys.has('/tts/voices/en-ryan/part-000.bin')).toBe(false);
  });

  it('offers a choice of English voice once both are stored', async () => {
    setup(['en-ryan', 'en-lessac']);
    const voices = await openVoices();
    const select = await within(voices).findByRole('combobox', { name: 'English voice' });
    expect(select).toHaveValue('en-lessac');
    await userEvent.selectOptions(select, 'en-ryan');
    expect(localStorage.getItem('english-voice')).toBe('en-ryan');
  });

  it('reads a translated line aloud with the stored English voice', async () => {
    const s = setup(['en-ryan']);
    await loadAll(s);
    await userEvent.click(screen.getByRole('button', { name: 'Start listening' }));
    s.worker.emit({
      type: 'utterance',
      text: '你好',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 100,
      rtf: 0.1,
    });
    const request = s.mt.sent.find((m) => m.type === 'translate');
    expect(request).toBeDefined();
    s.mt.emit({ type: 'translation', id: (request as { id: number }).id, text: 'Hello', ms: 50 });

    const read = await screen.findByRole('button', { name: 'Read aloud' });
    await userEvent.click(read);
    const speaker = s.tts[0];
    expect(speaker?.sent).toEqual([
      { type: 'load', baseUrl: '/tts/', voiceId: 'en-ryan' },
      { type: 'speak', id: 0, text: 'Hello', speed: 1 },
    ]);
    expect(screen.getByRole('button', { name: 'Stop reading' })).toBeInTheDocument();

    // While the app speaks, the mic's audio is not sent to the recogniser.
    const before = s.worker.sent.length;
    speaker?.emit({
      type: 'audio',
      id: 0,
      samples: new Float32Array(100),
      sampleRate: 22050,
      ms: 20,
    });
    expect(s.player.play).toHaveBeenCalledTimes(1);
    expect(s.worker.sent.slice(before)).toEqual([{ type: 'flush' }]);
    s.frames(new Float32Array(160));
    expect(s.worker.sent.slice(before)).toEqual([{ type: 'flush' }]);

    await act(async () => {
      s.player.finish();
      await Promise.resolve();
    });
    expect(await screen.findByRole('button', { name: 'Read aloud' })).toBeInTheDocument();
  });

  it('reads my English aloud in Cantonese when that is on', async () => {
    localStorage.setItem('my-english', 'cantonese');
    const s = setup(['zh-huayan', 'yue-xiaomai']);
    const voices = await openVoices();
    await userEvent.click(
      await within(voices).findByRole('switch', { name: 'Read my Chinese aloud' }),
    );
    expect(localStorage.getItem('read-aloud')).toBe('on');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await loadAll(s);

    await userEvent.type(screen.getByLabelText('Type English to show in Chinese'), 'Thank you');
    await userEvent.click(screen.getByRole('button', { name: 'Show in Chinese' }));
    const request = s.mt.sent.find((m) => m.type === 'translate');
    s.mt.emit({
      type: 'translation',
      id: (request as { id: number }).id,
      text: '多謝,你好?',
      ms: 50,
    });
    // English punctuation in Chinese is cleaned first: it crashes the voice engine.
    expect(s.tts[0]?.sent).toEqual([
      { type: 'load', baseUrl: '/tts/', voiceId: 'yue-xiaomai' },
      { type: 'speak', id: 0, text: '多謝，你好？', speed: 1 },
    ]);
  });

  it('switches voice by replacing the worker, and shows voice errors', async () => {
    const s = setup(['zh-huayan', 'en-ryan']);
    await loadAll(s);
    await userEvent.type(screen.getByLabelText('Type English to show in Chinese'), 'Hi');
    await userEvent.click(screen.getByRole('button', { name: 'Show in Chinese' }));
    const request = s.mt.sent.find((m) => m.type === 'translate') as { id: number };
    s.mt.emit({ type: 'translation', id: request.id, text: '你好', ms: 50 });
    await userEvent.click(await screen.findByRole('button', { name: 'Read aloud' }));
    expect(s.tts[0]?.sent[0]).toEqual({ type: 'load', baseUrl: '/tts/', voiceId: 'zh-huayan' });
    s.tts[0]?.emit({ type: 'error', id: 0, message: 'out of memory' });
    expect(screen.getByRole('alert')).toHaveTextContent('Voice: out of memory');

    // An English line needs the English voice: the Mandarin worker is replaced.
    s.worker.emit({
      type: 'utterance',
      text: '谢谢',
      lang: 'zh',
      startSec: 0,
      durationSec: 1,
      decodeMs: 100,
      rtf: 0.1,
    });
    const heard = s.mt.sent.filter((m) => m.type === 'translate').at(-1) as { id: number };
    s.mt.emit({ type: 'translation', id: heard.id, text: 'Thanks', ms: 50 });
    const [newest] = await screen.findAllByRole('button', { name: 'Read aloud' });
    await userEvent.click(newest as HTMLElement);
    // The failed worker was dropped when it reported the error.
    expect(s.tts[0]?.terminated).toBe(true);
    expect(s.tts[1]?.sent).toEqual([
      { type: 'load', baseUrl: '/tts/', voiceId: 'en-ryan' },
      { type: 'speak', id: 1, text: 'Thanks', speed: 1 },
    ]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('labels the voices in Simplified Chinese', async () => {
    setup([], 'zh-Hans');
    await userEvent.click(screen.getByRole('button', { name: '设置' }));
    const voices = screen.getByRole('region', { name: '语音朗读' });
    expect(await within(voices).findByText('Huayan')).toBeInTheDocument();
    expect(within(voices).getByText('普通话，女声 · 62 MB')).toBeInTheDocument();
    expect(within(voices).getByRole('switch', { name: '朗读英文译文' })).toBeInTheDocument();
    expect(within(voices).getByText('请先下载英语语音。')).toBeInTheDocument();
  });
});

const HEARD = { startSec: 0, durationSec: 1, decodeMs: 100, rtf: 0.1 };

function lastTranslate(s: Setup): Extract<MtRequest, { type: 'translate' }> {
  const request = s.mt.sent.filter((m) => m.type === 'translate').at(-1);
  if (request?.type !== 'translate') {
    throw new Error('no translate request');
  }
  return request;
}

/** A Chinese speaker using the Chinese interface: the owner settings are mirrored. */
describe('Chinese-speaking owner', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  async function loadAllChinese(s: Setup): Promise<void> {
    await userEvent.click(screen.getByRole('button', { name: /^下[载載]模型$/ }));
    s.worker.emit(READY);
    s.mt.emit({ type: 'ready', loadMs: 4000, modelBytes: 1, fromCache: true });
  }

  it('offers "show my Chinese in English" instead of "translate my English"', async () => {
    setup([], 'zh-Hans');
    await userEvent.click(screen.getByRole('button', { name: '设置' }));
    expect(screen.queryByRole('combobox', { name: /把我的英语翻译成/ })).toBeNull();
    const toggle = screen.getByRole('switch', { name: '把我说的中文显示为英文' });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    expect(localStorage.getItem('my-chinese')).toBe('on');
  });

  it('keeps "translate my English" in the English interface', async () => {
    setup([], 'en');
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('combobox', { name: /translate my english/i })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /show my chinese/i })).toBeNull();
  });

  it('shows typed Chinese as large English and reads it aloud in English', async () => {
    localStorage.setItem('read-aloud', 'on');
    const s = setup(['en-ryan'], 'zh-Hans');
    await loadAllChinese(s);
    await userEvent.type(screen.getByLabelText('输入中文，显示为英文'), '谢谢你');
    await userEvent.click(screen.getByRole('button', { name: '显示英文' }));
    const request = lastTranslate(s);
    expect(request).toMatchObject({ text: '谢谢你', direction: 'zh-en' });
    s.mt.emit({ type: 'translation', id: request.id, text: 'Thank you', ms: 50 });
    const english = screen.getByText('Thank you');
    expect(english).toHaveClass('shown');
    expect(english).toHaveAttribute('lang', 'en');
    expect(screen.getByText('谢谢你')).toHaveAttribute('lang', 'zh-Hans');
    await waitFor(() => {
      expect(s.tts[0]?.sent).toEqual([
        { type: 'load', baseUrl: '/tts/', voiceId: 'en-ryan' },
        { type: 'speak', id: 0, text: 'Thank you', speed: 1 },
      ]);
    });
  });

  it('uses the chosen Cantonese target without reading it aloud', async () => {
    localStorage.setItem('read-aloud', 'on');
    localStorage.setItem('my-english', 'cantonese');
    const s = setup(['en-ryan', 'yue-xiaomai'], 'zh-Hant');
    await loadAllChinese(s);
    s.worker.emit({ type: 'utterance', text: 'Where is the toilet?', lang: 'en', ...HEARD });
    const request = lastTranslate(s);
    expect(request).toMatchObject({
      text: 'Where is the toilet?',
      direction: 'en-zh',
      target: 'cantonese',
    });
    s.mt.emit({ type: 'translation', id: request.id, text: '洗手間在哪裡？', ms: 50 });
    const chinese = screen.getByText('洗手間在哪裡？');
    expect(chinese).not.toHaveClass('shown');
    expect(chinese).toHaveAttribute('lang', 'zh-HK');
    expect(screen.getByText('Where is the toilet?')).toHaveAttribute('lang', 'en');
    expect(s.tts).toHaveLength(0);
  });

  it('shows heard Chinese as large English only when "show my Chinese" is on', async () => {
    localStorage.setItem('read-aloud', 'on');
    const s = setup(['en-ryan'], 'zh-Hans');
    await loadAllChinese(s);
    s.worker.emit({ type: 'utterance', text: '你好', lang: 'zh', ...HEARD });
    let request = lastTranslate(s);
    s.mt.emit({ type: 'translation', id: request.id, text: 'Hello', ms: 50 });
    expect(screen.getByText('Hello')).not.toHaveClass('shown');
    expect(s.tts).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: '设置' }));
    await userEvent.click(screen.getByRole('switch', { name: '把我说的中文显示为英文' }));
    await userEvent.click(screen.getByRole('button', { name: '关闭' }));
    s.worker.emit({ type: 'utterance', text: '再见', lang: 'zh', ...HEARD });
    request = lastTranslate(s);
    expect(request).toMatchObject({ text: '再见', direction: 'zh-en' });
    s.mt.emit({ type: 'translation', id: request.id, text: 'Goodbye', ms: 50 });
    expect(screen.getByText('Goodbye')).toHaveClass('shown');
    await waitFor(() => {
      expect(s.tts[0]?.sent.at(-1)).toMatchObject({ type: 'speak', text: 'Goodbye' });
    });
  });

  it('leaves heard English untranslated in the English interface when asked to', async () => {
    localStorage.setItem('my-english', 'off');
    const s = setup([], 'en');
    await loadAll(s);
    s.worker.emit({ type: 'utterance', text: 'Where is the toilet?', lang: 'en', ...HEARD });
    expect(s.mt.sent.some((m) => m.type === 'translate')).toBe(false);
  });
});
