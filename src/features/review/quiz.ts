import type { Settings } from '../../app/settings';
import type { CardFace, SavedWordRow } from '../../data/db';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { shuffled } from '../../engines/lesson/random';
import { glosses } from '../words/gloss';
import { cardInfo, type CardInfo } from './cardInfo';
import { hskWords, SURVIVAL } from './decks';

export interface ReviewQuiz {
  options: string[];
  correct: string;
  chinese: boolean;
}

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/gu, '')
    .replace(/^(?:to |the |a |an )/u, '')
    .trim();
// Short prompts for high-frequency particles with long dictionary notes.
const hints: Readonly<Record<string, [string, RegExp, string]>> = {
  了: ['le', /completed action/i, 'marks a completed action or a change'],
  的: ['de', /possessive particle/i, 'marks possession or description'],
  吗: ['ma', /question particle/i, 'turns a statement into a yes-or-no question'],
  呢: ['ne', /previously asked question/i, 'asks “what about …?”'],
  吧: ['ba', /suggestion/i, 'makes a suggestion or softens a request'],
  着: ['zhe', /ongoing state/i, 'marks a continuing state'],
  们: ['men', /plural marker/i, 'marks a group of people'],
  第: ['dì', /ordinal number/i, 'marks an ordinal number, like “first”'],
  子: ['zi', /noun suffix/i, 'noun suffix'],
  过: ['guo', /experienced action marker/i, 'marks a past experience'],
  被: ['bèi', /passive voice/i, 'marks the passive voice'],
};
const meanings = (info: CardInfo) =>
  glosses(info.meanings)
    .filter((m) => !/^CL:|variant of |^see /iu.test(m))
    .map((m) =>
      m
        .replace(/\s*\(CL:[^)]*\)/giu, '')
        .replace(/^\(([^()]+)\)$/u, '$1')
        .replace(/, as in .*$/iu, '')
        .trim(),
    )
    .filter(Boolean);

function prompt(info: CardInfo, gloss: string[]) {
  const hint = info.lang === 'zh-Hans' ? hints[info.key] : undefined;
  if (hint && hint[0] === info.romanisation && info.meanings.some((m) => hint[1].test(m)))
    return hint[2];
  return gloss.find((m) => m.length <= 68 && /[a-z]/iu.test(m) && !/[\p{Script=Han}[\]]/u.test(m));
}
function category(meaning: string) {
  if (
    /^marks |^asks |^makes a suggestion|^turns a statement|marker|particle|suffix|prefix|auxiliary|used (?:to|for)|grammatical/iu.test(
      meaning,
    )
  )
    return 'grammar';
  if (/^to /iu.test(meaning)) return 'verb';
  if (/^(?:I|me|she|it|he|we|they|you|us|who|what|this|that)\b/iu.test(meaning)) return 'pronoun';
  return 'other';
}

/** Prefer competing words of the same length and level. Reject shared glosses,
 * alternate spellings, and homophones that a listener cannot distinguish. */
export function reviewQuiz(
  info: CardInfo,
  face: CardFace,
  dictionary: Dictionary | null,
  saved: ReadonlyMap<string, SavedWordRow> | undefined,
  script: Settings['script'],
  seed: string,
): ReviewQuiz | null {
  if (face === 'write' || face === 'speak' || !meanings(info).length) return null;
  const chinese = face !== 'recognise';
  const pool = new Set<string>();
  for (const row of saved?.values() ?? [])
    if (row.lang === info.lang && row.id !== info.key && row.gloss) pool.add(row.id);
  if (info.lang === 'zh-HK') for (const word of SURVIVAL) pool.add(word.key);
  if (dictionary && info.lang !== 'zh-HK')
    for (const level of new Set([info.hsk || 1, 1, 2, 3])) {
      for (const word of hskWords(dictionary, level)) pool.add(word);
      if (pool.size >= 48) break;
    }
  pool.delete(info.key);
  const english = prompt(info, meanings(info));
  const correct = chinese ? info.written : english;
  if (!correct) return null;
  const options = [correct];
  const used = new Set(meanings(info).map(normal));
  const forms = new Set([info.written, info.other]);
  const candidates = shuffled([...pool], seed);
  const length = info.key.length;
  const rank = (word: string) =>
    Math.abs(length - word.length) * 2 -
    (Array.from(word).some((c) => info.key.includes(c)) ? 1 : 0);
  candidates.sort((a, b) => rank(a) - rank(b));
  const kind = category(english ?? '');
  const compare = candidates.slice(0, 64).map((word) => {
    const other = cardInfo(word, info.lang, dictionary, saved?.get(word), script);
    const gloss = meanings(other);
    return { other, gloss, english: prompt(other, gloss) };
  });
  const cost = (m: string) => Number(category(m) !== kind);
  compare.sort((a, b) => cost(a.english ?? '') - cost(b.english ?? ''));
  for (const { other, gloss, english: meaning } of compare) {
    if (
      !meaning ||
      !gloss[0] ||
      forms.has(other.written) ||
      (forms.has(other.other) && other.other !== '') ||
      gloss.some((m) => used.has(normal(m)))
    )
      continue;
    if (
      face === 'listen' &&
      (!other.romanisation || other.romanisation.toLowerCase() === info.romanisation.toLowerCase())
    )
      continue;
    const label = chinese ? other.written : meaning;
    if (options.includes(label)) continue;
    options.push(label);
    forms.add(other.written);
    gloss.forEach((m) => used.add(normal(m)));
    if (options.length === 4) break;
  }
  return options.length < 3
    ? null
    : { correct, options: shuffled(options, seed + '-answers'), chinese };
}
