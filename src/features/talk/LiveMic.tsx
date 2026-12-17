import { useEffect, useRef, useState, type JSX } from 'react';
import { LevelMeter, MicNote, RecogniserNote } from '../speak/parts';
import { useSpeakMessages } from '../speak/messages';
import { useRecogniser, type Recogniser } from '../speak/useRecogniser';
import { useRecorder } from '../speak/useRecorder';
import { useTalkMessages } from './messages';

interface CaptureProps {
  onText: (text: string) => void;
  onListening: (value: boolean) => void;
}

// Mount for a single turn. Unmounting releases the device and discards late results.
function Listen({
  recogniser,
  onText,
  onListening,
}: CaptureProps & { recogniser: Recogniser }): JSX.Element {
  const { free, talk } = useTalkMessages();
  const messages = useSpeakMessages();
  const alive = useRef(false);
  const [phase, setPhase] = useState<'ready' | 'working' | 'missed'>('ready');
  const recorder = useRecorder({
    maxSeconds: 15,
    stopAfterSilence: 1.2,
    onDone: (samples) => {
      setPhase('working');
      void recogniser.transcribe(samples).then(
        (value) => {
          if (!alive.current || document.hidden) return;
          const heard = value.trim();
          if (!heard) setPhase('missed');
          else onText(heard.slice(0, 300));
        },
        () => {
          if (alive.current) setPhase('missed');
        },
      );
    },
  });
  const { start, state } = recorder;
  useEffect(() => {
    alive.current = true;
    // Let the last syllable leave the speakers before opening the microphone.
    const timer = window.setTimeout(() => {
      if (!document.hidden) start();
    }, 400);
    return () => {
      alive.current = false;
      window.clearTimeout(timer);
    };
  }, [start]);
  useEffect(() => {
    onListening(state === 'recording');
    return () => {
      onListening(false);
    };
  }, [state, onListening]);
  const retry = phase === 'missed' || state === 'denied' || state === 'failed';
  return (
    <>
      <MicNote t={messages} recorder={recorder} />
      {phase === 'missed' && <span role="status">{talk.heardNothing}</span>}
      {retry ? (
        <button
          className="btn"
          type="button"
          onClick={() => {
            setPhase('ready');
            start();
          }}
        >
          {talk.speak}
        </button>
      ) : (
        <div className="stack tight" role="status">
          {phase === 'working' ? free.transcribing : state === 'recording' ? free.listening : '…'}
          {state === 'recording' && <LevelMeter level={recorder.level} />}
        </div>
      )}
    </>
  );
}

export function LiveMic({
  turn,
  busy,
  speaking,
  onEnd,
  ...props
}: CaptureProps & {
  turn: number;
  busy: boolean;
  speaking: boolean;
  onEnd: () => void;
}): JSX.Element {
  const recogniser = useRecogniser();
  const t = useTalkMessages().free;
  return (
    <div className="free-form live-controls">
      <button type="button" className="btn primary" onClick={onEnd}>
        {t.endLive}
      </button>
      <RecogniserNote recogniser={recogniser} />
      {recogniser.status === 'ready' &&
        (speaking || busy ? (
          <span role="status">{speaking ? t.replying : t.thinking}</span>
        ) : (
          <Listen key={turn} {...props} recogniser={recogniser} />
        ))}
    </div>
  );
}
