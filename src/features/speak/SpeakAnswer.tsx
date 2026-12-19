import { useVoice } from '../words/voiceContext';
import { PracticeVoices } from '../words/PracticeVoices';
import { useState, type JSX } from 'react';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { saveToneAttempt } from '../../data/tones';
import type { SpeakQuestion } from '../../engines/lesson/questions';
import {
  chartContours,
  checkTones,
  readingTones,
  spokenWordTones,
  type ToneResult,
} from '../../engines/pitch/tones';
import { pitchTrack } from '../../engines/pitch/track';
import { clock } from '../../lib/clock';
import { useSpeakMessages } from './messages';
import { LevelMeter, MicNote } from './parts';
import { PitchChart } from './PitchChart';
import { useRecorder } from './useRecorder';
import './speak.css';

/**
 * Saying a lesson word aloud: the pitch drawn over its tones, and which tone
 * each syllable sounded like. It is practice: the lesson counts it as done
 * whatever the pitch check says, and it can be skipped.
 */
export function SpeakAnswer({
  question,
  done,
  onDone,
}: {
  question: SpeakQuestion;
  done: boolean;
  /** Reports the exercise as done: said aloud (with a line for the feedback) or skipped. */
  onDone: (said: boolean, message: string) => void;
}): JSX.Element {
  const t = useSpeakMessages();
  const settings = useSettings();
  const voice = useVoice();
  const system = question.system === 'jyutping' ? 'cantonese' : 'mandarin';
  const written = readingTones(question.reading);
  const tones = system === 'mandarin' ? spokenWordTones(question.word, written) : written;
  const syllables = question.reading.trim().split(/\s+/);
  const [result, setResult] = useState<ToneResult | null>(null);
  const [heardNothing, setHeardNothing] = useState(false);

  const recorder = useRecorder({
    maxSeconds: 2 + 0.8 * Math.max(1, tones.length),
    onDone: (samples) => {
      const checked = checkTones(pitchTrack(samples), tones, system, settings.voiceRange);
      if (checked.syllables.every((syllable) => syllable.heard === null)) {
        setHeardNothing(true);
        setResult(null);
        return;
      }
      setHeardNothing(false);
      setResult(checked);
      void saveToneAttempt(db(), {
        lang: system === 'cantonese' ? 'zh-HK' : 'zh-Hans',
        pairs: checked.syllables.flatMap((syllable) =>
          syllable.heard === null || syllable.expected === 5 || syllable.expected === 0
            ? []
            : [[syllable.expected, syllable.heard] as const],
        ),
        xp: 0,
        seconds: 0,
        goal: 0,
        now: clock.now(),
      }).catch(() => undefined);
      if (!done) {
        const right = checked.syllables.filter((syllable) => syllable.right).length;
        onDone(
          true,
          checked.score === 1
            ? t.tones.allRight
            : t.tones.someRight(right, checked.syllables.length),
        );
      }
    },
  });
  const drawn = result ? chartContours(result, system) : [];
  const busy = recorder.state === 'starting' || recorder.state === 'recording';
  const blocked = recorder.state === 'denied' || recorder.state === 'failed';

  return (
    <div className="stack tight speak-answer">
      <p className="muted">{t.speakExercise.prompt}</p>
      <PitchChart
        system={system}
        syllables={syllables.map((label, i) => ({
          expected: tones[i] ?? 0,
          contour: drawn[i] ?? [],
          label,
        }))}
        label={t.tones.chart(syllables.length)}
      />
      <PracticeVoices
        text={question.word}
        language={system}
        reading={question.reading}
        disabled={busy}
      />
      <div className="row wrap">
        {busy ? (
          <button type="button" className="btn" onClick={recorder.stop}>
            {t.speakExercise.stop}
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setHeardNothing(false);
              voice.stop();
              recorder.start();
            }}
          >
            {result || heardNothing ? t.speakExercise.retry : t.speakExercise.record}
          </button>
        )}
        {!done && !busy && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              onDone(false, blocked ? t.speakExercise.noMic : '');
            }}
          >
            {t.speakExercise.skip}
          </button>
        )}
      </div>
      {busy && (
        <p className="row tight" role="status">
          {recorder.state === 'starting' ? t.tones.starting : t.tones.recording}
          <LevelMeter level={recorder.level} />
        </p>
      )}
      <MicNote recorder={recorder} t={t} />
      {heardNothing && <p className="notice">{t.tones.heardNothing}</p>}
      {result && (
        <ul className="tone-results">
          {result.syllables.map((syllable, i) => (
            <li key={i} className={syllable.right ? 'right' : 'wrong'}>
              <span className="mono-label">{syllables[i]}</span>{' '}
              {syllable.expected === 0 || syllable.expected === 5
                ? t.tones.neutral
                : syllable.right
                  ? `${t.tones.toneName(syllable.expected)} ✓`
                  : syllable.heard === null
                    ? t.tones.heardNothing
                    : `${t.tones.expected(syllable.expected)}, ${t.tones.heardAs(syllable.heard)}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
