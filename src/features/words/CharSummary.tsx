import { VoicePair } from './VoicePair';
import type { JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { directParts } from '../../engines/chars/chars';
import { useWordsMessages } from './messages';
import { chineseLang } from './reading';
import { StrokePlayer } from './StrokePlayer';
import { useChars, valueOf } from './useContent';

/** The note shown instead of stroke animation when the stroke data is not stored. */
export function NoStrokesNote(): JSX.Element {
  const t = useWordsMessages();
  return (
    <p className="muted small">
      {t.noStrokes} <Link to="/me/offline">{t.offlineLibrary}</Link>
    </p>
  );
}

/** A character enlarged: stroke order, readings, meaning and the parts it is built from. */
export function CharSummary({
  char,
  onEnlarge,
}: {
  char: string;
  onEnlarge: (char: string) => void;
}): JSX.Element {
  const t = useWordsMessages();
  const settings = useSettings();
  const chars = valueOf(useChars());
  const info = chars?.get(char) ?? null;
  const parts = info ? directParts(info) : [];
  const lang = chineseLang(settings);
  return (
    <div className="char-summary">
      <StrokePlayer
        char={char}
        size={232}
        lang={lang}
        playLabel={t.play}
        noStrokesNote={<NoStrokesNote />}
      />
      <div className="stack tight">
        <VoicePair text={char} />
        {settings.track !== 'mandarin' && <VoicePair text={char} language="cantonese" />}
        {info && (
          <>
            <div className="row tight wrap">
              {info.pinyin.map((reading) => (
                <span key={reading} className="chip">
                  {reading}
                </span>
              ))}
              {settings.track !== 'mandarin' &&
                info.jyutping.map((reading) => (
                  <span key={reading} className="chip" lang="yue-Latn">
                    {reading}
                  </span>
                ))}
              {info.hsk > 0 && <span className="chip accent">{t.hsk(info.hsk)}</span>}
            </div>
            <p>{info.definition}</p>
            {parts.length > 0 && (
              <div className="stack tight">
                <span className="mono-label">{t.char.builtFrom}</span>
                <div className="row tight wrap">
                  {parts.map((part, i) => (
                    <button
                      key={`${part}-${String(i)}`}
                      type="button"
                      className="word-chip hz"
                      lang={lang}
                      onClick={() => {
                        onEnlarge(part);
                      }}
                    >
                      {part}
                      {chars?.get(part)?.definition && (
                        <span className="small muted">
                          {' '}
                          {chars.get(part)?.definition.split(/[;,]/)[0]}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        <Link className="btn ghost" to={`/char/${encodeURIComponent(char)}`}>
          {t.charPage}
        </Link>
      </div>
    </div>
  );
}
