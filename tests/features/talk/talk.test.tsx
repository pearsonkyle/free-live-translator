import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { XP } from '../../../src/engines/progress/streak';
import { SpeakDepsContext, type SpeakDeps } from '../../../src/features/speak/speakDeps';
import TalkListPage from '../../../src/features/talk/TalkListPage';
import TalkPage from '../../../src/features/talk/TalkPage';
import { VoiceContext, type VoiceApi } from '../../../src/features/words/voiceContext';
import { join, MALE, silence, toneSyllable } from '../../engines/synthVoice';
import { learningFixtures } from '../words/learningSetup';
import { FakeRecogniser, fakeMic, READY, speakDeps } from '../speak/fakeSpeech';

const fixtures = learningFixtures();

interface FakeVoice extends VoiceApi {
  said: string[];
}

/** A voice that "speaks" at once: it reports the start and never the end. */
function fakeVoice(canSpeak = true): FakeVoice {
  const said: string[] = [];
  return {
    said,
    canSpeak: () => canSpeak,
    hasRecording: () => false,
    speak: vi.fn<VoiceApi['speak']>((text, _language, _rate, _onEnd, onStart) => {
      said.push(text);
      onStart?.({ kind: 'system', rate: 1, startedAt: performance.now() });
    }),
    stop: vi.fn(),
    speaking: false,
  };
}

function TalkAt({
  path,
  deps,
  voice,
}: {
  path: string;
  deps: SpeakDeps;
  voice: VoiceApi;
}): JSX.Element {
  return (
    <MemoryRouter initialEntries={[path]}>
      <SpeakDepsContext value={deps}>
        <VoiceContext value={voice}>
          <Routes>
            <Route path="/talk" element={<TalkListPage />} />
            <Route path="/talk/:id" element={<TalkPage />} />
            <Route path="/me/achievements" element={<p>Achievements page</p>} />
          </Routes>
        </VoiceContext>
      </SpeakDepsContext>
    </MemoryRouter>
  );
}

/** The café conversation with a recogniser that is ready, started. */
async function cafe(): Promise<{
  mic: ReturnType<typeof fakeMic>;
  recogniser: FakeRecogniser;
  voice: FakeVoice;
}> {
  const mic = fakeMic();
  const recogniser = new FakeRecogniser();
  const voice = fakeVoice();
  render(<TalkAt path="/talk/cafe" deps={speakDeps({ mic, recogniser })} voice={voice} />);
  expect(await screen.findByRole('heading', { name: /咖啡馆/ })).toBeInTheDocument();
  await waitFor(() => {
    expect(recogniser.sent.some((message) => message.type === 'init')).toBe(true);
  });
  recogniser.emit(READY);
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  return { mic, recogniser, voice };
}

/** The characters of a line, without the romanisation above them. */
function chars(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('rt, rp').forEach((reading) => {
    reading.remove();
  });
  return copy.textContent;
}

/** What the other person has said so far, as shown in the chat. */
function buddyLines(): string[] {
  return [...document.querySelectorAll('.talk-turn.from-buddy .talk-zh')].map(chars);
}

function type(text: string): void {
  if (!screen.queryByRole('textbox', { name: 'Your answer' })) {
    fireEvent.click(screen.getByRole('button', { name: 'Type instead' }));
  }
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

describe('the Talk list', () => {
  it('shows the conversations of the track, the disclosure and what is done', async () => {
    await fixtures.database.progress.put({
      id: 'talk:cafe',
      kind: 'scenario',
      status: 'done',
      score: 90,
      best: 90,
      attempts: 1,
      completedAt: 1,
      updatedAt: 1,
    });
    render(<TalkAt path="/talk" deps={speakDeps()} voice={fakeVoice(false)} />);
    expect(screen.getByRole('heading', { name: 'Talk' })).toBeInTheDocument();
    expect(screen.getByText(/other voice is computer-generated/)).toBeInTheDocument();
    const card = screen.getByRole('link', { name: /咖啡馆/ });
    expect(card).toHaveAttribute('href', '/talk/cafe');
    expect(await within(card).findByText('Done')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /飲茶/ })).toBeNull();
    expect(screen.getByText(/no Chinese voice on this device/)).toBeInTheDocument();
  });

  it('groups conversations by level, with the level still to do open', async () => {
    render(<TalkAt path="/talk" deps={speakDeps()} voice={fakeVoice()} />);
    expect(screen.getByRole('link', { name: /自我介绍/ })).toBeInTheDocument();
    expect(screen.getByText('8 conversations · 0 done')).toBeInTheDocument();
    // HSK 2 is one line until opened.
    expect(screen.queryByRole('link', { name: /今天真冷/ })).toBeNull();
    fireEvent.click(screen.getByText('HSK 2', { selector: '.level-name' }));
    expect(await screen.findByRole('link', { name: /今天真冷/ })).toHaveAttribute(
      'href',
      '/talk/weather-chat',
    );
  });

  it('lists Cantonese conversations on the Cantonese track', () => {
    useSettings.getState().update({ track: 'cantonese' });
    render(<TalkAt path="/talk" deps={speakDeps()} voice={fakeVoice()} />);
    expect(screen.getByRole('link', { name: /飲茶/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /咖啡馆/ })).toBeNull();
  });
});

describe('a conversation', () => {
  it('starts with the barista speaking, drawn as a waveform in tone colours', async () => {
    const { voice } = await cafe();
    expect(buddyLines()).toEqual(['你好！你想喝什么？']);
    expect(voice.said).toEqual(['你好！你想喝什么？']);
    expect(document.querySelector('.talk-turn.from-buddy .mono-label')?.textContent).toBe(
      'Barista',
    );
    expect(screen.getByRole('img', { name: /waveform coloured by tone/ })).toBeInTheDocument();
    const readings = [...document.querySelectorAll('.wave-readings span')];
    expect(readings.map((reading) => reading.textContent)).toEqual([
      'nǐ',
      'hǎo',
      'nǐ',
      'xiǎng',
      'hē',
      'shén',
      'me',
    ]);
    expect(readings[0]).toHaveClass('t3');
    expect(readings[4]).toHaveClass('t1');
    expect(screen.getByText(/I'd like to drink…/)).toBeInTheDocument();
  });

  it('branches on a typed answer and fills in what was ordered', async () => {
    const { voice } = await cafe();
    type('我想喝茶');
    await waitFor(() => {
      expect(buddyLines()).toEqual(['你好！你想喝什么？', '好的，茶。你要几杯？']);
    });
    expect(voice.said.at(-1)).toBe('好的，茶。你要几杯？');
    expect(screen.getByText('我想喝茶')).toBeInTheDocument();
  });

  it('asks "did you mean" when unsure, and goes on with the suggestion', async () => {
    await cafe();
    type('我想喝牛奶');
    const card = await screen.findByRole('region', { name: 'Did you mean…?' });
    expect(within(card).getByText("I'd like a coffee.")).toBeInTheDocument();
    expect(buddyLines()).toHaveLength(1);
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, say that' }));
    await waitFor(() => {
      expect(buddyLines().at(-1)).toBe('好的，咖啡。你要几杯？');
    });
    expect(screen.queryByRole('region', { name: 'Did you mean…?' })).toBeNull();
    expect(screen.getAllByText('with help').length).toBeGreaterThan(0);
  });

  it('understands a spoken answer and shows what was heard', async () => {
    const { mic, recogniser } = await cafe();
    type('咖啡');
    await waitFor(() => {
      expect(buddyLines()).toHaveLength(2);
    });
    recogniser.heard = ['两杯。'];
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    await screen.findByText('Listening…');
    mic.say(join(silence(0.2), toneSyllable([5, 5], MALE), silence(1.5)));
    await waitFor(() => {
      expect(buddyLines()).toHaveLength(3);
    });
    expect(screen.getByText('Heard: 两杯。')).toBeInTheDocument();
    expect(recogniser.sent.slice(-3).map((message) => message.type)).toEqual([
      'reset',
      'audio',
      'flush',
    ]);
  });

  it('says so when nothing was heard', async () => {
    const { mic, recogniser } = await cafe();
    recogniser.heard = [];
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    await screen.findByText('Listening…');
    mic.say(join(silence(0.2), toneSyllable([5, 5], MALE), silence(1.5)));
    expect(await screen.findByText(/I didn’t catch that/)).toBeInTheDocument();
    expect(buddyLines()).toHaveLength(1);
  });

  it('helps, then finishes: progress, XP and the phrases that needed help', async () => {
    const { voice } = await cafe();
    type('我想喝牛奶');
    fireEvent.click(await screen.findByRole('button', { name: 'Yes, say that' }));
    await waitFor(() => {
      expect(buddyLines()).toHaveLength(2);
    });
    type('两杯');
    await waitFor(() => {
      expect(buddyLines()).toHaveLength(3);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Help me say it' }));
    expect(screen.getByText('Listen, then say it yourself.')).toBeInTheDocument();
    expect(voice.said.at(-1)).toBe('我想吃米饭。');
    expect(screen.getByText('No, thanks.')).toBeInTheDocument();
    type('不要，谢谢');
    await waitFor(() => {
      expect(buddyLines().at(-1)).toBe('好的。一共二十块。');
    });

    type('好的，给你');
    expect(await screen.findByRole('heading', { name: 'Conversation done!' })).toBeInTheDocument();
    expect(buddyLines().at(-1)).toBe('谢谢！再见！');
    expect(await screen.findByText(`+${String(XP.talk)} XP`)).toBeInTheDocument();
    expect(
      screen.getByText('The 2 phrases you needed help with are in My words, for review.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next conversation' })).toHaveAttribute(
      'href',
      '/talk/work',
    );

    const row = await fixtures.database.progress.get('talk:cafe');
    expect(row).toMatchObject({ kind: 'scenario', status: 'done' });
    expect(row?.best).toBeGreaterThan(0);
    const words = await fixtures.database.words.toArray();
    expect(words.map((word) => word.id).sort()).toEqual(['不要，谢谢。', '我想喝咖啡。'].sort());
    for (const word of words) {
      expect(word.source).toBe('talk:cafe');
    }
    expect(words.find((word) => word.id === '我想喝咖啡。')?.translation).toBe(
      "I'd like a coffee.",
    );
    const stats = await fixtures.database.stats.toArray();
    expect(stats.reduce((sum, day) => sum + day.xp, 0)).toBe(XP.talk);
  });

  it('shows no waveform when it is turned off', async () => {
    useSettings.getState().update({ voiceVisual: 'off' });
    await cafe();
    expect(screen.queryByRole('img', { name: /waveform/ })).toBeNull();
  });

  it('says when there is no such conversation', async () => {
    render(<TalkAt path="/talk/nope" deps={speakDeps()} voice={fakeVoice()} />);
    expect(
      await screen.findByRole('heading', { name: 'There is no conversation with that name.' }),
    ).toBeInTheDocument();
  });
});
