import type { LessonLang } from '../../../content/course';
import type { MediaRow } from '../../../data/db';
import { parseCues } from '../../../engines/media/cues';
import { looksCantonese } from '../../../mt/normalize';
import type { Heard } from './recogniseFile';

/** Longest file transcribed here, in minutes: phones have less memory. */
export const LIMIT_MINUTES = { small: 20, large: 60 } as const;

/** The language of a transcript: the learner's track, or the text itself when they learn both. */
export function mediaLang(track: string, texts: readonly string[]): LessonLang {
  if (track === 'cantonese') {
    return 'zh-HK';
  }
  if (track === 'mandarin') {
    return 'zh-Hans';
  }
  const cantonese = texts.filter((text) => looksCantonese(text)).length;
  return cantonese * 5 >= texts.length && cantonese > 0 ? 'zh-HK' : 'zh-Hans';
}

export type MediaLine = MediaRow['lines'][number];

/** Lines from timed subtitles. */
export function linesFromSubtitles(content: string): MediaLine[] {
  return parseCues(content).map((cue) => ({
    start: cue.start,
    end: cue.end,
    text: cue.text,
    translation: cue.translation,
  }));
}

/** Lines from what the recogniser heard: Chinese only, without empty ones. */
export function linesFromHeard(heard: readonly Heard[]): MediaLine[] {
  return heard
    .map((one) => ({ ...one, text: one.text.trim() }))
    .filter((one) => /\p{Script=Han}/u.test(one.text))
    .map((one) => ({ start: one.start, end: one.end, text: one.text, translation: '' }));
}

/** A file's name without its folder or extension, for the list. */
export function mediaName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  return base.replace(/\.[^.]+$/, '') || base;
}
