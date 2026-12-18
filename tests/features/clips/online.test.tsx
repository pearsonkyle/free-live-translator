import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../../src/app/App';
import { useSettings } from '../../../src/app/settings';
import { MediaDepsContext, type MediaDeps } from '../../../src/features/clips/media/mediaDeps';
import {
  embedUrl,
  parseVideoLink,
  readStart,
  watchUrl,
  YOUTUBE_EMBED_ORIGIN,
} from '../../../src/features/clips/online/videoLink';
import { YouTubeControl } from '../../../src/features/clips/online/youtube';
import { SpeakDepsContext } from '../../../src/features/speak/speakDeps';
import { learningFixtures } from '../words/learningSetup';
import { FakeRecogniser, fakeMic, READY, speakDeps } from '../speak/fakeSpeech';

learningFixtures();

describe('video links', () => {
  it('read YouTube links in their usual forms', () => {
    const id = 'dQw4w9WgXcQ';
    for (const text of [
      `https://www.youtube.com/watch?v=${id}`,
      `youtube.com/watch?v=${id}&list=x`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube-nocookie.com/embed/${id}`,
    ]) {
      expect(parseVideoLink(text)).toEqual({ provider: 'youtube', video: id, start: 0 });
    }
    expect(parseVideoLink(`https://youtu.be/${id}?t=1m30s`)).toMatchObject({ start: 90 });
    expect(parseVideoLink(`https://www.youtube.com/watch?v=${id}&t=75`)).toMatchObject({
      start: 75,
    });
  });

  it('read Bilibili links and turn everything else away', () => {
    expect(parseVideoLink('https://www.bilibili.com/video/BV1xx411c7mD?p=3')).toEqual({
      provider: 'bilibili',
      video: 'BV1xx411c7mD',
      part: 3,
    });
    expect(parseVideoLink('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(parseVideoLink('https://evil.example/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseVideoLink('https://www.bilibili.com/read/cv123')).toBeNull();
    expect(parseVideoLink('not a link at all')).toBeNull();
    expect(readStart('1h2m3s')).toBe(3723);
    expect(readStart('soon')).toBe(0);
  });

  it('embed YouTube without cookies and Bilibili without autoplay', () => {
    const youtube = parseVideoLink('https://youtu.be/dQw4w9WgXcQ?t=42');
    const bilibili = parseVideoLink('https://www.bilibili.com/video/BV1xx411c7mD');
    if (!youtube || !bilibili) {
      throw new Error('links not read');
    }
    const embedded = new URL(embedUrl(youtube, 'https://learn.example'));
    expect(embedded.origin).toBe(YOUTUBE_EMBED_ORIGIN);
    expect(embedded.pathname).toBe('/embed/dQw4w9WgXcQ');
    expect(Object.fromEntries(embedded.searchParams)).toEqual({
      enablejsapi: '1',
      playsinline: '1',
      rel: '0',
      origin: 'https://learn.example',
      start: '42',
    });
    expect(embedUrl(bilibili, 'https://learn.example')).toBe(
      'https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&page=1&autoplay=0',
    );
    expect(watchUrl(youtube)).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });
});

describe('controlling an embedded YouTube player', () => {
  function setup(): { control: YouTubeControl; sent: unknown[]; clock: { now: number } } {
    const sent: unknown[] = [];
    const clock = { now: 1000 };
    const target = {
      postMessage: (message: string, origin: string) => {
        expect(origin).toBe(YOUTUBE_EMBED_ORIGIN);
        sent.push(JSON.parse(message));
      },
    };
    return {
      control: new YouTubeControl(
        () => target,
        () => clock.now,
      ),
      sent,
      clock,
    };
  }

  it('only believes messages from the player', () => {
    const { control } = setup();
    const info = JSON.stringify({ event: 'infoDelivery', info: { currentTime: 30 } });
    expect(control.receive('https://evil.example', info)).toBe(false);
    expect(control.receive(YOUTUBE_EMBED_ORIGIN, '{not json')).toBe(false);
    expect(control.receive(YOUTUBE_EMBED_ORIGIN, { event: 'infoDelivery' })).toBe(false);
    expect(control.connected).toBe(false);
    expect(control.receive(YOUTUBE_EMBED_ORIGIN, info)).toBe(true);
    expect(control.connected).toBe(true);
    expect(control.currentTime).toBe(30);
  });

  it('sends commands and follows the time between reports', () => {
    const { control, sent, clock } = setup();
    control.listen();
    expect(sent[0]).toEqual({ event: 'listening', id: 1, channel: 'widget' });
    control.currentTime = 12;
    control.playbackRate = 0.75;
    control.play();
    expect(sent.slice(1)).toEqual([
      { event: 'command', func: 'seekTo', args: [12, true], id: 1, channel: 'widget' },
      { event: 'command', func: 'setPlaybackRate', args: [0.75], id: 1, channel: 'widget' },
      { event: 'command', func: 'playVideo', args: [], id: 1, channel: 'widget' },
    ]);
    clock.now += 2000;
    expect(control.currentTime).toBeCloseTo(13.5);
    control.receive(
      YOUTUBE_EMBED_ORIGIN,
      JSON.stringify({ event: 'infoDelivery', info: { currentTime: 14, playerState: 1 } }),
    );
    clock.now += 1000;
    expect(control.currentTime).toBeCloseTo(14.75);
    control.pause();
    clock.now += 5000;
    expect(control.currentTime).toBeCloseTo(14.75);
    control.receive(
      YOUTUBE_EMBED_ORIGIN,
      JSON.stringify({ event: 'infoDelivery', info: { playerState: 0 } }),
    );
    expect(control.ended).toBe(true);
  });
});

function mediaDeps(canCaptureTab = false): MediaDeps {
  return {
    probeDuration: () => Promise.resolve(null),
    decodeAudio: () => Promise.reject(new Error('not used')),
    createTranslator: () => {
      throw new Error('not used');
    },
    hasTranslationModels: () => Promise.resolve(false),
    translationBaseUrl: '/mt/',
    files: {
      save: () => Promise.resolve(false),
      load: () => Promise.resolve(null),
      remove: () => Promise.resolve(),
    },
    isSmallDevice: () => false,
    canCaptureTab: () => canCaptureTab,
    captureTab: () => Promise.reject(new Error('not used')),
  };
}

function renderOnline(recogniser = new FakeRecogniser(), mic = fakeMic(), hasModels = true): void {
  render(
    <SpeakDepsContext value={speakDeps({ recogniser, mic, hasModels })}>
      <MediaDepsContext value={mediaDeps(true)}>
        <MemoryRouter initialEntries={['/clips/online']}>
          <App />
        </MemoryRouter>
      </MediaDepsContext>
    </SpeakDepsContext>,
  );
}

async function showLink(text: string): Promise<void> {
  fireEvent.change(await screen.findByLabelText('Video link'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
}

describe('the online video page', () => {
  it('stays off until allowed, and contacts no site before consent', async () => {
    renderOnline();
    expect(await screen.findByText(/Online video is off/)).toBeTruthy();
    expect(screen.queryByLabelText('Video link')).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Allow online video' }));
    expect(useSettings.getState().allowOnlineVideo).toBe(true);

    await showLink('https://example.com/video');
    expect(screen.getByText('This is not a YouTube or Bilibili link.')).toBeTruthy();

    await showLink('https://youtu.be/dQw4w9WgXcQ');
    expect(screen.getByText('Online · contacts YouTube')).toBeTruthy();
    expect(screen.getByText(/loads from www\.youtube-nocookie\.com/)).toBeTruthy();
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('link', { name: 'Open on YouTube' }).getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load the video' }));
    const frame = screen.getByTitle('YouTube');
    expect(frame.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\//);
    expect(frame.hasAttribute('credentialless')).toBe(true);
    expect(screen.getByText('No lines yet. Open subtitles or listen along.')).toBeTruthy();
  });

  it('plays the lines of subtitles through the embedded player', async () => {
    useSettings.getState().update({ allowOnlineVideo: true });
    renderOnline();
    await showLink('https://youtu.be/dQw4w9WgXcQ');
    fireEvent.click(screen.getByRole('button', { name: 'Load the video' }));
    const frame = screen.getByTitle<HTMLIFrameElement>('YouTube');
    const window = frame.contentWindow;
    if (!window) {
      throw new Error('no frame window');
    }
    const posted = vi.spyOn(window, 'postMessage').mockImplementation(() => undefined);

    fireEvent.change(screen.getByLabelText('Open a .srt or .vtt file for this video.'), {
      target: {
        files: [
          new File(
            [
              '1\n00:00:05,000 --> 00:00:07,000\n你好\nHello\n\n2\n00:00:08,000 --> 00:00:09,000\n再见\n',
            ],
            'video.srt',
          ),
        ],
      },
    });
    expect(await screen.findByText('Line 1 of 2', { selector: '.mono-label' })).toBeTruthy();
    expect(screen.getByText('Hello')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', true);

    act(() => {
      globalThis.dispatchEvent(
        new MessageEvent('message', {
          origin: YOUTUBE_EMBED_ORIGIN,
          source: window,
          data: JSON.stringify({ event: 'initialDelivery', info: { currentTime: 0 } }),
        }),
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', false);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const commands = posted.mock.calls.map(([message]) => JSON.parse(String(message)) as object);
    expect(commands).toContainEqual(expect.objectContaining({ func: 'seekTo', args: [5, true] }));
    expect(commands).toContainEqual(expect.objectContaining({ func: 'playVideo' }));
  });

  it('makes lines by listening along', async () => {
    useSettings.getState().update({ allowOnlineVideo: true });
    const recogniser = new FakeRecogniser();
    const mic = fakeMic();
    renderOnline(recogniser, mic, false);
    await showLink('https://www.bilibili.com/video/BV1xx411c7mD');
    expect(screen.getByText('Online · contacts Bilibili')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load the video' }));
    expect(screen.getByText(/Bilibili cannot be controlled from here/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use this tab’s sound' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Use the microphone' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download it' }));
    expect(recogniser.sent).toContainEqual({
      type: 'init',
      baseUrl: '/sherpa/',
      chineseOnly: false,
    });
    recogniser.emit(READY);
    expect(await screen.findByText(/^Listening\./)).toBeTruthy();
    mic.say(new Float32Array(3200));
    expect(recogniser.sent.filter((message) => message.type === 'audio')).toHaveLength(2);

    recogniser.emit({
      type: 'utterance',
      text: '大家好',
      lang: 'zh',
      startSec: 1,
      durationSec: 1,
      decodeMs: 1,
      rtf: 0.1,
    });
    expect(await screen.findByText('Line 1 of 1', { selector: '.mono-label' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stop listening' }));
    expect(mic.stop).toHaveBeenCalled();
    expect(recogniser.sent.at(-1)).toEqual({ type: 'flush' });
  });
});
