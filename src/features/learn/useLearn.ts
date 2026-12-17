import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useSettings } from '../../app/settings';
import type { CourseWord, LessonLang } from '../../content/course';
import { db, type ProgressRow } from '../../data/db';
import { START_KEY } from '../../data/lessons';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { OverlayDictionary } from '../../engines/dictionary/overlay';
import { entryOf, type LearnTrack } from '../../engines/lesson/course';
import type { ReadingKind } from '../words/reading';
import { useHongKong } from '../words/useHongKong';
import { useDictionary, valueOf } from '../words/useContent';
import type { ChineseVoice } from '../words/voiceContext';
import { WORDS } from './courseData';

export interface LearnProgress {
  rows: ReadonlyMap<string, ProgressRow>;
  /** Lesson ids done. */
  done: ReadonlySet<string>;
  /** The unit the learner starts from, set by onboarding or placement. */
  start: string | null;
  ready: boolean;
}

export function useLearnProgress(): LearnProgress {
  const rows = useLiveQuery(() => db().progress.toArray(), [], null);
  const startRow = useLiveQuery(() => db().meta.get(START_KEY), [], null);
  return useMemo(() => {
    const byId = new Map((rows ?? []).map((row) => [row.id, row]));
    const done = new Set(
      (rows ?? [])
        .filter((row) => row.kind === 'lesson' && row.status === 'done')
        .map((row) => row.id.replace(/^lesson:/, '')),
    );
    const start = typeof startRow?.value === 'string' ? startRow.value : null;
    return { rows: byId, done, start, ready: rows !== null && startRow !== null };
  }, [rows, startRow]);
}

export function learnTrack(track: string): LearnTrack {
  return track === 'cantonese' || track === 'both' ? track : 'mandarin';
}

/** How a lesson's Chinese is shown: script, readings, voice, and a dictionary that knows its words. */
export interface LessonText {
  lang: LessonLang;
  /** The text as the learner reads it: Hong Kong characters for Mandarin when chosen. */
  display: (text: string) => string;
  /** A course word as the learner reads it. */
  written: (word: CourseWord) => string;
  /** The lang attribute for shown Chinese. */
  markup: string;
  kind: ReadingKind;
  voice: ChineseVoice;
  dictionary: Dictionary | null;
}

// Spoken Cantonese characters absent from the core Mandarin dictionary.
// Keep these below the course's own words and out of Mandarin segmentation.
const colloquial = [
  ['嗰', 'go2', 'that'],
  ['喺', 'hai2', 'at'],
  ['嚿', 'gau6', 'a lump or piece'],
  ['枱', 'toi2', 'table'],
  ['哋', 'dei6', 'plural suffix'],
  ['嫲', 'maa4', 'paternal grandmother'],
  ['攰', 'gui6', 'tired'],
  ['咁', 'gam3', 'so'],
  ['𨋢', 'lip1', 'lift'],
  ['攞', 'lo2', 'to take'],
  ['㗎', 'gaa3', 'sentence-final particle'],
  ['餸', 'sung3', 'dish served with rice'],
] as const;

const same = (text: string): string => text;

export function useLessonText(lang: LessonLang): LessonText {
  const script = useSettings((settings) => settings.script);
  const toHant = lang === 'zh-Hans' && script === 'traditional';
  const convert = useHongKong(toHant);
  const base = valueOf(useDictionary());
  const dictionary = useMemo(() => {
    if (!base) {
      return null;
    }
    const extra = [...WORDS.values()]
      .filter((ref) => ref.lang === lang)
      .map((ref) => entryOf(ref.word));
    if (lang === 'zh-HK') {
      for (const [word, jyutping, gloss] of colloquial) {
        if (!base.first(word)?.jyutping && !extra.some((e) => e.traditional === word)) {
          extra.push({ ...entryOf({ word, jyutping, gloss }), frequency: 1 });
        }
      }
    }
    return new OverlayDictionary(base, extra);
  }, [base, lang]);
  return useMemo(
    () => ({
      lang,
      display: convert ?? same,
      written: (word: CourseWord) =>
        toHant ? (word.traditional ?? (convert ?? same)(word.word)) : word.word,
      markup: lang === 'zh-HK' ? 'zh-HK' : toHant ? 'zh-Hant' : 'zh-Hans',
      kind: lang === 'zh-HK' ? 'jyutping' : 'pinyin',
      voice: lang === 'zh-HK' ? 'cantonese' : 'mandarin',
      dictionary,
    }),
    [lang, convert, toHant, dictionary],
  );
}

export function useStoryLanguage(original: LessonLang): LessonLang {
  const track = useSettings((s) => s.track);
  return track === 'both' ? original : track === 'cantonese' ? 'zh-HK' : 'zh-Hans';
}
