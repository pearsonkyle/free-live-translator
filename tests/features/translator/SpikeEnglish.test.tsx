import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, useSettings } from '../../../src/app/settings';
import type { WorkerRequest } from '../../../src/asr/types';
import type { Dictionary } from '../../../src/engines/dictionary/dictionary';
import { readingWords } from '../../../src/features/translator/readings';
import { Spike, type SpikeDeps, type WorkerLike } from '../../../src/features/translator/Spike';
import type { MtRequest } from '../../../src/mt/types';
import { fixtureDictionary } from '../../engines/fixtures';

class FakeWorker<T = WorkerRequest> implements WorkerLike<T> {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: T[] = [];
  postMessage(message: T): void {
    this.sent.push(message);
  }
  terminate(): void {
    // nothing to stop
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
const HEARD = { startSec: 0, durationSec: 1.5, decodeMs: 200, rtf: 0.13 };
const ENGLISH = { type: 'utterance', text: 'Where is the bank?', lang: 'en', ...HEARD };

function setup(dictionary?: Dictionary): {
  worker: FakeWorker;
  mt: FakeWorker<MtRequest>;
  deps: SpikeDeps;
} {
  const worker = new FakeWorker();
  const mt = new FakeWorker<MtRequest>();
  const deps: SpikeDeps = {
    createWorker: () => worker,
    createMtWorker: () => mt,
    mtBaseUrl: '/free-live-translator/mt/',
    startCapture: () => Promise.resolve({ inputSampleRate: 48000, stop: () => Promise.resolve() }),
    baseUrl: '/free-live-translator/sherpa/',
    ...(dictionary ? { dictionary: () => Promise.resolve(dictionary) } : {}),
  };
  return { worker, mt, deps };
}

async function loadModels(s: ReturnType<typeof setup>): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: /load models/i }));
  s.worker.emit(READY);
  s.mt.emit(MT_READY);
}

function lastTranslate(mt: FakeWorker<MtRequest>): Extract<MtRequest, { type: 'translate' }> {
  const request = mt.sent.findLast((m) => m.type === 'translate');
  if (request?.type !== 'translate') {
    throw new Error('nothing was sent to translate');
  }
  return request;
}

beforeEach(() => {
  localStorage.clear();
  useSettings.getState().replace(DEFAULT_SETTINGS);
});

afterEach(() => {
  useSettings.getState().replace(DEFAULT_SETTINGS);
});

describe('my spoken English, with nothing chosen', () => {
  it('goes into Mandarin on the Mandarin track, large, and says so under the typing box', async () => {
    const s = setup();
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    // The English to Chinese model starts loading as soon as translation is ready.
    expect(s.mt.sent).toContainEqual({ type: 'prepare', direction: 'en-zh' });
    s.worker.emit(ENGLISH);
    expect(lastTranslate(s.mt)).toMatchObject({
      text: 'Where is the bank?',
      direction: 'en-zh',
      target: 'mandarin',
    });
    s.mt.emit({ type: 'translation', id: lastTranslate(s.mt).id, text: '银行在哪里？', ms: 90 });
    expect(screen.getByText('银行在哪里？')).toHaveClass('shown');
    expect(screen.getByRole('button', { name: 'Your English → Mandarin' })).toBeInTheDocument();
  });

  it('goes into Cantonese on the Cantonese track', async () => {
    useSettings.getState().update({ track: 'cantonese' });
    const s = setup();
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    s.worker.emit(ENGLISH);
    expect(lastTranslate(s.mt)).toMatchObject({ direction: 'en-zh', target: 'cantonese' });
    expect(screen.getByRole('button', { name: 'Your English → Cantonese' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const choice = screen.getByRole('combobox', { name: /translate my english/i });
    expect(choice).toHaveValue('track');
    expect(within(choice).getByRole('option', { name: 'Same as Learn: Cantonese' })).toBeTruthy();
    expect(screen.getByText(/settings → learning/i)).toBeInTheDocument();
  });

  it('follows a change of track from the next line', async () => {
    const s = setup();
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    act(() => {
      useSettings.getState().update({ track: 'cantonese' });
    });
    s.worker.emit(ENGLISH);
    expect(lastTranslate(s.mt)).toMatchObject({ target: 'cantonese' });
  });
});

describe('the reminder of where my English goes', () => {
  it('says when English is not translated, and opens the settings', async () => {
    localStorage.setItem('my-english', 'off');
    render(<Spike deps={setup().deps} />);
    await userEvent.click(screen.getByRole('button', { name: 'Your English is not translated' }));
    expect(screen.getByRole('combobox', { name: /translate my english/i })).toHaveValue('off');
  });

  it('says when Chinese only stops English being heard', () => {
    localStorage.setItem('chinese-only', 'on');
    render(<Spike deps={setup().deps} />);
    expect(
      screen.getByRole('button', { name: 'English is not heard: Chinese only is on' }),
    ).toBeInTheDocument();
  });

  it('can go back to following the track after a choice', async () => {
    localStorage.setItem('my-english', 'cantonese');
    render(<Spike deps={setup().deps} />);
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /translate my english/i }),
      'track',
    );
    expect(localStorage.getItem('my-english')).toBeNull();
    expect(screen.getByRole('button', { name: 'Your English → Mandarin' })).toBeInTheDocument();
  });
});

describe('readings under Chinese lines', () => {
  it('reads words, not characters, so a polyphone gets its reading in context', () => {
    const words = readingWords('我们在银行工作。', fixtureDictionary(), 'pinyin');
    expect(words.map((w) => w.syllables.map((s) => s.text).join('') + w.after)).toEqual([
      'wǒmen',
      'zài',
      'yínháng',
      'gōngzuò.',
    ]);
    expect(words[2]?.syllables.map((s) => s.tone)).toEqual([2, 2]);
    const canto = readingWords('我们在银行', fixtureDictionary(), 'jyutping');
    expect(canto.map((w) => w.syllables.map((s) => s.text).join(' '))).toEqual([
      'ngo5 mun4',
      'zoi6',
      'ngan4 hong4',
    ]);
  });

  it('keeps a character the dictionary does not know, and Latin text, as they are', () => {
    const words = readingWords('你好 OK 龘！', fixtureDictionary(), 'pinyin');
    expect(words.map((w) => w.syllables.map((s) => s.text).join('') + w.after)).toEqual([
      'nǐhǎo',
      'OK',
      '龘!',
    ]);
  });

  it('shows pinyin under my English in Mandarin, and under heard Mandarin', async () => {
    const s = setup(fixtureDictionary());
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    s.worker.emit(ENGLISH);
    s.mt.emit({ type: 'translation', id: lastTranslate(s.mt).id, text: '银行在哪里', ms: 90 });
    const row = screen.getByText('银行在哪里').closest('li');
    if (!row) {
      throw new Error('no row');
    }
    await waitFor(() => {
      expect(row.querySelector('.readings.pinyin')).not.toBeNull();
    });
    expect(row.querySelector('.readings')?.textContent).toMatch(/^yínháng zài /);
    // Tone colours are on by default.
    expect(row.querySelector('.readings .t2')).not.toBeNull();
    const bank = within(row).getByRole('button', { name: /银行 · yín háng/ });
    await userEvent.hover(bank);
    expect(row.querySelector('.word-snippet')).toHaveTextContent('银行');
    await userEvent.unhover(bank);
    expect(row.querySelector('.word-snippet')).toBeNull();
    await userEvent.click(bank);
    expect(row.querySelector('.word-snippet')).toHaveTextContent('yín háng');
    await userEvent.keyboard('{Escape}');
    expect(row.querySelector('.word-snippet')).toBeNull();

    s.worker.emit({ type: 'utterance', text: '你好', lang: 'zh', ...HEARD });
    const heard = screen.getByText('你好').closest('li');
    expect(heard?.querySelector('.readings.pinyin')?.textContent).toBe('nǐhǎo');
  });

  it('shows Jyutping under heard Cantonese and under English put into Cantonese', async () => {
    localStorage.setItem('my-english', 'cantonese');
    const s = setup(fixtureDictionary());
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    s.worker.emit({ type: 'utterance', text: '你好', lang: 'yue', ...HEARD });
    await waitFor(() => {
      expect(document.querySelector('.readings.jyutping')?.textContent).toBe('nei5 hou2');
    });
    s.worker.emit(ENGLISH);
    s.mt.emit({ type: 'translation', id: lastTranslate(s.mt).id, text: '銀行', ms: 90 });
    const row = screen.getByText('銀行').closest('li');
    expect(row?.querySelector('.readings.jyutping')?.textContent).toBe('ngan4 hong4');
  });

  it('shows none when the learner turns readings off', async () => {
    useSettings.getState().update({ romanisation: 'never' });
    const s = setup(fixtureDictionary());
    render(<Spike deps={s.deps} />);
    await loadModels(s);
    s.worker.emit({ type: 'utterance', text: '你好', lang: 'zh', ...HEARD });
    await act(() => Promise.resolve());
    expect(document.querySelector('.readings')).toBeNull();
  });
});
