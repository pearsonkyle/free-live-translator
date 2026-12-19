import { readFileSync } from 'node:fs';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TONE_SETS } from '../../../src/features/speak/toneDrills';
import { PracticeVoices } from '../../../src/features/words/PracticeVoices';
import { practiceRecording, practiceSpeakers } from '../../../src/features/words/practiceAudio';
import { VoiceContext } from '../../../src/features/words/voiceContext';

it('ships four distinct files for each Mandarin drill reading', () => {
  const seen = new Set<string>();
  for (const set of TONE_SETS) {
    if (set.system !== 'mandarin') continue;
    for (const item of set.items) {
      const files = practiceSpeakers.map((sid) => {
        const url = practiceRecording(item.text, item.readings.join(' '), sid);
        expect(url, item.text).toBeDefined();
        if (!url) throw new Error(item.text);
        const bytes = readFileSync('public/' + url.slice(import.meta.env.BASE_URL.length));
        expect(bytes.length).toBeGreaterThan(2000);
        return bytes.toString('base64');
      });
      expect(new Set(files).size).toBe(4);
      seen.add(item.text);
    }
  }
  expect(seen.size).toBe(49);
  expect(practiceRecording('绿', 'lu:4')).toEqual(practiceRecording('绿', 'lǜ'));
  expect(practiceRecording('把', 'ba4')).toBeUndefined();
});

it('works without a voice pack, respects microphone use and never substitutes another reading or language', () => {
  const speak = vi.fn(),
    stop = vi.fn();
  const view = (
    text: string,
    reading: string,
    castReady = false,
    disabled = false,
    canto = false,
  ) => (
    <VoiceContext
      value={{
        canSpeak: () => true,
        hasRecording: () => false,
        speaking: false,
        speak,
        stop,
        castReady,
      }}
    >
      <PracticeVoices
        text={text}
        reading={reading}
        language={canto ? 'cantonese' : 'mandarin'}
        beforePlay={stop}
        disabled={disabled}
      />
    </VoiceContext>
  );
  const { rerender } = render(view('你好', 'ni3 hao3'));
  const buttons = screen.getAllByRole('button');
  expect(buttons.map((b) => b.textContent)).toEqual(['Female 1', 'Female 2', 'Male 1', 'Male 2']);
  buttons.forEach((b, i) => {
    fireEvent.click(b);
    expect(speak).toHaveBeenLastCalledWith(
      '你好',
      'mandarin',
      1,
      undefined,
      undefined,
      'ni3 hao3',
      1,
      practiceSpeakers[i],
      practiceRecording('你好', 'ni3 hao3', practiceSpeakers[i]),
    );
  });
  expect(stop).toHaveBeenCalledTimes(4);
  rerender(view('妈', 'ma1', false, true));
  for (const b of screen.getAllByRole('button')) expect(b).toBeDisabled();
  rerender(view('把', 'ba4', true));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view('妈', 'ma1', true, false, true));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view('猫', 'mao1'));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view('猫', 'mao1', true));
  fireEvent.click(screen.getByRole('button', { name: 'Male 2' }));
  expect(speak).toHaveBeenLastCalledWith(
    '猫',
    'mandarin',
    0.88,
    undefined,
    undefined,
    'mao1',
    1,
    58,
    undefined,
  );
});
