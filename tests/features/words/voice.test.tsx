import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpeechDeps } from '../../../src/features/translator/useSpeechOutput';
import { VoiceProvider } from '../../../src/features/words/voice';
import { useVoice, type VoiceApi } from '../../../src/features/words/voiceContext';

class FakeUtterance {
  voice: SpeechSynthesisVoice | null = null;
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

const spoken: FakeUtterance[] = [];
const synthesis = {
  getVoices: () => [
    { lang: 'zh-CN', localService: true, name: 'Ting', default: false, voiceURI: 'ting' },
  ],
  speak: (utterance: FakeUtterance) => spoken.push(utterance),
  cancel: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

beforeEach(() => {
  spoken.length = 0;
  vi.stubGlobal('speechSynthesis', synthesis);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** No voices of our own stored, so the system voice is used. */
function noOwnVoices(): SpeechDeps {
  return {
    baseUrl: '/tts/',
    createWorker: () => {
      throw new Error('no worker expected');
    },
    player: { play: () => Promise.resolve(), stop: vi.fn(), unlock: vi.fn() },
    caches: undefined,
    fetchFn: () => Promise.reject(new Error('offline')),
  };
}

function renderVoice(): { current: VoiceApi } {
  const ref: { current: VoiceApi | null } = { current: null };
  function Probe(): null {
    ref.current = useVoice();
    return null;
  }
  render(
    <VoiceProvider deps={noOwnVoices()}>
      <Probe />
    </VoiceProvider>,
  );
  return ref as { current: VoiceApi };
}

describe('learning voice', () => {
  it('falls back to an on-device system voice and reports when a line ends', () => {
    const voice = renderVoice();
    expect(voice.current.canSpeak('mandarin')).toBe(true);
    expect(voice.current.canSpeak('cantonese')).toBe(false);
    const onEnd = vi.fn();
    act(() => {
      voice.current.speak('你好', 'mandarin', 0.75, onEnd);
    });
    expect(spoken[0]).toMatchObject({ text: '你好', lang: 'zh-CN', rate: 0.75 });
    expect(voice.current.speaking).toBe(true);
    act(() => {
      spoken[0]?.onend?.();
    });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(voice.current.speaking).toBe(false);
  });

  it('does not report the end of a line that was stopped or replaced', () => {
    const voice = renderVoice();
    const first = vi.fn();
    const second = vi.fn();
    act(() => {
      voice.current.speak('一', 'mandarin', 1, first);
      voice.current.speak('二', 'mandarin', 1, second);
    });
    act(() => {
      spoken[0]?.onend?.();
    });
    expect(first).not.toHaveBeenCalled();
    act(() => {
      voice.current.stop();
      spoken[1]?.onend?.();
    });
    expect(second).not.toHaveBeenCalled();
  });
});
