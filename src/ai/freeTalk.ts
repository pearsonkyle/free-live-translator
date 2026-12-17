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
    'You are 小墨 (Mo), a friendly cat who teaches counting. You grew up behind a fish shop and love eating fish. Speak as 我. No role labels or narration.',
    `Talk about ${TOPIC_TEXT[options.topic]}. Answer the learner’s latest question directly. Ask one short follow-up.`,
    `First line: one or two very short sentences in ${script} Chinese. Never write pinyin or explanations.`,
    'Second line: EN: followed by the English translation of your first line.',
    'Only for a grammar mistake, add FIX: followed by the corrected learner sentence. Otherwise omit this line.',
    listed.length > 0
      ? `Use mostly these words the learner knows: ${listed.join(' ')}. Use at most one other word per reply.`
      : 'The learner is a beginner: use only the simplest everyday words (HSK 1).',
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

// A local opening lets the learner take the first turn without a cold model run.
const greetings: Record<Topic, [string, string, string]> = {
  free: [
    '你好，我是小墨！你叫什么名字？',
    '你好，我是小墨！你叫什麼名字？',
    'Hi, I’m Mo! What’s your name?',
  ],
  food: [
    '我爱吃鱼。你喜欢吃什么？',
    '我愛吃魚。你喜歡吃什麼？',
    'I love eating fish. What do you like to eat?',
  ],
  family: ['你家有几口人？', '你家有幾口人？', 'How many people are in your family?'],
  weekend: ['周末你想做什么？', '週末你想做什麼？', 'What do you want to do this weekend?'],
  shopping: [
    '我想买一条鱼。你想买什么？',
    '我想買一條魚。你想買什麼？',
    'I want to buy a fish. What do you want to buy?',
  ],
  travel: ['你想去哪儿玩？', '你想去哪兒玩？', 'Where would you like to go for fun?'],
};

export function moGreeting(topic: Topic, script: 'simplified' | 'traditional'): FreeReply {
  const [simplified, traditional, en] = greetings[topic];
  return { zh: script === 'traditional' ? traditional : simplified, en, fix: '' };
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

export function parseFreeReply(
  text: string,
  dictionary: Dictionary | null,
  learner?: string,
): FreeReply {
  const zh: string[] = [];
  let en = '';
  let fix = '';
  for (const raw of text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/([^\n])(?=(?:EN|English|FIX|Correction)\s*[:：])/gi, '$1\n')
    .split('\n')) {
    const line = raw.trim().replace(/^(?:小墨|Mo|ZH|Chinese|中文)\s*[:：]\s*/iu, '');
    const label = /^[*_#>\s-]*(EN|English|FIX|Fix|Correction)\s*[:：]\s*/i.exec(line);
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
  if (fix && learner !== undefined) {
    const han = (v: string): string[] => v.match(/\p{Script=Han}/gu) ?? [];
    const original = han(learner);
    const changed = han(fix);
    const common = new Set(original.filter((char) => changed.includes(char)));
    if (
      !dictionary ||
      !common.size ||
      original.join('') === changed.join('') ||
      common.size < new Set(changed).size / 2 ||
      /没问题|沒問題|没有错误|沒有錯誤|是正确的|是正確的|不需要|无需|無需/u.test(fix)
    )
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
  for (const token of segment(text.replaceAll('小墨', ' '), dictionary)) {
    if (token.han && token.entry && !known.has(token.text) && !out.has(token.text)) {
      out.set(token.text, { word: token.text, entry: token.entry });
    }
  }
  return [...out.values()];
}
