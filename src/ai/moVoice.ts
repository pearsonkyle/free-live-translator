import mandarin from '../../content/clips/takes.json';
import lore from '../../content/course/stories-cast.json';
import lines from './moLines.json';
import type { FreeReply } from './freeTalk';
type Line = keyof typeof lines;
type Script = 'simplified' | 'traditional';

// Whole utterances only. Never turn a longer question into a canned answer.
const cues: Partial<Record<Line, string[]>> = {
  hello: ['你好', '您好', '嗨', '早上好', 'hello', 'hi'],
  fine: ['你好吗', '你好嗎', '你怎么样', '你怎麼樣', 'how are you'],
  thanks: ['谢谢', '謝謝', '谢谢你', '謝謝你', '多谢', '多謝', 'thanks', 'thank you'],
  bye: ['再见', '再見', '拜拜', 'goodbye', 'bye'],
  name: ['你叫什么名字', '你叫什麼名字', '你叫什么', '你叫什麼', 'what is your name'],
  home: ['你小时候住在哪里', '你小時候住在哪裡', '你小时候住在哪儿', '你小時候住在哪兒'],
  cat: ['你是谁', '你是誰', '你是猫吗', '你是貓嗎', 'who are you'],
  food: ['你喜欢吃什么', '你喜歡吃什麼', '你爱吃什么', '你愛吃什麼', 'what do you like to eat'],
  fish: ['你喜欢吃鱼吗', '你喜歡吃魚嗎', '你爱吃鱼吗', '你愛吃魚嗎'],
  color: ['你喜欢什么颜色', '你喜歡什麼顏色'],
  count: ['教我数数', '教我數數', '从一数到五', '從一數到五', 'count to five'],
  sum: ['一加一等于几', '一加一等於幾', '一加一等于多少', '一加一等於多少', '1+1', '1+1='],
  job: ['你教什么', '你教什麼', 'what do you teach'],
};

export function moGreeting(topic: Line, script: Script): FreeReply {
  const [simple = '', traditional = '', en = ''] = lines[topic];
  return { zh: script === 'traditional' ? traditional : simple, en, fix: '' };
}

export function moResponse(text: string, script: Script): FreeReply | null {
  const cue = text
    .trim()
    .toLowerCase()
    .replace(/^小墨[，,！!\s]+/u, '')
    .replace(/[。.!！?？]+$/u, '')
    .trim();
  for (const key of Object.keys(cues) as Line[]) {
    if (cues[key]?.includes(cue)) return moGreeting(key, script);
  }
  return null;
}

// The same sentence always uses Mo's existing take. No fuzzy matching:
// changing even one syllable can change the meaning or tone.
const takes = new Map(Object.entries(mandarin.mo));
const story = lore.stories.find((s) => s.character.id === 'mo');
story?.lines.forEach((line, i) => {
  takes.set(line.zh, story.id + '-' + String(i));
});
for (const [id, [simple, traditional]] of Object.entries(lines)) {
  for (const text of [simple, traditional]) if (text) takes.set(text, 'chat-mo-' + id);
}
export function moRecording(text: string): string | undefined {
  const file = takes.get(text.trim());
  return file ? import.meta.env.BASE_URL + 'scenes/audio/' + file + '.mp3' : undefined;
}
