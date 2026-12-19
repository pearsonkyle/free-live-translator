import { writeFile } from 'node:fs/promises';
import { it, expect } from 'vitest';
import { ServerProvider } from '../../src/ai/client';
import { runTurn } from '../../src/ai/conversation';
import { systemPrompt, withState } from '../../src/ai/prompt';
import { toolDefinitions } from '../../src/ai/toolspec';
import type { ToolContext } from '../../src/ai/tools';
import type { ChatMessage } from '../../src/ai/types';
import { LearnDatabase } from '../../src/data/db';
import { fixtureNoteIds } from './fixtureNoteIds';
import { fileContentStore } from '../../mcp/fileContent';
import { recentPair, wordChoice } from '../../src/features/assistant/wordChoice';

const pairs = [
  ['火车', '飞机', 'airplane', '飞机', 'fēijī'],
  ['桌子', '椅子', 'table', '桌子', 'zhuōzi'],
  ['金星', '土星', 'Saturn', '土星', 'tǔxīng'],
  ['树', '书', 'tree', '树', 'shù'],
  ['花', '雪', 'snow', '雪', 'xuě'],
  ['星', '山', 'star', '星', 'xīng'],
  ['船', '风', 'boat', '船', 'chuán'],
  ['月亮', '太阳', 'sun', '太阳', 'tàiyang'],
] as const;

const url = process.env['MO_CHOICE_URL'];
it.skipIf(!url)(
  'compares ordinary follow-ups with dictionary context',
  async () => {
    const out = process.env['WEBSITE_BASELINE_OUT'];
    if (!url || !out) throw Error('Missing evaluation output folder');
    const provider = new ServerProvider({
      baseUrl: url,
      model: process.env['WEBSITE_MODEL'] ?? 'local',
      extraBody: { chat_template_kwargs: { enable_thinking: false }, seed: 42 },
    });
    const dictionary = await fileContentStore('public/content').dictionary();
    const database = new LearnDatabase('choice-' + String(Math.random()));
    const noteSuffix = fixtureNoteIds();
    const ctx: ToolContext = {
      database,
      dictionary: () => Promise.resolve(dictionary),
      settings: () => ({ track: 'mandarin', script: 'simplified' }),
      now: () => 0,
      noteSuffix,
      navigate: () => {},
      currentPath: () => '/learn',
      source: 'assistant',
    };
    const rows: {
      question: string;
      focused: boolean;
      pass: boolean;
      answer: string;
      ms: number;
      rounds: number;
    }[] = [];
    try {
      for (const [a, b, gloss, word, reading] of pairs) {
        const question = 'Which of those words means ' + gloss + '? Give only the word and pinyin.';
        const history: ChatMessage[] = [
          { role: 'user', content: 'I am studying ' + a + ' and ' + b + '.' },
          { role: 'assistant', content: 'Let’s practice those two words.' },
        ];
        const terms = recentPair(question, history);
        const focus = terms && wordChoice(terms, dictionary);
        expect(focus).toBeDefined();
        if (!focus) throw Error(a + b);
        const normal = {
          system: systemPrompt({
            track: 'mandarin',
            script: 'simplified',
            place: 'app',
            locale: 'en',
          }),
          history: [
            ...history,
            { role: 'user' as const, content: withState(question, '- Page: /learn') },
          ],
          tools: toolDefinitions('app', ['make_playground']),
        };
        for (const focused of rows.length % 4 === 0 ? [false, true] : [true, false]) {
          const start = performance.now();
          const result = await runTurn({
            provider,
            ctx,
            context: 8192,
            temperature: 0,
            ...(focused ? { ...focus, tools: [] } : normal),
          });
          const answer = result.reply
            .normalize('NFC')
            .toLowerCase()
            .replace(/[\s*()（）.。]/gu, '');
          rows.push({
            question,
            focused,
            pass: answer === word + reading && !result.fallback,
            answer: result.reply,
            ms: Math.round(performance.now() - start),
            rounds: result.rounds,
          });
        }
      }
      await writeFile(out + '/choice.json', JSON.stringify(rows, null, 2));
    } finally {
      await database.delete();
    }
  },
  900000,
);
