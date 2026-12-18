import type { LessonLang } from '../../../content/course';
import { SCENE_CLIPS } from '../clipData';
import { bilingual, type MediaLine } from './importMedia';

const library = SCENE_CLIPS.flatMap((clip) =>
  clip.lines.map(({ zh, en }) => ({ zh, en, lang: clip.lang })),
);
const key = (s: string) =>
  s
    .trim()
    .replace(/[.?!。？！]+$/u, '')
    .toLowerCase();

/** Reuse a unique full sentence. Preserve user translations and avoid short,
 * ambiguous fragments or translating into a different Chinese variety. */
export function fromLibrary(line: MediaLine, lang: LessonLang): MediaLine {
  if (line.translation) return line;
  const text = key(line.text);
  const han = /\p{Script=Han}/u.test(text);
  if (text.length < (han ? 4 : 12)) return line;
  const alternatives = new Set(
    library
      .filter((pair) => pair.lang === lang && key(han ? pair.zh : pair.en) === text)
      .map((pair) => (han ? pair.en : pair.zh)),
  );
  const [match] = alternatives;
  return match && alternatives.size === 1 ? bilingual(line, match) : line;
}

/** Similar lines are suggestions only. A single word can reverse a meaning. */
export function nearbyLine(heard: string, lang: LessonLang) {
  const text = key(heard);
  if (text.length < 6) return undefined;
  const matches = library.filter((pair) => {
    if (pair.lang !== lang) return false;
    const candidate = key(pair.zh);
    if (candidate.length !== text.length || candidate === text) return false;
    let differences = 0;
    for (let i = 0; i < text.length; i++) if (text[i] !== candidate[i]) differences++;
    return differences <= Math.min(2, Math.floor(text.length / 3));
  });
  return matches.length === 1 ? matches[0] : undefined;
}
