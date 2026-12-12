import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { createSpeechDeps } from '../translator/speechDeps';
import { useSpeechOutput, type SpeechDeps } from '../translator/useSpeechOutput';
import { pickSystemVoice, systemSynthesis } from './systemVoices';
import { VoiceContext, type ChineseVoice, type SpeechTiming, type VoiceApi } from './voiceContext';

function useSystemVoices(): readonly SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<readonly SpeechSynthesisVoice[]>(
    () => systemSynthesis()?.getVoices() ?? [],
  );
  useEffect(() => {
    const synthesis = systemSynthesis();
    if (!synthesis) {
      return undefined;
    }
    const update = (): void => {
      setVoices(synthesis.getVoices());
    };
    synthesis.addEventListener('voiceschanged', update);
    return () => {
      synthesis.removeEventListener('voiceschanged', update);
    };
  }, []);
  return voices;
}

/**
 * Speech for the learning pages: the app's own downloaded voice when there is
 * one for the language, else a voice built into the device.
 */
export function VoiceProvider({
  children,
  deps,
}: {
  children: ReactNode;
  deps?: SpeechDeps | undefined;
}): JSX.Element {
  /** The line in progress and what to do when it starts and ends; null after stop(). */
  const pendingRef = useRef<{
    key: number;
    started: boolean;
    onEnd: (() => void) | undefined;
    onStart?: ((timing: SpeechTiming) => void) | undefined;
  } | null>(null);
  const onAudio = useCallback((key: number, samples: Float32Array, sampleRate: number) => {
    const pending = pendingRef.current;
    if (pending?.key === key) {
      pending.onStart?.({ kind: 'audio', samples, sampleRate, startedAt: performance.now() });
    }
  }, []);
  const speech = useSpeechOutput(deps ?? createSpeechDeps(), { onAudio });
  const { voiceFor, speak: speakOwn, stop: stopOwn, unlock, reading } = speech;
  const systemVoices = useSystemVoices();
  const [systemSpeaking, setSystemSpeaking] = useState(false);
  const keyRef = useRef(1);

  // Our own voice reports progress through `reading`: once the line has
  // started and then is no longer the one reading, it has ended.
  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    if (reading?.key === pending.key) {
      pending.started = pending.started || reading.phase === 'playing';
      return;
    }
    if (pending.started) {
      pendingRef.current = null;
      pending.onEnd?.();
    }
  }, [reading]);

  const canSpeak = useCallback(
    (language: ChineseVoice) =>
      voiceFor(language) !== null || pickSystemVoice(systemVoices, language) !== null,
    [voiceFor, systemVoices],
  );

  const stop = useCallback(() => {
    pendingRef.current = null;
    stopOwn();
    systemSynthesis()?.cancel();
    setSystemSpeaking(false);
  }, [stopOwn]);

  const speak = useCallback(
    (
      text: string,
      language: ChineseVoice,
      rate = 1,
      onEnd?: () => void,
      onStart?: (timing: SpeechTiming) => void,
    ) => {
      stop();
      unlock();
      keyRef.current += 1;
      const key = keyRef.current;
      if (voiceFor(language)) {
        pendingRef.current = { key, started: false, onEnd, onStart };
        speakOwn(key, text, language, rate);
        return;
      }
      const synthesis = systemSynthesis();
      const voice = pickSystemVoice(systemVoices, language);
      if (!synthesis || !voice) {
        return;
      }
      const pending = { key, started: true, onEnd };
      pendingRef.current = pending;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      utterance.onstart = () => {
        if (pendingRef.current === pending) {
          onStart?.({ kind: 'system', rate, startedAt: performance.now() });
        }
      };
      utterance.onend = () => {
        if (pendingRef.current === pending) {
          pendingRef.current = null;
          setSystemSpeaking(false);
          onEnd?.();
        }
      };
      utterance.onerror = () => {
        if (pendingRef.current === pending) {
          pendingRef.current = null;
          setSystemSpeaking(false);
        }
      };
      setSystemSpeaking(true);
      synthesis.speak(utterance);
    },
    [stop, unlock, voiceFor, speakOwn, systemVoices],
  );

  const value = useMemo<VoiceApi>(
    () => ({ canSpeak, speak, stop, speaking: systemSpeaking || reading !== null }),
    [canSpeak, speak, stop, systemSpeaking, reading],
  );
  return <VoiceContext value={value}>{children}</VoiceContext>;
}
