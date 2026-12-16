import type { JSX } from 'react';
import { SpeakerGlyph } from '../../design/SpeakerGlyph';
import { useLocale } from '../../i18n/context';
import { useVoice, type ChineseVoice } from './voiceContext';
import { useWordsMessages } from './messages';

export function VoicePair({
  text,
  reading,
  language = 'mandarin',
}: {
  text: string;
  reading?: string | undefined;
  language?: ChineseVoice;
}): JSX.Element {
  const voice = useVoice();
  const t = useWordsMessages().char;
  const locale = useLocale();
  const en = locale === 'en';
  const trad = locale === 'zh-Hant';
  const mandarin = language === 'mandarin';
  const paired = mandarin && voice.castReady;
  const available = voice.canSpeak(language, text, reading);
  const label = mandarin ? t.mandarin : t.cantonese;
  return (
    <div className="row tight wrap" role="group" aria-label={label}>
      <span className="muted small">{label}</span>
      <button
        type="button"
        className="btn"
        disabled={!available}
        onClick={() => {
          if (paired) voice.speak(text, language, 1, undefined, undefined, reading, 1, 6);
          else voice.speak(text, language, 1, undefined, undefined, reading);
        }}
      >
        <SpeakerGlyph />
        {en ? (paired ? 'Female' : 'Original') : paired ? (trad ? '女聲' : '女声') : '原音'}
      </button>
      <button
        type="button"
        className="btn"
        disabled={!available}
        onClick={() => {
          voice.speak(
            text,
            language,
            1,
            undefined,
            undefined,
            reading,
            paired ? 1 : 0.81,
            paired ? 10 : undefined,
          );
        }}
      >
        <SpeakerGlyph />
        {en
          ? paired
            ? 'Male'
            : 'Lower · simulated'
          : paired
            ? trad
              ? '男聲'
              : '男声'
            : trad
              ? '低音 · 模擬'
              : '低音 · 模拟'}
      </button>
    </div>
  );
}
