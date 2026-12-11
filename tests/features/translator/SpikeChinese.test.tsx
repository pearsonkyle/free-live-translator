import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkerRequest } from '../../../src/asr/types';
import { LocaleContext } from '../../../src/i18n/context';
import type { Locale } from '../../../src/i18n/locale';
import type { MtRequest } from '../../../src/mt/types';
import { Spike, type SpikeDeps, type WorkerLike } from '../../../src/features/translator/Spike';

class FakeWorker<T = WorkerRequest> implements WorkerLike<T> {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: T[] = [];
  postMessage(message: T): void {
    this.sent.push(message);
  }
  terminate(): void {
    // nothing to release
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

function renderIn(locale: Locale): { worker: FakeWorker; mt: FakeWorker<MtRequest> } {
  const worker = new FakeWorker();
  const mt = new FakeWorker<MtRequest>();
  const deps: SpikeDeps = {
    createWorker: () => worker,
    createMtWorker: () => mt,
    startCapture: () => Promise.resolve({ inputSampleRate: 48000, stop: () => Promise.resolve() }),
    baseUrl: '/sherpa/',
    mtBaseUrl: '/mt/',
  };
  render(
    <LocaleContext value={locale}>
      <Spike deps={deps} />
    </LocaleContext>,
  );
  return { worker, mt };
}

describe('Spike in Chinese', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows controls, status and transcript labels in Traditional Chinese', async () => {
    const { worker } = renderIn('zh-Hant');
    expect(screen.getByRole('heading', { name: '即時翻譯' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '下載翻譯器' })).toBeInTheDocument();
    expect(screen.getByText(/只需下載一次/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '下載模型' }));
    worker.emit(READY);
    await userEvent.click(screen.getByRole('button', { name: '設定' }));
    expect(screen.getByRole('dialog', { name: '設定' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: '只限中文' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: '省電模式' })).toBeInTheDocument();
    expect(screen.getByText(/來自快取/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '關閉' }));
    await userEvent.click(screen.getByRole('button', { name: '開始收聽' }));
    expect(screen.getByText(/等待說話/)).toBeInTheDocument();
    worker.emit({ type: 'speech', active: true });
    expect(screen.getByText(/正在聽到說話/)).toBeInTheDocument();
    worker.emit({
      type: 'utterance',
      text: '呢几个字',
      lang: 'yue',
      startSec: 0,
      durationSec: 3,
      decodeMs: 600,
      rtf: 0.2,
    });
    expect(screen.getByText('粵語')).toBeInTheDocument();
    expect(screen.getByText('沒有翻譯（模型未載入）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '停止' })).toBeInTheDocument();
  });

  it('takes typed Chinese and shows it in English in the Simplified interface', async () => {
    const { mt } = renderIn('zh-Hans');
    await userEvent.click(screen.getByRole('button', { name: '下载模型' }));
    expect(screen.getByText('翻译模型：正在启动…')).toBeInTheDocument();
    mt.emit({ type: 'ready', loadMs: 4000, modelBytes: 1, fromCache: false });
    expect(screen.queryByText('翻译模型：正在启动…')).toBeNull();
    expect(screen.queryByLabelText('输入英文，显示为中文')).toBeNull();
    const box = screen.getByLabelText('输入中文，显示为英文');
    expect(box).toHaveAttribute('lang', 'zh-Hans');
    await userEvent.type(box, '  车站在哪里？  ');
    await userEvent.click(screen.getByRole('button', { name: '显示英文' }));
    expect(mt.sent.at(-1)).toEqual({
      type: 'translate',
      id: 0,
      text: '车站在哪里？',
      direction: 'zh-en',
    });
    expect(screen.getByText('正在翻译…')).toBeInTheDocument();
    expect(screen.getByText('输入')).toBeInTheDocument();
    mt.emit({ type: 'translation', id: 0, text: 'Where is the station?', ms: 100 });
    expect(screen.getByText('Where is the station?')).toBeInTheDocument();
    expect(screen.getByText('车站在哪里？')).toBeInTheDocument();
  });

  it('takes typed Chinese in the Traditional interface and rewrites Cantonese words', async () => {
    const { mt } = renderIn('zh-Hant');
    await userEvent.click(screen.getByRole('button', { name: '下載模型' }));
    mt.emit({ type: 'ready', loadMs: 4000, modelBytes: 1, fromCache: false });
    const box = screen.getByLabelText('輸入中文，顯示為英文');
    expect(box).toHaveAttribute('lang', 'zh-Hant');
    await userEvent.type(box, '唔该晒');
    await userEvent.click(screen.getByRole('button', { name: '顯示英文' }));
    expect(mt.sent.at(-1)).toEqual({ type: 'translate', id: 0, text: '谢谢', direction: 'zh-en' });
    expect(screen.getByText('唔该晒')).toHaveAttribute('lang', 'zh-Hant');
  });

  it('switches the typing box when the interface language changes', async () => {
    const worker = new FakeWorker();
    const mt = new FakeWorker<MtRequest>();
    const deps: SpikeDeps = {
      createWorker: () => worker,
      createMtWorker: () => mt,
      startCapture: () =>
        Promise.resolve({ inputSampleRate: 48000, stop: () => Promise.resolve() }),
      baseUrl: '/sherpa/',
      mtBaseUrl: '/mt/',
    };
    const { rerender } = render(
      <LocaleContext value="en">
        <Spike deps={deps} />
      </LocaleContext>,
    );
    await userEvent.click(screen.getByRole('button', { name: /load models/i }));
    mt.emit({ type: 'ready', loadMs: 4000, modelBytes: 1, fromCache: false });
    expect(screen.getByLabelText('Type English to show in Chinese')).toHaveAttribute('lang', 'en');
    rerender(
      <LocaleContext value="zh-Hans">
        <Spike deps={deps} />
      </LocaleContext>,
    );
    await userEvent.type(screen.getByLabelText('输入中文，显示为英文'), '谢谢');
    await userEvent.click(screen.getByRole('button', { name: '显示英文' }));
    expect(mt.sent.at(-1)).toMatchObject({ text: '谢谢', direction: 'zh-en' });
    rerender(
      <LocaleContext value="en">
        <Spike deps={deps} />
      </LocaleContext>,
    );
    await userEvent.type(screen.getByLabelText('Type English to show in Chinese'), 'Thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Show in Chinese' }));
    expect(mt.sent.at(-1)).toMatchObject({ text: 'Thanks', direction: 'en-zh' });
  });

  it('offers showing my Chinese in English instead of translating my English', async () => {
    renderIn('zh-Hant');
    await userEvent.click(screen.getByRole('button', { name: '設定' }));
    expect(screen.queryByRole('combobox', { name: /把我的英語翻譯成/ })).toBeNull();
    expect(screen.getByRole('switch', { name: '把我說的中文顯示為英文' })).toBeInTheDocument();
    expect(screen.getByText(/以大字顯示/)).toBeInTheDocument();
    expect(screen.queryByText(/嘈雜|noisy/i)).toBeNull();
  });

  it('labels microphone errors in Chinese', async () => {
    const worker = new FakeWorker();
    const deps: SpikeDeps = {
      createWorker: () => worker,
      createMtWorker: () => new FakeWorker<MtRequest>(),
      startCapture: () => Promise.reject(new Error('Permission denied')),
      baseUrl: '/sherpa/',
      mtBaseUrl: '/mt/',
    };
    render(
      <LocaleContext value="zh-Hans">
        <Spike deps={deps} />
      </LocaleContext>,
    );
    await userEvent.click(screen.getByRole('button', { name: '下载模型' }));
    worker.emit(READY);
    await userEvent.click(screen.getByRole('button', { name: '开始收听' }));
    expect(screen.getByRole('alert')).toHaveTextContent('麦克风：Permission denied');
  });
});
