import type { ChatMessage } from '../../ai/types';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { plainGloss } from '../../engines/lesson/placement';
import { markedWord } from '../../engines/romanise/pinyin';

/** Only use the learner's own recent terms. Discard unrelated turns and tool output. */
export function recentPair(question: string, history: readonly ChatMessage[]) {
  const match =
    /^which (?:one|word|character|of (?:these|those)(?: two)?(?: words| characters)?) means ["“‘']?([a-z][a-z -]{0,35})["”’']?\?(?:\s*(?:give|include|show|with|just|only) (?:(?:just|only|that|the|its|and|with|word|character|chinese) ){0,8}pinyin[.!]?)?$/iu.exec(
      question.trim(),
    );
  if (!match?.[1]) return;
  const terms = new Set<string>();
  let turns = 0;
  for (let i = history.length - 1; i >= 0 && turns < 2; i--) {
    const message = history[i];
    if (message?.role !== 'user') continue;
    if (message.attachments?.length) return;
    const found = message.content.match(/\p{Script=Han}+/gu) ?? [];
    if (!found.length || found.some((t) => t.length > 6)) return;
    turns++;
    for (const term of found) terms.add(term);
    if (terms.size > 2) return;
    if (terms.size === 2) return { words: [...terms], meaning: match[1], question };
  }
}

function normalizedMeaning(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/^(?:a|an|the|to) /, '');
}

export function wordChoice(
  { question, words, meaning }: NonNullable<ReturnType<typeof recentPair>>,
  dictionary: Dictionary,
) {
  let matches = 0;
  const options = [];
  for (const word of words) {
    const entries = dictionary.lookup(word);
    const rows = new Map<string, Set<string>>();
    for (const entry of entries) {
      const pinyin = markedWord(entry.pinyin).toLowerCase();
      for (const d of entry.definitions) {
        const gloss = plainGloss([d]);
        if (!gloss || /[\p{Script=Han}[\]]|^surname\b/iu.test(gloss)) continue;
        const defs = rows.get(pinyin) ?? new Set<string>();
        defs.add(gloss);
        rows.set(pinyin, defs);
      }
    }
    if (rows.size !== 1) return;
    for (const [pinyin, defs] of rows) {
      const shown = [...defs].slice(0, 4);
      if (
        shown.some((def) =>
          def.split(';').some((gloss) => normalizedMeaning(gloss) === normalizedMeaning(meaning)),
        )
      )
        matches++;
      options.push(word + ' (' + pinyin + ') = ' + shown.join(' / '));
    }
  }
  if (matches !== 1 || options.length !== 2) return;
  return {
    system:
      'Select the word matching the requested meaning from these dictionary entries. Reply only with the Chinese word and its pinyin in parentheses. If neither matches, say so.\n' +
      options.join('\n'),
    history: [{ role: 'user' as const, content: question }],
  };
}
