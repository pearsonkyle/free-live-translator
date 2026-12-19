import { PracticeVoices } from './PracticeVoices';
import { canCompare } from './practiceAudio';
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
  if (mandarin && canCompare(text, reading, voice.castReady))
    return <PracticeVoices text={text} reading={reading} />;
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
          voice.speak(text, language, 1, undefined, undefined, reading);
        }}
      >
        <SpeakerGlyph />
        {en ? 'Original' : '原音'}
      </button>
      <button
        type="button"
        className="btn"
        disabled={!available}
        onClick={() => {
          voice.speak(text, language, 1, undefined, undefined, reading, 0.81, undefined);
        }}
      >
        <SpeakerGlyph />
        {en ? 'Lower · simulated' : trad ? '低音 · 模擬' : '低音 · 模拟'}
      </button>
    </div>
  );
}
