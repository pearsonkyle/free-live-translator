import { chunkTimed } from '../../../engines/media/chunk';
import type { LessonLang } from '../../../content/course';
import type { MediaRow } from '../../../data/db';
import { parseCues } from '../../../engines/media/cues';
import { looksCantonese } from '../../../mt/normalize';
import type { Heard } from './recogniseFile';

/** Maximum study recording length on every device. */
export const LIMIT_MINUTES = 5;

/** Strong Cantonese signals take priority over a learner’s default reading track. */
export function mediaLang(track: string, texts: readonly string[]): LessonLang {
  if (track === 'cantonese') {
    return 'zh-HK';
  }
  const chinese = texts.filter((text) => /\p{Script=Han}/u.test(text));
  const cantonese = chinese.filter((text) => looksCantonese(text)).length;
  return cantonese * 5 >= chinese.length && cantonese > 0 ? 'zh-HK' : 'zh-Hans';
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

/** Lines from what the recogniser heard: keep either side of a conversation. */
export function linesFromHeard(heard: readonly Heard[]): MediaLine[] {
  return heard
    .map((one) => ({ ...one, text: one.text.trim() }))
    .filter((one) => /[\p{Script=Han}a-z]/iu.test(one.text))
    .map((one) => ({ start: one.start, end: one.end, text: one.text, translation: '' }));
}

/** A file's name without its folder or extension, for the list. */
export function mediaName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  return base.replace(/\.[^.]+$/, '') || base;
}

export const MAX_BYTES = 100_000_000;
export const MAX_SUBTITLE_BYTES = 1_000_000;

/** The player always expects Chinese first, including for English recordings. */
export function bilingual(line: MediaLine, translation: string): MediaLine {
  if (!translation || line.translation) return line;
  return /\p{Script=Han}/u.test(line.text)
    ? { ...line, translation }
    : { ...line, text: translation, translation: line.text };
}

/** Keep every cue intact. Group short recordings into fewer scenes. */
export function studyParts(lines: readonly MediaLine[]): MediaLine[][] {
  // Preserve bookmarks for recordings made before the five-minute limit.
  if (lines.some((line) => line.end - (lines[0]?.start ?? 0) > LIMIT_MINUTES * 60))
    return chunkTimed(lines);
  const count = Math.min(10, Math.ceil(lines.length / 2), Math.max(5, Math.ceil(lines.length / 6)));
  return Array.from({ length: count }, (_, i) =>
    lines.slice(
      Math.round((i * lines.length) / count),
      Math.round(((i + 1) * lines.length) / count),
    ),
  );
}
