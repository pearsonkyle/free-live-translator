import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import type { Exercise } from '../../../src/content/course';
import { db } from '../../../src/data/db';
import { TONE_PREFIX } from '../../../src/data/tones';
import { buildQuestion } from '../../../src/engines/lesson/questions';
import type { Outcome } from '../../../src/engines/lesson/run';
import { readingTones, TONE_SHAPES } from '../../../src/engines/pitch/tones';
import { WORDS } from '../../../src/features/learn/courseData';
import { ExerciseView } from '../../../src/features/learn/ExerciseView';
import { useLessonText } from '../../../src/features/learn/useLearn';
import { SpeakDepsContext, type SpeakDeps } from '../../../src/features/speak/speakDeps';
import { join, MALE, silence, toneSyllable } from '../../engines/synthVoice';
import { learningFixtures } from '../words/learningSetup';
import { fakeMic, speakDeps, type FakeMic } from './fakeSpeech';

learningFixtures();

const EXERCISE: Exercise = { type: 'speak', word: '妈' };

function Speak({ onAnswer }: { onAnswer: (outcome: Outcome) => void }): JSX.Element {
  const lesson = useLessonText('zh-Hans');
  const question = buildQuestion(EXERCISE, {
    index: WORDS,
    lang: 'zh-Hans',
    pool: [],
    seed: 'test',
  });
  return (
    <ExerciseView
      exercise={EXERCISE}
      question={question}
      lesson={lesson}
      words={WORDS}
      retry={false}
      onAnswer={onAnswer}
      onContinue={() => undefined}
    />
  );
}

function renderSpeak(deps: SpeakDeps): { onAnswer: ReturnType<typeof vi.fn> } {
  const onAnswer = vi.fn();
  render(
    <MemoryRouter>
      <SpeakDepsContext value={deps}>
        <Speak onAnswer={onAnswer} />
      </SpeakDepsContext>
    </MemoryRouter>,
  );
  return { onAnswer };
}

async function say(mic: FakeMic, tone: number): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
  await screen.findByText('Listening… say it now.');
  mic.say(join(silence(0.2), toneSyllable(TONE_SHAPES.mandarin[tone] ?? [], MALE), silence(1)));
}

describe('saying a word in a lesson', () => {
  it('reads tones from a reading', () => {
    expect(readingTones('gong1 zuo4')).toEqual([1, 4]);
    expect(readingTones('xie4 xie5')).toEqual([4, 5]);
    expect(readingTones('m4 goi1')).toEqual([4, 1]);
    expect(readingTones('ma')).toEqual([5]);
  });

  it('draws the pitch and counts the word as said', async () => {
    useSettings.getState().update({ voiceRange: MALE });
    const mic = fakeMic();
    const { onAnswer } = renderSpeak(speakDeps({ mic }));
    expect(screen.getByRole('heading', { name: 'Say it out loud' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /pitch chart for 1 syllable/i })).toBeInTheDocument();
    await say(mic, 1);
    expect(await screen.findByText('Well said. Keep going!')).toBeInTheDocument();
    expect(screen.getByText('All tones right.')).toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('right');
    await waitFor(async () => {
      expect(await db().meta.where('key').startsWith(TONE_PREFIX).count()).toBe(1);
    });
  });

  it('never marks a word wrong from the pitch alone', async () => {
    useSettings.getState().update({ voiceRange: MALE });
    const mic = fakeMic();
    const { onAnswer } = renderSpeak(speakDeps({ mic }));
    await say(mic, 4);
    expect(await screen.findByText('Well said. Keep going!')).toBeInTheDocument();
    expect(screen.getByText('0 of 1 tones right.')).toBeInTheDocument();
    expect(screen.getByText(/Asked for tone 1, sounded like tone 4/)).toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('right');

    // Trying again redraws it without answering twice.
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Listening… say it now.');
    mic.say(join(silence(0.2), toneSyllable(TONE_SHAPES.mandarin[1] ?? [], MALE), silence(1)));
    expect(await screen.findByText(/tone 1 ✓/)).toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it('can be skipped, and says why without a microphone', async () => {
    const mic = fakeMic(new DOMException('no', 'NotAllowedError'));
    const { onAnswer } = renderSpeak(speakDeps({ mic }));
    fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
    expect(await screen.findByText(/microphone is blocked/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'I can’t speak now' }));
    expect(screen.getByText(/Skipped\./)).toBeInTheDocument();
    expect(screen.getByText('No microphone: this question is skipped.')).toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('right');
    expect(screen.queryByRole('button', { name: 'I can’t speak now' })).toBeNull();
  });
});
