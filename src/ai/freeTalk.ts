import type { Dictionary } from '../engines/dictionary/dictionary';
import { segment } from '../engines/dictionary/segment';
import type { WordEntry } from '../engines/dictionary/types';
import { notWords } from './facts';

/**
 * Free conversation with the learner's own model. The model writes only
 * Chinese and an English line; readings, meanings and which words are new
 * come from the dictionary, so it cannot teach a wrong reading here.
 */

export const TOPICS = ['free', 'food', 'family', 'weekend', 'shopping', 'travel'] as const;
export type Topic = (typeof TOPICS)[number];

const TOPIC_TEXT: Record<Topic, string> = {
  free: 'anything the learner likes',
  food: 'food and drink',
  family: 'family',
  weekend: 'plans for the weekend',
  shopping: 'shopping',
  travel: 'travel',
};

/** At most this many known words go into the prompt, most frequent first. */
const MAX_LISTED = 160;

export function freeTalkPrompt(options: {
  knownWords: readonly string[];
  script: 'simplified' | 'traditional';
  topic: Topic;
}): string {
  const listed = options.knownWords.slice(0, MAX_LISTED);
  const script = options.script === 'traditional' ? 'Traditional' : 'Simplified';
  return [
    'You are a friendly conversation partner for someone learning Mandarin Chinese.',
    `Talk about ${TOPIC_TEXT[options.topic]}.`,
    `Reply in ${script} Chinese only: one or two very short sentences, then a short question to keep the talk going.`,
    listed.length > 0
      ? `Use mostly these words the learner knows: ${listed.join(' ')}. Use at most one other word per reply.`
      : 'The learner is a beginner: use only the simplest everyday words (HSK 1).',
    'Never write pinyin or explanations.',
    'Then, on a new line, write "EN:" and the English meaning of your reply.',
    'If the learner wrote Chinese with a mistake, add a line "FIX:" with their sentence corrected, and nothing else on it.',
  ].join('\n');
}

export interface FreeReply {
  /** The Chinese to show, read aloud and tap. */
  zh: string;
  /** The model's English for it. */
  en: string;
  /** The learner's last sentence, corrected by the model (checked against the dictionary). */
  fix: string;
}

const HAN = /\p{Script=Han}/u;
/** Readings a model adds anyway, e.g. 你好 (nǐ hǎo), are dropped: the app shows its own. */
const BRACKETED_LATIN = /\s*[(（][^()（）\p{Script=Han}]*[)）]/gu;

function clean(line: string): string {
  return line
    .replace(/[*_`#>]/g, '')
    .replace(BRACKETED_LATIN, '')
    .trim();
}

export function parseFreeReply(text: string, dictionary: Dictionary | null): FreeReply {
  const zh: string[] = [];
  let en = '';
  let fix = '';
  for (const raw of text.replace(/<think>[\s\S]*?<\/think>/g, '').split('\n')) {
    const line = raw.trim();
    const label = /^\W*(EN|English|FIX|Fix|Correction)\s*[:：]\s*/i.exec(line);
    if (label) {
      const value = clean(line.slice(label[0].length));
      if (/^(en|english)$/i.test(label[1] ?? '')) {
        en = en ? `${en} ${value}` : value;
      } else if (HAN.test(value)) {
        fix = value;
      }
    } else if (HAN.test(line)) {
      zh.push(clean(line));
    }
  }
  // A correction with Chinese the dictionary does not know is not shown.
  if (fix && dictionary && notWords(fix, dictionary).length > 0) {
    fix = '';
  }
  return { zh: zh.join(' '), en, fix };
}

export interface NewWord {
  word: string;
  entry: WordEntry;
}

/** Words in a reply that the learner does not know yet, from the dictionary. */
export function newWords(
  text: string,
  dictionary: Dictionary,
  known: ReadonlySet<string>,
): NewWord[] {
  const out = new Map<string, NewWord>();
  for (const token of segment(text, dictionary)) {
    if (token.han && token.entry && !known.has(token.text) && !out.has(token.text)) {
      out.set(token.text, { word: token.text, entry: token.entry });
    }
  }
  return [...out.values()];
}
