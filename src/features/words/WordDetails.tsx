import { VoicePair } from './VoicePair';
import { glosses } from './gloss';
import type { JSX } from 'react';
import { Link } from 'react-router';
import { clock } from '../../lib/clock';
import { useSettings } from '../../app/settings';
import { segment } from '../../engines/dictionary/segment';
import type { WordEntry } from '../../engines/dictionary/types';
import { useWordsMessages } from './messages';
import { wordIllustration } from './art';
import { Picture } from './Picture';
import { SoundBySound } from './SoundBySound';
import {
  chineseLang,
  displayPinyin,
  hanChars,
  otherForm,
  readingsFor,
  writtenForm,
} from './reading';
import { db } from '../../data/db';
import { addToReview, suspendWord } from '../../data/review';
import { cardId } from '../../engines/srs/cards';
import { isSaved, saveWord, unsaveWord, useCards, useSavedWords } from './saved';
import { useChars, useDictionary, usePictures, valueOf } from './useContent';
import { useVoice } from './voiceContext';

export interface WordRequest {
  word: string;
  /** The line the word was met in, if any: shown as "Words in this line". */
  sentence?: string | undefined;
  translation?: string | undefined;
  /** Where it was met: "reader", "translator", "dictionary", "clip:<id>". */
  source: string;
  time?: number | undefined;
}

/** Tone-coloured syllables: "gōng zuò". */
export function ToneReading({
  word,
  entry,
  kind,
}: {
  word: string;
  entry: WordEntry;
  kind: 'pinyin' | 'jyutping';
}): JSX.Element {
  const colours = useSettings().toneColours;
  const readings = readingsFor(word, entry, kind);
  return (
    <span className="tone-reading" lang={kind === 'jyutping' ? 'yue-Latn' : 'zh-Latn-pinyin'}>
      {readings.map((reading, i) => (
        <span key={i} className={colours && reading.tone > 0 ? `t${String(reading.tone)}` : ''}>
          {reading.reading}
          {i < readings.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}

/** Everything about a word: readings, audio, picture, meanings, characters and saving. */
export function WordDetails({
  request,
  onWord,
  onEnlarge,
  showEntryLink,
}: {
  request: WordRequest;
  onWord: (word: string) => void;
  onEnlarge: (char: string) => void;
  showEntryLink: boolean;
}): JSX.Element {
  const t = useWordsMessages();
  const settings = useSettings();
  const loaded = useDictionary();
  const dictionary = valueOf(loaded);
  const chars = valueOf(useChars());
  const pictures = valueOf(usePictures());
  const saved = useSavedWords();
  const cards = useCards();
  const voice = useVoice();
  const lang = chineseLang(settings);

  const entries = dictionary?.lookup(request.word) ?? [];
  const main = entries[0] ?? null;
  const written = main ? writtenForm(main, settings.script) : request.word;
  const other = main ? otherForm(main, settings.script) : '';
  const key = main?.simplified ?? request.word;
  const savedRow = saved?.get(key);
  const isWordSaved = isSaved(savedRow);
  const illustration = wordIllustration(key);
  const pictureCode = pictures?.words[key];
  const shapes = pictureCode === undefined ? undefined : pictures?.shapes[pictureCode];
  const wantCantonese = settings.track !== 'mandarin';
  const cardLang = settings.track === 'cantonese' ? 'zh-HK' : 'zh-Hans';
  const readingCard = cards?.find((card) => card.id === cardId(key, 'recognise', cardLang));
  const inReview = readingCard !== undefined && !readingCard.suspended;

  const seen = new Set<string>();
  const lineWords =
    request.sentence && dictionary
      ? segment(request.sentence, dictionary).filter((token) => {
          if (!token.han || seen.has(token.text)) {
            return false;
          }
          seen.add(token.text);
          return true;
        })
      : [];

  if (loaded.status === 'loading') {
    return <p className="muted">{t.loading}</p>;
  }
  if (loaded.status === 'missing' || loaded.status === 'error') {
    return <p className="muted">{loaded.status === 'missing' ? t.missing : t.loadFailed}</p>;
  }

  const saveRequest = (): Parameters<typeof saveWord>[0] => ({
    word: key,
    romanisation: main
      ? settings.track === 'cantonese' && main.jyutping !== ''
        ? main.jyutping
        : displayPinyin(main.pinyin)
      : '',
    gloss: main ? glosses(main.definitions).slice(0, 3).join('; ') : '',
    lang: settings.track === 'cantonese' ? 'zh-HK' : 'zh-Hans',
    sentence: request.sentence,
    translation: request.translation,
    source: request.source,
    time: request.time,
  });

  const toggleSave = (): void => {
    if (isWordSaved) {
      void unsaveWord(key);
      return;
    }
    void saveWord(saveRequest());
  };

  const toggleReview = async (): Promise<void> => {
    const now = clock.now();
    if (inReview) {
      await suspendWord(db(), key, cardLang, now);
      return;
    }
    if (!isWordSaved) {
      await saveWord(saveRequest(), now);
    }
    await addToReview(db(), [{ word: key, lang: cardLang, decks: ['saved'] }], now);
  };

  const simplifiedChars = main ? Array.from(main.simplified) : [];
  const writtenChars = Array.from(written);
  /** Character details, falling back to the simplified form of a traditional character. */
  const infoFor = (char: string) =>
    chars?.get(char) ?? chars?.get(simplifiedChars[writtenChars.indexOf(char)] ?? '') ?? null;
  /** Each syllable of the word, numbered: the reading a character has in this word. */
  const syllables = main ? main.pinyin.split(/\s+/) : [];
  const inWord = (char: string): { reading: string; meaning: string } => {
    const info = infoFor(char);
    const at = writtenChars.indexOf(char);
    const syllable = syllables.length === writtenChars.length ? syllables[at] : undefined;
    const single = syllable
      ? dictionary
          ?.lookup(char)
          .find((entry) => entry.pinyin.toLowerCase() === syllable.toLowerCase())
      : undefined;
    return {
      reading: syllable ? displayPinyin(syllable) : (info?.pinyin[0] ?? ''),
      meaning: glosses(single?.definitions ?? [])[0] ?? info?.definition.split(/[;,]/)[0] ?? '',
    };
  };

  const canMandarin = voice.canSpeak('mandarin', written, main?.pinyin);

  return (
    <div className="word-details stack">
      <div className="word-head">
        <span className="word-big hz" lang={lang}>
          {main
            ? readingsFor(
                written,
                main,
                settings.track === 'cantonese' ? 'jyutping' : 'pinyin',
              ).map((part, i) => (
                <span
                  key={i}
                  className={settings.toneColours && part.tone > 0 ? `t${String(part.tone)}` : ''}
                >
                  {part.text}
                </span>
              ))
            : written}
        </span>
        {other !== '' && (
          <span
            className="word-other hz"
            lang={settings.script === 'traditional' ? 'zh-Hans' : 'zh-Hant'}
          >
            {other}
          </span>
        )}
        {main && main.hsk > 0 && <span className="chip accent">{t.hsk(main.hsk)}</span>}
        {isWordSaved && <span className="chip learning">{t.saved}</span>}
      </div>

      {main && (
        <div className="word-readings">
          <ToneReading word={written} entry={main} kind="pinyin" />
          {main.jyutping !== '' && wantCantonese && (
            <ToneReading word={written} entry={main} kind="jyutping" />
          )}
        </div>
      )}

      <VoicePair text={key} reading={main?.pinyin} />
      {wantCantonese && <VoicePair text={written} language="cantonese" />}
      <div className="row tight wrap">
        {voice.hasRecording(written, main?.pinyin) && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              voice.speak(written, 'mandarin', 1, undefined, undefined, main?.pinyin);
            }}
          >
            {t.recording}
          </button>
        )}
        <button
          type="button"
          className={isWordSaved ? 'btn primary' : 'btn accent'}
          aria-pressed={isWordSaved}
          onClick={toggleSave}
        >
          {isWordSaved ? t.saved : t.save}
        </button>
        <button
          type="button"
          className={inReview ? 'btn primary' : 'btn'}
          aria-pressed={inReview}
          disabled={cards === undefined}
          onClick={() => void toggleReview()}
        >
          {inReview ? t.inReview : t.review}
        </button>
      </div>
      {!canMandarin && <p className="muted small">{t.noVoice}</p>}
      {main && settings.track !== 'cantonese' && (
        <SoundBySound
          word={written}
          pinyin={main.pinyin}
          lang={lang}
          toneColours={settings.toneColours}
        />
      )}

      <div className="word-body">
        {illustration ? (
          <div className="word-picture">
            <img
              width="104"
              height="104"
              className="picture word-art"
              src={illustration}
              alt={glosses(main?.definitions ?? [])[0] ?? written}
            />
          </div>
        ) : (
          shapes && (
            <div className="word-picture">
              <Picture shapes={shapes} label={main?.definitions[0] ?? written} size={88} />
            </div>
          )
        )}
        <div className="stack tight word-meanings">
          {entries.length === 0 && <p className="muted">{t.notInDictionary}</p>}
          {entries.some((e) => e.definitions.some((d) => /\(loanword\)/i.test(d))) && (
            <details className="small muted">
              <summary>Word origin · 词源</summary>
              <p>
                A loanword is borrowed from another language. For example, 咖啡 follows the sound of
                “coffee”.
              </p>
            </details>
          )}
          {entries.map((entry, i) => (
            <div key={`${entry.pinyin}-${String(i)}`} className="stack tight">
              {(entries.length > 1 || i > 0) && (
                <span className="pinyin">{displayPinyin(entry.pinyin)}</span>
              )}
              <ol className="meanings">
                {glosses(entry.definitions)
                  .slice(0, i === 0 ? 8 : 4)
                  .map((definition) => (
                    <li key={definition}>{definition}</li>
                  ))}
              </ol>
            </div>
          ))}
        </div>
      </div>

      {hanChars(written).length > 0 && (
        <section className="stack tight" aria-label={t.characters}>
          <span className="mono-label">{t.characters}</span>
          <div className="char-tiles">
            {hanChars(written).map((char) => {
              const here = inWord(char);
              return (
                <button
                  key={char}
                  type="button"
                  className="char-tile"
                  onClick={() => {
                    onEnlarge(char);
                  }}
                >
                  <span className="hz char-tile-glyph" lang={lang}>
                    {char}
                  </span>
                  <span className="pinyin">{here.reading}</span>
                  <span className="small muted char-tile-meaning">{here.meaning}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {lineWords.length > 1 && (
        <section className="stack tight" aria-label={t.wordsInLine}>
          <span className="mono-label">{t.wordsInLine}</span>
          <div className="row tight wrap">
            {lineWords.map((token) => (
              <button
                key={token.text}
                type="button"
                className="word-chip hz"
                lang={lang}
                aria-pressed={token.text === request.word}
                onClick={() => {
                  onWord(token.text);
                }}
              >
                {token.text}
              </button>
            ))}
          </div>
        </section>
      )}

      {showEntryLink && main && (
        <Link className="btn ghost" to={`/dictionary/${encodeURIComponent(key)}`}>
          {t.fullEntry}
        </Link>
      )}
    </div>
  );
}
