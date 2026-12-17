import { practicePrompt } from '../../src/features/assistant/practicePrompt';
import { writeFile } from 'node:fs/promises';
import { it, expect } from 'vitest';
import { ServerProvider } from '../../src/ai/client';
import { runTurn } from '../../src/ai/conversation';
import { systemPrompt, withState } from '../../src/ai/prompt';
import { toolDefinitions } from '../../src/ai/toolspec';
import type { ToolContext } from '../../src/ai/tools';
import type { ChatMessage } from '../../src/ai/types';
import { translationRequest } from '../../src/ai/translationRequest';
import { LearnDatabase } from '../../src/data/db';
import { fileContentStore } from '../../mcp/fileContent';

const pairs = [
  [
    'mandarin',
    'I have a cat called 小雪. Ask me in Mandarin how old my cat is.',
    /几岁|多大|年纪/u,
    'She is three. Say that in Mandarin using her name.',
    /小雪.{0,10}[三3]岁/u,
  ],
  [
    'mandarin',
    'Explain the difference between 买 and 卖 in English.',
    /buy/i,
    'Which of those means sell? Give that character and its pinyin.',
    /卖.{0,30}(?:mài|mai4)/iu,
  ],
  [
    'cantonese',
    'How do I say thank you for a service in Cantonese? Include Jyutping.',
    /唔該.{0,30}m4\s*goi1/iu,
    'What if someone gives me a gift instead? Include Jyutping again.',
    /多謝.{0,30}do1\s*ze6/iu,
  ],
  [
    'mandarin',
    'Translate into English: 我没有买明天的票。',
    /(?:did not|didn.t|haven.t|have not).*?(?:buy|bought).*?(?:tomorrow|ticket)/iu,
    'Now say the opposite in Chinese, keeping the same day.',
    /我.{0,4}买.{0,3}明天.{0,2}票/u,
  ],
] as const;
const url = process.env['WEBSITE_BASELINE_URL'];
const out = process.env['WEBSITE_BASELINE_OUT'];
it.skipIf(!url)(
  'probes multi-turn tutoring in an isolated learner profile',
  async () => {
    if (!url || !out) throw new Error('Missing tutor evaluation URL or folder');
    const provider = new ServerProvider({
      baseUrl: url,
      model: process.env['WEBSITE_MODEL'] ?? 'local',
      extraBody: { chat_template_kwargs: { enable_thinking: false }, seed: 42 },
    });
    const rows = [];
    const dictionary = await fileContentStore('public/content').dictionary();
    for (const [track, first, a, second, b] of pairs) {
      const database = new LearnDatabase('mo-tutor-' + String(Math.random()));
      try {
        const script = track === 'mandarin' ? 'simplified' : 'traditional';
        const ctx: ToolContext = {
          database,
          dictionary: () => Promise.resolve(dictionary),
          settings: () => ({ track, script }),
          now: () => Date.UTC(2026, 11, 12),
          navigate: () => {},
          currentPath: () => '/learn',
          source: 'assistant',
        };
        const history: ChatMessage[] = [];
        for (const [question, pattern] of [
          [first, a],
          [second, b],
        ] as const) {
          const translation = translationRequest(question);
          const practice = translation
            ? undefined
            : practicePrompt(question, { locale: 'en', track, script, place: 'app' });
          const started = performance.now();
          const turn = await runTurn({
            provider,
            ctx,
            temperature: 0,
            system:
              translation?.system ??
              practice ??
              systemPrompt({ place: 'app', locale: 'en', track, script }),
            history: translation
              ? [{ role: 'user', content: translation.source }]
              : [
                  ...history,
                  {
                    role: 'user',
                    content: practice ? question : withState(question, '- Page: /learn'),
                  },
                ],
            tools: translation || practice ? [] : toolDefinitions('app', ['make_playground']),
            context: 8192,
          });
          history.push({ role: 'user', content: question }, ...turn.added);
          const text = turn.reply.normalize('NFC').replace(/[*_\n]/g, ' ');
          const pass =
            pattern.test(text) &&
            (!question.includes('difference') || /sell/i.test(text)) &&
            (!question.startsWith('Translate') ||
              (/ticket/i.test(text) && /tomorrow/i.test(text))) &&
            (!question.startsWith('Now say') || !/[没不]/u.test(text)) &&
            !turn.fallback &&
            turn.rounds < 5;
          rows.push({
            question,
            answer: turn.reply,
            pass,
            rounds: turn.rounds,
            ms: Math.round(performance.now() - started),
          });
        }
      } finally {
        await database.delete();
      }
    }
    expect(rows).toHaveLength(8);
    await writeFile(
      out + '/tutor.json',
      JSON.stringify({ passed: rows.filter((r) => r.pass).length, rows }, null, 2),
    );
  },
  900000,
);
