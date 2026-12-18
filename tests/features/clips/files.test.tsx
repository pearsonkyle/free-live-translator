import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { webcrypto } from 'node:crypto';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { WorkerRequest, WorkerResponse } from '../../../src/asr/types';
import { App } from '../../../src/app/App';
import { useSettings } from '../../../src/app/settings';
import type { MediaRow } from '../../../src/data/db';
import { fingerprint } from '../../../src/engines/media/fingerprint';
import { elementLinePlayer, type MediaLike } from '../../../src/features/clips/media/elementPlayer';
import { forgetFile } from '../../../src/features/clips/media/fileStore';
import {
  linesFromHeard,
  linesFromSubtitles,
  mediaLang,
  mediaName,
} from '../../../src/features/clips/media/importMedia';
import { MediaDepsContext, type MediaDeps } from '../../../src/features/clips/media/mediaDeps';
import { recogniseFile } from '../../../src/features/clips/media/recogniseFile';
import { translateLines } from '../../../src/features/clips/media/translateLines';
import { SpeakDepsContext } from '../../../src/features/speak/speakDeps';
import type { WorkerLike } from '../../../src/features/translator/workerLike';
import type { MtRequest, MtResponse } from '../../../src/mt/types';
import { learningFixtures } from '../words/learningSetup';
import { READY, speakDeps } from '../speak/fakeSpeech';

// The clips page draws every scene of the course; give it time under a loaded test run.
configure({ asyncUtilTimeout: 4000 });

const fixtures = learningFixtures();

beforeAll(() => {
  // jsdom's crypto has no SubtleCrypto; the browser's does.
  if (!(globalThis.crypto as Crypto | undefined)?.subtle) {
    vi.stubGlobal('crypto', webcrypto);
  }
});

afterEach(() => {
  vi.useRealTimers();
});

/** A pretend recogniser that hears the given utterances in whatever it is sent. */
class FakeAsr implements WorkerLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: WorkerRequest[] = [];
  terminated = false;
  constructor(
    private readonly heard: readonly { text: string; startSec: number; durationSec: number }[],
    private readonly autoReady = true,
  ) {}

  postMessage(message: WorkerRequest): void {
    this.sent.push(message);
    if (message.type === 'init' && this.autoReady) {
      setTimeout(() => {
        this.emit({ type: 'progress', stage: 'download', loaded: 1, total: 2 });
        this.emit(READY);
      }, 0);
    }
    if (message.type === 'flush') {
      setTimeout(() => {
        for (const one of this.heard) {
          this.emit({ type: 'utterance', lang: 'zh', decodeMs: 10, rtf: 0.1, ...one });
        }
        this.emit({ type: 'flushed' });
      }, 0);
    }
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(data: WorkerResponse): void {
    act(() => {
      this.onmessage?.(new MessageEvent('message', { data }));
    });
  }
}

/** A pretend translator: "EN(<text>)", failing on lines that say 坏. */
class FakeMt implements WorkerLike<MtRequest> {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: MtRequest[] = [];
  terminated = false;

  postMessage(message: MtRequest): void {
    this.sent.push(message);
    setTimeout(() => {
      if (message.type === 'init') {
        this.emit({ type: 'progress', direction: 'zh-en', loaded: 5, total: 10 });
        this.emit({ type: 'ready', loadMs: 1, modelBytes: 1, fromCache: true });
      } else if (message.type === 'translate') {
        this.emit(
          message.text.includes('坏')
            ? { type: 'error', id: message.id, message: 'no' }
            : { type: 'translation', id: message.id, text: `EN(${message.text})`, ms: 1 },
        );
      }
    }, 0);
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(data: MtResponse): void {
    act(() => {
      this.onmessage?.(new MessageEvent('message', { data }));
    });
  }
}

describe('playing lines of a recording', () => {
  it('seeks to each line, plays at its speed and pauses at its end', () => {
    const element: MediaLike & { playing: boolean } = {
      currentTime: 0,
      playbackRate: 1,
      ended: false,
      playing: false,
      play() {
        this.playing = true;
      },
      pause() {
        this.playing = false;
      },
    };
    const frames: (() => void)[] = [];
    const player = elementLinePlayer(() => element, {
      request: (callback) => frames.push(callback),
      cancel: (handle) => {
        frames[handle - 1] = () => undefined;
      },
    });
    const onEnd = vi.fn();
    player.play({ zh: '一', en: 'one', start: 2, end: 4 }, 0, 0.75, onEnd);
    expect(element).toMatchObject({ currentTime: 2, playbackRate: 0.75, playing: true });
    element.currentTime = 3;
    frames.at(-1)?.();
    expect(onEnd).not.toHaveBeenCalled();
    element.currentTime = 3.99;
    frames.at(-1)?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(element.playing).toBe(false);

    player.play({ zh: '二', en: 'two', start: 5, end: 9 }, 1, 1, onEnd);
    player.stop();
    element.currentTime = 10;
    frames.at(-1)?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(element.playing).toBe(false);
  });
});

describe('transcribing a file', () => {
  it('sends the audio in pieces and keeps each utterance with its time', async () => {
    const worker = new FakeAsr([
      { text: '你好', startSec: 0.5, durationSec: 1 },
      { text: '我叫小明', startSec: 2, durationSec: 1.5 },
    ]);
    const heard: string[] = [];
    const loading: number[] = [];
    const samples = new Float32Array(16_000 * 70);
    const result = await recogniseFile(worker, '/sherpa/', samples, {
      onLoading: (percent) => loading.push(percent),
      onHeard: (one) => heard.push(one.text),
    });
    expect(result).toEqual([
      { text: '你好', start: 0.5, end: 1.5 },
      { text: '我叫小明', start: 2, end: 3.5 },
    ]);
    expect(heard).toEqual(['你好', '我叫小明']);
    expect(loading).toEqual([45, 100]);
    expect(worker.sent[1]).toEqual({ type: 'init', baseUrl: '/sherpa/', chineseOnly: false });
    const audio = worker.sent.filter((message) => message.type === 'audio');
    expect(audio).toHaveLength(3);
    expect(audio.every((message) => message.samples.length <= 16_000 * 30)).toBe(true);
    expect(worker.sent.at(-1)).toEqual({ type: 'flush' });
    expect(worker.terminated).toBe(true);
  });

  it('gives up when the models do not load', async () => {
    const worker = new FakeAsr([], false);
    const promise = recogniseFile(worker, '/sherpa/', new Float32Array(10));
    worker.emit({ type: 'error', message: 'no models' });
    await expect(promise).rejects.toThrow('no models');
    expect(worker.terminated).toBe(true);
  });

  it('chooses a direction for each cue and skips lines that already have translations', async () => {
    const worker = new FakeMt();
    await translateLines(worker, '/mt/', ['Where is the station?', '', '你好', '佢哋好忙'], {
      target: 'cantonese',
    });
    expect(worker.sent.slice(1)).toMatchObject([
      { id: 0, text: 'Where is the station?', direction: 'en-zh', target: 'cantonese' },
      { id: 2, direction: 'zh-en' },
      { id: 3, direction: 'zh-en' },
    ]);
  });

  it('translates line by line, leaving out lines that fail', async () => {
    const worker = new FakeMt();
    const loading: number[] = [];
    const done: number[] = [];
    const out = await translateLines(worker, '/mt/', ['你好', '坏了', '再见'], {
      onLoading: (percent) => loading.push(percent),
      onDone: (count) => done.push(count),
    });
    expect(out).toEqual(['EN(你好)', '', 'EN(再见)']);
    expect(loading).toEqual([50]);
    expect(done).toEqual([1, 2, 3]);
    expect(worker.sent[0]).toEqual({ type: 'init', baseUrl: '/mt/' });
  });

  it('makes lines and names from what it finds', () => {
    expect(
      linesFromHeard([
        { text: ' 你好 ', start: 0, end: 1 },
        { text: 'okay', start: 1, end: 2 },
        { text: '', start: 2, end: 3 },
      ]),
    ).toEqual([
      { start: 0, end: 1, text: '你好', translation: '' },
      { start: 1, end: 2, text: 'okay', translation: '' },
    ]);
    expect(linesFromSubtitles('1\n00:00:01,000 --> 00:00:02,000\n早晨\nMorning\n')).toEqual([
      { start: 1, end: 2, text: '早晨', translation: 'Morning' },
    ]);
    expect(mediaName('C:\\videos\\vlog 3.mp4')).toBe('vlog 3');
    expect(mediaName('clip')).toBe('clip');
    expect(mediaLang('cantonese', ['你好'])).toBe('zh-HK');
    expect(mediaLang('mandarin', ['佢哋喺度'])).toBe('zh-Hans');
    expect(mediaLang('both', ['佢哋喺度', '我哋食咗飯', '你好'])).toBe('zh-HK');
    expect(mediaLang('both', ['你好', '谢谢'])).toBe('zh-Hans');
  });
});

function fakeMediaDeps(overrides: Partial<MediaDeps> = {}): MediaDeps & {
  saved: Map<string, Blob>;
  mt: FakeMt;
} {
  const saved = new Map<string, Blob>();
  const mt = new FakeMt();
  return {
    saved,
    mt,
    probeDuration: () => Promise.resolve(95),
    decodeAudio: () => Promise.resolve(new Float32Array(16_000 * 95)),
    createTranslator: () => mt,
    hasTranslationModels: () => Promise.resolve(true),
    translationBaseUrl: '/mt/',
    files: {
      save: (id, file) => {
        saved.set(id, file);
        return Promise.resolve(true);
      },
      load: (id) => Promise.resolve(saved.get(id) ?? null),
      remove: (id) => {
        saved.delete(id);
        return Promise.resolve();
      },
    },
    isSmallDevice: () => false,
    canCaptureTab: () => false,
    captureTab: () => Promise.reject(new Error('no tab')),
    ...overrides,
  };
}

function renderWith(path: string, media: MediaDeps, asr: FakeAsr, hasModels = true): void {
  render(
    <SpeakDepsContext value={speakDeps({ recogniser: asr as never, hasModels })}>
      <MediaDepsContext value={media}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </MediaDepsContext>
    </SpeakDepsContext>,
  );
}

function videoFile(name = 'my vlog.mp4', fill = 1): File {
  return new File([new Uint8Array(4096).fill(fill)], name, { type: 'video/mp4' });
}

async function choose(label: string | RegExp, file: File): Promise<HTMLElement> {
  const input = await screen.findByLabelText(label);
  fireEvent.change(input, { target: { files: [file] } });
  return input;
}

/**
 * Picks a file on the Clips page and returns the import panel. Queries look
 * only inside it: the page also draws every scene (thousands of SVG nodes),
 * and searching all of them on each change starves the import on a slow runner.
 */
async function chooseToImport(label: string | RegExp, file: File): Promise<HTMLElement> {
  const panel = (await choose(label, file)).closest<HTMLElement>('.file-import');
  if (!panel) {
    throw new Error('The file input is not in the import panel.');
  }
  return panel;
}

/** Waits for the Clips page to give way to the new clip's page. */
async function leftClips(panel: HTMLElement): Promise<void> {
  await waitFor(() => {
    expect(panel.isConnected).toBe(false);
  });
}

describe('opening your own file', () => {
  it('asks before downloading the recogniser, then transcribes, translates and plays', async () => {
    const media = fakeMediaDeps();
    const asr = new FakeAsr([
      { text: '你好！', startSec: 1, durationSec: 1 },
      { text: '我在银行工作。', startSec: 3, durationSec: 2 },
    ]);
    renderWith('/clips', media, asr, false);
    const file = videoFile();
    const panel = await chooseToImport('Open a video or recording', file);
    fireEvent.click(within(panel).getByRole('switch', { name: /Keep the file/ }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Make study clips' }));

    fireEvent.click(await within(panel).findByRole('button', { name: 'Download it' }));
    await leftClips(panel);
    expect(await screen.findByText('Line 1 of 2', { selector: '.mono-label' })).toBeTruthy();
    expect(screen.getByText('EN(你好！)')).toBeTruthy();

    const id = await fingerprint(file);
    const row = await fixtures.database.media.get(id);
    expect(row).toMatchObject({
      name: 'my vlog',
      durationSec: 95,
      lang: 'zh-Hans',
      stored: true,
      lines: [
        { start: 1, end: 2, text: '你好！', translation: 'EN(你好！)' },
        { start: 3, end: 5, text: '我在银行工作。', translation: 'EN(我在银行工作。)' },
      ],
    });
    expect(media.saved.get(id)).toBe(file);
    expect(asr.terminated).toBe(true);
    expect(media.mt.terminated).toBe(true);
    expect(screen.getByLabelText('my vlog').tagName).toBe('VIDEO');
    forgetFile(id);
  });

  it('reads timed subtitles instead of listening', async () => {
    const media = fakeMediaDeps();
    const asr = new FakeAsr([]);
    renderWith('/clips', media, asr);
    await choose('Open a video or recording', videoFile('drama.mkv', 2));
    const panel = await chooseToImport(
      /Subtitles/,
      new File(['1\n00:00:01,000 --> 00:00:02,000\n早晨\nMorning\n'], 'drama.srt'),
    );
    fireEvent.click(within(panel).getByRole('button', { name: 'Make study clips' }));
    await leftClips(panel);
    expect(await screen.findByText('Morning')).toBeTruthy();
    expect(asr.sent).toEqual([]);
    expect(media.mt.sent).toEqual([]);
  });

  it('says when a file is too long for this device', async () => {
    const media = fakeMediaDeps({
      probeDuration: () => Promise.resolve(25 * 60),
      isSmallDevice: () => true,
    });
    renderWith('/clips', media, new FakeAsr([]));
    const panel = await chooseToImport('Open a video or recording', videoFile('long.mp4', 3));
    fireEvent.click(within(panel).getByRole('button', { name: 'Make study clips' }));
    expect(
      await within(panel).findByText(/too long to transcribe here \(more than 5 minutes\)/),
    ).toBeTruthy();
  });

  it('says when nothing was heard', async () => {
    const media = fakeMediaDeps();
    renderWith('/clips', media, new FakeAsr([{ text: '...', startSec: 0, durationSec: 1 }]));
    const panel = await chooseToImport('Open a video or recording', videoFile('english.mp4', 4));
    fireEvent.click(within(panel).getByRole('button', { name: 'Make study clips' }));
    expect(await within(panel).findByText('No speech was found in this file.')).toBeTruthy();
  });
});

describe('a transcript kept on this device', () => {
  const row = (id: string, stored: boolean): MediaRow => ({
    id,
    name: 'Old vlog',
    durationSec: 400,
    lang: 'zh-HK',
    lines: Array.from({ length: 80 }, (_value, i) => ({
      start: i * 5,
      end: i * 5 + 4,
      text: `第${String(i + 1)}句`,
      translation: '',
    })),
    stored,
    createdAt: 1,
    updatedAt: 1,
  });

  it('is listed with its length and parts, and can be removed', async () => {
    await fixtures.database.media.put(row('abc', true));
    renderWith('/clips', fakeMediaDeps(), new FakeAsr([]));
    expect(await screen.findByRole('link', { name: /Old vlog.*7 min · 3 parts/ })).toBeTruthy();
    expect(screen.getByText('Kept here')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Old vlog' }));
    await waitFor(async () => {
      expect(await fixtures.database.media.get('abc')).toBeUndefined();
    });
  });

  it('plays in parts, and asks for the file again when it was not kept', async () => {
    await fixtures.database.media.put(row('def', false));
    useSettings.getState().update({ track: 'cantonese' });
    renderWith('/clips/file/def?part=2', fakeMediaDeps(), new FakeAsr([]));
    expect(await screen.findByText('Line 1 of 24', { selector: '.mono-label' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '2' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText('Open the file again to play it')).toBeTruthy();
    expect(screen.getByText('Translation not loaded')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', true);

    await choose('Open the file again to play it', videoFile('other.mp4', 9));
    expect(
      await screen.findByText('This is a different file from the one transcribed.'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(await screen.findByText(/Line 1 of \d+/, { selector: '.mono-label' })).toBeTruthy();
  });

  it('plays from the file kept on this device', async () => {
    await fixtures.database.media.put(row('ghi', true));
    const media = fakeMediaDeps();
    media.saved.set('ghi', videoFile());
    renderWith('/clips/file/ghi', media, new FakeAsr([]));
    expect(await screen.findByLabelText('Old vlog')).toBeTruthy();
  });

  it('is not found when there is none', async () => {
    renderWith('/clips/file/nothing', fakeMediaDeps(), new FakeAsr([]));
    expect(await screen.findByRole('heading', { name: 'There is no clip here.' })).toBeTruthy();
  });
});
