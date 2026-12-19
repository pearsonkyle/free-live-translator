import type { JSX } from 'react';
import { SpeakerGlyph } from '../../design/SpeakerGlyph';
import { useLocale } from '../../i18n/context';
import '../../design/words.css';
import { canCompare, practiceRecording, practiceSpeakers } from './practiceAudio';
import { useVoice, type ChineseVoice } from './voiceContext';

/** Compact comparisons, separate from lesson narration and the learner's recorder. */
export function PracticeVoices({
  text,
  reading,
  language = 'mandarin',
  disabled = false,
  beforePlay,
}: {
  text: string;
  reading?: string | undefined;
  language?: ChineseVoice;
  disabled?: boolean;
  beforePlay?: () => void;
}): JSX.Element | null {
  const voice = useVoice();
  const locale = useLocale();
  if (language !== 'mandarin' || !text.trim()) return null;
  const bundled = practiceRecording(text, reading);
  if (!canCompare(text, reading, voice.castReady)) return null;
  const en = locale === 'en',
    trad = locale === 'zh-Hant';
  const label = en ? 'Compare Mandarin voices' : trad ? '比較普通話發音' : '比较普通话发音';
  const source = en ? 'Synthesized offline' : trad ? '本機合成語音' : '本地合成语音';
  return (
    <div className="practice-voices" role="group" aria-label={label}>
      <span className="small muted">
        {label} · {source}
      </span>
      <div className="practice-choices">
        {practiceSpeakers.map((sid, i) => {
          const gender =
            i < 2 ? (en ? 'Female' : trad ? '女聲' : '女声') : en ? 'Male' : trad ? '男聲' : '男声';
          return (
            <button
              key={sid}
              className="btn ghost"
              type="button"
              disabled={disabled}
              onClick={() => {
                beforePlay?.();
                voice.speak(
                  text,
                  language,
                  bundled ? 1 : 0.88,
                  undefined,
                  undefined,
                  reading,
                  1,
                  sid,
                  practiceRecording(text, reading, sid),
                );
              }}
            >
              <SpeakerGlyph size={15} />
              {gender} {(i % 2) + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
