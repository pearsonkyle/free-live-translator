/**
 * Plain text from a file the learner opens in the Reader: .txt as it is,
 * .srt and .vtt subtitles as their lines without numbers, timings and tags.
 */

const TIMING = /-->/;
const CUE_NUMBER = /^\d+$/;
const TAGS = /<[^>]*>|\{\\[^}]*\}/g;

export function isSubtitle(name: string): boolean {
  return /\.(srt|vtt)$/i.test(name);
}

/** Subtitle cues to lines of text, one per cue, without repeats of the line before. */
export function subtitleText(content: string): string {
  const lines: string[] = [];
  let header = content.trimStart().startsWith('WEBVTT');
  let skipBlock = false;
  for (const raw of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '') {
      header = false;
      skipBlock = false;
      continue;
    }
    if (header || skipBlock) {
      continue;
    }
    if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
      skipBlock = true;
      continue;
    }
    if (CUE_NUMBER.test(line) || TIMING.test(line)) {
      continue;
    }
    const text = line.replace(TAGS, '').trim();
    if (text !== '' && text !== lines[lines.length - 1]) {
      lines.push(text);
    }
  }
  return lines.join('\n');
}

export function textOfFile(name: string, content: string): string {
  const text = isSubtitle(name) ? subtitleText(content) : content.replace(/^\uFEFF/, '');
  return text.replace(/\r\n/g, '\n').trim();
}
