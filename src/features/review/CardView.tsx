import type { JSX } from 'react';
import { useSettings } from '../../app/settings';
import type { CardFace } from '../../data/db';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { RubyText } from '../words/RubyText';
import type { WordStatus } from '../words/saved';
import type { CardInfo } from './cardInfo';
import { useReviewMessages } from './messages';

function SpeakerGlyph({ size = 18 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 9h4l5-4v14l-5-4H4z M16 8.5a5 5 0 0 1 0 7 M18.5 6a8.5 8.5 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The word in big characters, each over its tone-coloured reading when shown. */
function BigWord({ info, showReading }: { info: CardInfo; showReading: boolean }): JSX.Element {
  const settings = useSettings();
  return (
    <span className="hz review-word" lang={info.lang}>
      {info.readings.map((reading, i) => (
        <ruby
          key={i}
          className={
            showReading && settings.toneColours && reading.tone > 0
              ? `t${String(reading.tone)}`
              : ''
          }
        >
          {reading.text}
          <rt className={showReading ? 'pinyin' : 'rt-hidden'}>{reading.reading}</rt>
        </ruby>
      ))}
    </span>
  );
}

/** One review card: the prompt for its skill, then the whole answer. */
export function CardView({
  info,
  face,
  revealed,
  isNew,
  canSpeak,
  onSpeak,
  dictionary,
  statuses,
  onBeforeOpen,
}: {
  info: CardInfo;
  face: CardFace;
  revealed: boolean;
  isNew: boolean;
  canSpeak: boolean;
  onSpeak: () => void;
  dictionary: Dictionary | null;
  statuses: ReadonlyMap<string, WordStatus>;
  /** Runs before a word sheet opens from the sentence, e.g. to stop audio. */
  onBeforeOpen: () => void;
}): JSX.Element {
  const t = useReviewMessages().session;
  // The readings already sit over each character, so the line repeats them only when they are missing.
  const hasRuby = info.readings.some((reading) => reading.reading !== '');
  const front =
    face === 'listen' ? (
      <button type="button" className="btn big listen-btn" onClick={onSpeak} disabled={!canSpeak}>
        <SpeakerGlyph size={28} />
        {t.replay}
      </button>
    ) : face === 'recall' ? (
      <ul className="review-meanings big">
        {info.meanings.slice(0, 3).map((meaning) => (
          <li key={meaning}>{meaning}</li>
        ))}
      </ul>
    ) : (
      <BigWord info={info} showReading={false} />
    );

  return (
    <div className="review-card-body">
      <div className="row tight">
        <span className="mono-label">{t.prompt[face]}</span>
        {isNew && <span className="chip new">{t.newWord}</span>}
      </div>
      {!revealed ? (
        <div className="review-front">{front}</div>
      ) : (
        <div className="review-back stack">
          <div className="review-answer">
            <BigWord info={info} showReading />
            {info.other !== '' && (
              <span className="word-other hz" lang={info.lang === 'zh-HK' ? 'zh-Hans' : 'zh-Hant'}>
                {info.other}
              </span>
            )}
            {!hasRuby && (
              <span className="pinyin review-romanisation">
                {info.romanisation === '' ? t.noReading : info.romanisation}
              </span>
            )}
            <button
              type="button"
              className="btn review-speak"
              onClick={onSpeak}
              disabled={!canSpeak}
              aria-label={t.replay}
            >
              <SpeakerGlyph />
            </button>
          </div>
          {info.meanings.length > 0 && (
            <ul className="review-meanings">
              {info.meanings.map((meaning) => (
                <li key={meaning}>{meaning}</li>
              ))}
            </ul>
          )}
          {info.sentence !== '' && (
            <div className="review-sentence stack tight">
              <span className="mono-label">{t.metIn}</span>
              {dictionary ? (
                <RubyText
                  text={info.sentence}
                  dictionary={dictionary}
                  statuses={statuses}
                  source="review"
                  sentence={info.sentence}
                  translation={info.translation}
                  lang={info.lang}
                  onOpenWord={onBeforeOpen}
                />
              ) : (
                <span className="hz" lang={info.lang}>
                  {info.sentence}
                </span>
              )}
              {info.translation !== '' && <span className="muted">{info.translation}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
