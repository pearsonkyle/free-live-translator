import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadPack } from '../../../src/content/packs';
import { SoundBySound } from '../../../src/features/words/SoundBySound';
import { VoiceContext, type VoiceApi } from '../../../src/features/words/voiceContext';
import { renderApp } from '../../app/renderApp';
import { learningFixtures } from './learningSetup';

const fixtures = learningFixtures({ sounds: true });

beforeEach(async () => {
  const { manifest, store } = fixtures.content;
  await downloadPack(manifest, 'sounds', store.environment);
  store.packsChanged();
});

async function openWord(query: string, name: RegExp): Promise<HTMLElement> {
  const user = userEvent.setup();
  renderApp(`/dictionary?q=${query}`);
  await user.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog', { name: 'Word' });
}

describe('recorded word sounds', () => {
  it("plays a character's other reading on its own", async () => {
    renderApp(`/char/${encodeURIComponent('行')}`);
    const readings = await screen.findByRole('list', { name: 'Readings' });
    const row = within(readings).getAllByRole('listitem')[1];
    if (!row) {
      throw new Error('two readings expected');
    }
    expect(
      await within(row).findByRole('button', { name: /^Mandarin · Play háng$/ }),
    ).toBeEnabled();
    // Cantonese has no recordings, so its reading is still said in a word.
    expect(
      within(row).getByRole('button', { name: /^Cantonese · Play hong4, said in 银行$/ }),
    ).toBeInTheDocument();
  });

  it('breaks a word into its sounds as said, and says why a tone changes', async () => {
    const sheet = await openWord('nihao', /^你好/);
    const sounds = await within(sheet).findByRole('region', { name: 'Sound by sound' });
    expect(within(sounds).getByRole('button', { name: 'Play ní' })).toBeInTheDocument();
    expect(within(sounds).getByRole('button', { name: 'Play hǎo' })).toBeInTheDocument();
    expect(within(sounds).getByRole('button', { name: 'Play slowly' })).toBeInTheDocument();
    expect(
      within(sounds).getByText(
        '你 nǐ is said ní here: a third tone before another third tone rises.',
      ),
    ).toBeInTheDocument();
  });

  it('shows no breakdown unless every sound has a recording', async () => {
    const sheet = await openWord('yinhang', /^银行/);
    expect(within(sheet).getByText('bank')).toBeInTheDocument();
    expect(within(sheet).queryByRole('region', { name: 'Sound by sound' })).toBeNull();
  });
});

describe('sound by sound playback', () => {
  it('plays each syllable slowly as said, then the whole word', () => {
    vi.useFakeTimers();
    try {
      const said: [string, number | undefined, string | undefined][] = [];
      const voice: VoiceApi = {
        canSpeak: () => true,
        hasRecording: () => true,
        speak: (text, _language, rate, onEnd, _onStart, reading) => {
          said.push([text, rate, reading]);
          onEnd?.();
        },
        stop: vi.fn(),
        speaking: false,
      };
      render(
        <VoiceContext value={voice}>
          <SoundBySound word="你好" pinyin="ni3 hao3" lang="zh-Hans" toneColours />
        </VoiceContext>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Play slowly' }));
      expect(screen.getByRole('button', { name: 'Play ní' })).toHaveAttribute(
        'aria-current',
        'true',
      );
      act(() => {
        vi.advanceTimersByTime(300);
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(said).toEqual([
        ['你', 0.75, 'ni2'],
        ['好', 0.75, 'hao3'],
        ['你好', 1, 'ni3 hao3'],
      ]);
      expect(screen.getByRole('button', { name: 'Play slowly' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      fireEvent.click(screen.getByRole('button', { name: 'Play hǎo' }));
      expect(said.at(-1)).toEqual(['好', 0.75, 'hao3']);
    } finally {
      vi.useRealTimers();
    }
  });
});
