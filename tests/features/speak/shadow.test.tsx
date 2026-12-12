import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { drillProgressId } from '../../../src/data/drills';
import { speechChars } from '../../../src/engines/align/align';
import { XP } from '../../../src/engines/progress/streak';
import { COURSE } from '../../../src/features/learn/courseData';
import {
  lineSounds,
  markLine,
  shadowGroups,
  soundOf,
} from '../../../src/features/speak/shadowLines';
import ShadowPage from '../../../src/features/speak/ShadowPage';
import { SpeakDepsContext, type SpeakDeps } from '../../../src/features/speak/speakDeps';
import { waveformBars } from '../../../src/features/speak/waveform';
import { renderApp } from '../../app/renderApp';
import { join, MALE, silence, toneSyllable } from '../../engines/synthVoice';
import { fixtureDictionary } from '../../engines/fixtures';
import { learningFixtures } from '../words/learningSetup';
import { FakeRecogniser, fakeMic, READY, speakDeps } from './fakeSpeech';

const fixtures = learningFixtures();

describe('lines to shadow', () => {
  it('come from the stories and the units of each language', () => {
    const mandarin = shadowGroups(COURSE, 'zh-Hans', 'mandarin');
    const story = mandarin.find((group) => group.id === 'story:hsk1-hello');
    expect(story?.lines[0]?.zh).toBe('你好！我叫小明。');
    expect(mandarin.some((group) => group.id.startsWith('unit:'))).toBe(true);
    const cantonese = shadowGroups(COURSE, 'zh-HK', 'cantonese');
    expect(cantonese.flatMap((group) => group.lines).map((line) => line.zh)).toContain(
      '你係唔係學生？',
    );
    for (const group of [...mandarin, ...cantonese]) {
      const texts = group.lines.map((line) => line.zh);
      expect(new Set(texts).size).toBe(texts.length);
      for (const text of texts) {
        expect(speechChars(text).length).toBeGreaterThanOrEqual(2);
        expect(speechChars(text).length).toBeLessThanOrEqual(24);
      }
    }
  });

  it('reads each character as part of its word', () => {
    const dictionary = fixtureDictionary();
    expect(lineSounds('我在银行工作。', dictionary, 'pinyin')).toEqual([
      'wo3',
      'zai4',
      'yin2',
      'hang2',
      'gong1',
      'zuo4',
    ]);
    expect(lineSounds('我在銀行', dictionary, 'jyutping')).toEqual([
      'ngo5',
      'zoi6',
      'ngan4',
      'hong4',
    ]);
    // Unknown characters have no sound; digits make the line too uncertain.
    expect(lineSounds('我叫', dictionary, 'pinyin')).toEqual(['wo3', null]);
    expect(lineSounds('我12', dictionary, 'pinyin')).toEqual([null, null, null]);
  });

  it('knows the usual sound of a character in either script', () => {
    const sound = soundOf(fixtureDictionary(), 'pinyin');
    expect(sound('银')).toBe('yin2');
    expect(sound('銀')).toBe('yin2');
    expect(sound('叫')).toBeNull();
  });

  it('pairs each character shown with its result', () => {
    const chars = [
      { char: '你', status: 'right' as const, heard: '你', difference: null },
      { char: '们', status: 'missing' as const, heard: null, difference: null },
    ];
    expect(markLine('你们！', '你們！', chars)).toEqual([
      { shown: '你', result: chars[0] },
      { shown: '們', result: chars[1] },
      { shown: '！', result: null },
    ]);
  });

  it('draws the loudness of a recording', () => {
    const samples = new Float32Array(1000);
    samples[100] = 0.5;
    samples[900] = -0.25;
    const bars = waveformBars(samples, 10);
    expect(bars).toHaveLength(10);
    expect(bars[1]).toBe(1);
    expect(bars[9]).toBe(0.5);
    expect(bars[5]).toBe(0);
    expect(waveformBars(new Float32Array(10), 4)).toEqual([0, 0, 0, 0]);
    expect(waveformBars(new Float32Array(0), 4)).toEqual([]);
  });
});

function ShadowWith({ deps }: { deps: SpeakDeps }): JSX.Element {
  return (
    <MemoryRouter>
      <SpeakDepsContext value={deps}>
        <ShadowPage />
      </SpeakDepsContext>
    </MemoryRouter>
  );
}

/** The shadowing page on the first story, with a recogniser that is ready. */
async function readyPage(): Promise<{
  mic: ReturnType<typeof fakeMic>;
  recogniser: FakeRecogniser;
}> {
  const mic = fakeMic();
  const recogniser = new FakeRecogniser();
  render(<ShadowWith deps={speakDeps({ mic, recogniser })} />);
  await waitFor(() => {
    expect(recogniser.sent).toContainEqual({
      type: 'init',
      baseUrl: '/sherpa/',
      chineseOnly: true,
    });
  });
  recogniser.emit(READY);
  fireEvent.change(screen.getByRole('combobox', { name: 'Lines' }), {
    target: { value: 'story:hsk1-hello' },
  });
  expect(screen.getByText('Line 1 of 7')).toBeInTheDocument();
  return { mic, recogniser };
}

/** Records something voice-like until the pause ends the recording. */
async function sayLine(mic: ReturnType<typeof fakeMic>): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
  await screen.findByText('Listening… say it now.');
  mic.say(join(silence(0.2), toneSyllable([5, 5], MALE), silence(1.5)));
}

describe('the shadowing page', () => {
  it('loads the recogniser by itself when it was downloaded before', async () => {
    const recogniser = new FakeRecogniser();
    render(<ShadowWith deps={speakDeps({ recogniser })} />);
    await waitFor(() => {
      expect(recogniser.sent).toContainEqual({ type: 'previews', enabled: false });
    });
    recogniser.emit({ type: 'progress', stage: 'download', loaded: 50, total: 100 });
    expect(screen.getByText('Loading the speech recogniser… 45%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Say it' })).toBeDisabled();
    recogniser.emit(READY);
    expect(screen.getByRole('button', { name: 'Say it' })).toBeEnabled();
  });

  it('marks every character understood and saves the practice', async () => {
    const { mic, recogniser } = await readyPage();
    recogniser.heard = ['你好，', '我叫小明。'];
    await sayLine(mic);

    expect(await screen.findByText('100% of the line understood')).toBeInTheDocument();
    const audio = recogniser.sent.find((message) => message.type === 'audio');
    expect(audio?.type === 'audio' && audio.samples.length).toBeGreaterThan(16000);
    expect(recogniser.sent.slice(-3).map((message) => message.type)).toEqual([
      'reset',
      'audio',
      'flush',
    ]);
    expect(screen.getByRole('img', { name: 'Your recording' })).toBeInTheDocument();
    expect(document.querySelectorAll('p.shadow-line .shadow-char.right')).toHaveLength(6);
    expect(await screen.findByText(`+${String(XP.exercise)} XP`)).toBeInTheDocument();
    await waitFor(async () => {
      expect(await fixtures.database.progress.get(drillProgressId('shadowing'))).toMatchObject({
        score: 100,
      });
    });
  });

  it('says which characters were heard differently or not at all', async () => {
    const { mic, recogniser } = await readyPage();
    recogniser.heard = ['女好小明'];
    await sayLine(mic);

    expect(await screen.findByText('50% of the line understood')).toBeInTheDocument();
    expect(screen.getByText(/heard 女 \(vowel or ending\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/not heard/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/XP/)).toBeNull();
  });

  it('says so when nothing was understood', async () => {
    const { mic, recogniser } = await readyPage();
    recogniser.heard = [];
    await sayLine(mic);
    expect(await screen.findByText(/Nothing was understood/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('moves between lines', async () => {
    await readyPage();
    expect(screen.getByRole('button', { name: 'Previous line' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    expect(screen.getByText('Line 2 of 7')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Meaning'));
    expect(screen.getByText('I am a student.')).toBeInTheDocument();
  });

  it('offers the download when the recogniser is not on this device', async () => {
    const recogniser = new FakeRecogniser();
    render(<ShadowWith deps={speakDeps({ recogniser, hasModels: false })} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download it' }));
    expect(recogniser.sent).toContainEqual({
      type: 'init',
      baseUrl: '/sherpa/',
      chineseOnly: true,
    });
  });

  it('can try again when the recogniser fails to load', async () => {
    const recogniser = new FakeRecogniser();
    render(<ShadowWith deps={speakDeps({ recogniser })} />);
    await waitFor(() => {
      expect(recogniser.sent.length).toBeGreaterThan(0);
    });
    recogniser.emit({ type: 'error', message: 'Manifest request failed (404)' });
    expect(screen.getByText('The speech recogniser could not start.')).toBeInTheDocument();
    expect(recogniser.terminated).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText(/Loading the speech recogniser/)).toBeInTheDocument();
  });

  it('shadows Cantonese on the Cantonese track', () => {
    useSettings.getState().update({ track: 'cantonese' });
    const recogniser = new FakeRecogniser();
    render(<ShadowWith deps={speakDeps({ recogniser })} />);
    const select = screen.getByRole('combobox', { name: 'Lines' });
    expect(select.textContent).toContain('Cantonese survival');
    expect(select.textContent).not.toContain('HSK');
  });

  it('is on the /speak page and lets go of the recogniser on leaving', async () => {
    const { unmount } = renderApp('/speak');
    expect(await screen.findByRole('heading', { name: 'Shadowing' })).toBeInTheDocument();
    // No speech models in this browser, so it asks before downloading.
    expect(await screen.findByRole('button', { name: 'Download it' })).toBeInTheDocument();
    unmount();
  });

  it('stops the worker when the page closes', async () => {
    const recogniser = new FakeRecogniser();
    const { unmount } = render(<ShadowWith deps={speakDeps({ recogniser })} />);
    await waitFor(() => {
      expect(recogniser.sent.length).toBeGreaterThan(0);
    });
    unmount();
    expect(recogniser.terminated).toBe(true);
  });
});
