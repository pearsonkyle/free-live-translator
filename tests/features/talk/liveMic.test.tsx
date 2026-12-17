import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SpeakDepsContext } from '../../../src/features/speak/speakDeps';
import { LiveMic } from '../../../src/features/talk/LiveMic';
import { fakeMic, FakeRecogniser, READY, speakDeps } from '../speak/fakeSpeech';

it('waits for Mo, sends a paused turn once, and drops late recognition after leaving', async () => {
  const mic = fakeMic();
  const recogniser = new FakeRecogniser();
  const deps = speakDeps({ mic, recogniser });
  const submit = vi.fn();
  const listening = vi.fn();
  const controls = (speaking: boolean) => (
    <SpeakDepsContext value={deps}>
      <LiveMic
        busy={false}
        speaking={speaking}
        onText={submit}
        onListening={listening}
        onEnd={vi.fn()}
        turn={0}
      />
    </SpeakDepsContext>
  );
  const view = render(controls(true));
  await waitFor(() => {
    expect(recogniser.sent.some((message) => message.type === 'init')).toBe(true);
  });
  recogniser.emit(READY);
  expect(screen.getByText('Mo is speaking')).toBeTruthy();
  view.rerender(controls(false));
  await screen.findByText('Listening…');
  const samples = new Float32Array(32000);
  samples.fill(0.3, 0, 6400);
  recogniser.heard = ['我想吃鱼。'];
  mic.say(samples);
  await waitFor(() => {
    expect(submit).toHaveBeenCalledWith('我想吃鱼。');
  });
  expect(mic.stop).toHaveBeenCalledTimes(1);
  view.rerender(controls(true));
  view.rerender(controls(false));
  await screen.findByText('Listening…');
  recogniser.heard = ['再见'];
  mic.say(samples);
  view.unmount();
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(recogniser.terminated).toBe(true);
  expect(submit).toHaveBeenCalledTimes(1);
});
