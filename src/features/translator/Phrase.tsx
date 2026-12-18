import { useState, type JSX } from 'react';
import { useLocale } from '../../i18n/context';
import type { ReadingWord } from './readings';

interface Props {
  chinese: string;
  english: string;
  cantonese: boolean;
  written: boolean;
  readings: { words: (text: string, kind: 'jyutping' | 'pinyin') => ReadingWord[] } | null;
  castReady?: boolean;
  play: ((speed: number, sid?: number) => void) | null;
}

export function Phrase({
  chinese,
  english,
  cantonese,
  written,
  readings,
  play,
  castReady,
}: Props): JSX.Element {
  const locale = useLocale();
  const label = (en: string, cn: string, hk: string) =>
    locale === 'en' ? en : locale === 'zh-Hans' ? cn : hk;
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [phrase, setPhrase] = useState(chinese);
  const [meaning, setMeaning] = useState(english);
  async function save() {
    setState('saving');
    try {
      const { saveWord } = await import('../words/saved');
      const word = phrase.trim();
      const romanisation =
        readings
          ?.words(word, cantonese ? 'jyutping' : 'pinyin')
          .map((w) => w.syllables.map((s) => s.text).join(' ') + w.after)
          .join(' ') ?? '';
      await saveWord({
        word,
        gloss: meaning.trim(),
        romanisation,
        lang: cantonese ? 'zh-HK' : 'zh-Hans',
        sentence: word,
        translation: meaning.trim(),
        source: 'translator',
      });
      setState('saved');
      setEditing(false);
    } catch {
      setState('error');
    }
  }
  return (
    <div className="phrase">
      {written && (
        <small>
          {label(
            'Standard written Chinese · Cantonese reading',
            '书面中文 · 粤语读音',
            '書面中文 · 粵語讀音',
          )}
        </small>
      )}
      <div className="phrase-tools">
        {play && (
          <>
            <button
              type="button"
              onClick={() => {
                play(1, castReady && !cantonese ? 6 : undefined);
              }}
            >
              {cantonese
                ? label('Play Cantonese', '听粤语', '聽粵語')
                : castReady
                  ? label('Female', '女声', '女聲')
                  : label('Play Mandarin', '听普通话', '聽普通話')}
            </button>
            {castReady && !cantonese && (
              <button
                type="button"
                onClick={() => {
                  play(1, 10);
                }}
              >
                {label('Male', '男声', '男聲')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                play(0.75);
              }}
            >
              {label('Slow', '慢速', '慢速')}
            </button>
          </>
        )}
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => {
            setEditing(!editing);
          }}
        >
          {state === 'saved'
            ? label('Saved · My words', '已保存', '已儲存')
            : label('Save phrase', '保存短语', '儲存短語')}
        </button>
      </div>
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <small>
            {label(
              'Check both lines before saving to My words for review.',
              '核对后保存到我的词汇。',
              '核對後儲存到我的詞彙。',
            )}
          </small>
          <input
            lang={cantonese ? 'zh-HK' : 'zh'}
            aria-label={label('Chinese phrase', '中文短语', '中文短語')}
            value={phrase}
            onChange={(e) => {
              setPhrase(e.target.value);
            }}
          />
          <input
            lang="en"
            aria-label={label('English meaning', '英文意思', '英文意思')}
            value={meaning}
            onChange={(e) => {
              setMeaning(e.target.value);
            }}
          />
          <button disabled={!meaning.trim() || !phrase.trim() || state === 'saving'}>
            {label('Save to My words', '保存到我的词汇', '儲存到我的詞彙')}
          </button>
          {state === 'error' && (
            <span role="alert">
              {label(
                'Could not save. Check local storage.',
                '请检查存储空间。',
                '請檢查儲存空間。',
              )}
            </span>
          )}
        </form>
      )}
    </div>
  );
}
