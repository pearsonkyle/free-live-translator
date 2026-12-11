/**
 * Timed lines from .srt and .vtt subtitles. A cue with Chinese and English
 * lines (bilingual subtitles) gives both the line and its translation.
 */

export interface Cue {
  /** Seconds. */
  start: number;
  end: number;
  text: string;
  /** The English of a bilingual cue, else ''. */
  translation: string;
}

const TIMING =
  /^\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
const TAGS = /<[^>]*>|\{\\[^}]*\}/g;
const HAN = /\p{Script=Han}/u;

/** "01:02:03,450", "02:03.450" → seconds, or null. */
export function parseTime(value: string): number | null {
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const [, hours = '0', minutes = '0', seconds = '0', fraction = '0'] = match;
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(fraction.padEnd(3, '0')) / 1000
  );
}

/** Lines of one cue joined: no space between Chinese characters, one elsewhere. */
function joinLines(lines: readonly string[]): string {
  let out = '';
  for (const line of lines) {
    if (out === '') {
      out = line;
    } else if (HAN.test(out.slice(-1)) && HAN.test(line.slice(0, 1))) {
      out += line;
    } else {
      out += ` ${line}`;
    }
  }
  return out;
}

export function parseCues(content: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split('\n');
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at < 0) {
      continue; // the WEBVTT header, NOTE, STYLE and REGION blocks
    }
    const timing = TIMING.exec(lines[at] ?? '');
    const start = parseTime(timing?.[1] ?? '');
    const end = parseTime(timing?.[2] ?? '');
    if (start === null || end === null || end < start) {
      continue;
    }
    const texts = lines
      .slice(at + 1)
      .map((line) => line.replace(TAGS, '').trim())
      .filter((line) => line !== '');
    const chinese = texts.filter((line) => HAN.test(line));
    const other = texts.filter((line) => !HAN.test(line));
    const text = joinLines(chinese.length > 0 ? chinese : other);
    if (text === '') {
      continue;
    }
    cues.push({ start, end, text, translation: chinese.length > 0 ? joinLines(other) : '' });
  }
  return cues.sort((a, b) => a.start - b.start);
}
