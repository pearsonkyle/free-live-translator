import { TONE_SETS } from '../speak/toneDrills';
import type { PromptOptions } from '../../ai/prompt';

/** Conversation practice needs the previous exchange but no navigation or writes. */
export function practicePrompt(question: string, { track, script, locale }: PromptOptions) {
  if (
    /\b(?:open|navigate|save|add|quiz|start|flashcards?|notes?|page|exercise|activity)\b|打开|打開|存到|保存|笔记|筆記|测验|測驗/i.test(
      question,
    )
  )
    return;
  const spoken =
    /\b(?:ask me|tell me|say (?:that|it|this|the opposite)|talk to me|respond|reply|chat with me) in (?:chinese|mandarin|cantonese)\b|\bhow (?:do|would|can) (?:you|i|we) say\b|用(?:中文|普通话|普通話|粤语|粵語|廣東話)(?:問我|问我|跟我|和我|說|说)|怎[么麼]用(?:中文|普通话|普通話|粤语|粵語)/iu.test(
      question,
    );
  const cantonese =
    /\b(?:jyutping|cantonese)\b|粤语|粵語|廣東話|广东话/i.test(question) ||
    (track === 'cantonese' && !/\bmandarin\b|普通话|普通話/i.test(question));
  if (!spoken && !(cantonese && /\bjyutping\b|粵拼|粤拼/iu.test(question))) return;
  const reply =
    locale === 'en'
      ? 'English'
      : locale === 'zh-Hant'
        ? 'Traditional Chinese'
        : 'Simplified Chinese';
  const asking = /\bask me in|問我|问我/iu.test(question);
  if (!cantonese) {
    const task = asking
      ? 'Turn the requested question into a direct question in Chinese. Use a question word for the missing information. Do not guess an answer. End with ？'
      : 'Write the requested sentence in Chinese. Reuse the full name from the previous turn when asked. Keep the same speaker. For an opposite meaning, change affirmative to negative or negative to affirmative.';
    return (
      task +
      ' Use ' +
      script +
      ' Chinese characters first. Put tone-marked pinyin on the next line. No explanation.'
    );
  }
  const words = new Set(question.toLowerCase().match(/[a-z]{4,}/g));
  const examples = TONE_SETS.find((set) => set.id === 'cantonesePairs')?.items ?? [];
  const ranked = examples
    .map((item) => ({
      item,
      score: (item.gloss.match(/[a-z]{4,}/g) ?? []).filter((word) => words.has(word)).length,
    }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0]?.score ?? 0;
  const reference = ranked
    .filter(({ score }) => score === best)
    .map(({ item }) => item.gloss + ' = ' + item.text + ' (' + item.readings.join(' ') + ')')
    .join('\n');
  return `Answer in spoken Cantonese. Give one phrase in Traditional Chinese with numbered Jyutping. Use the course wording exactly when it applies. If needed, explain briefly in ${reply}. Do not invent examples.\nCourse phrases\n${reference}`;
}
