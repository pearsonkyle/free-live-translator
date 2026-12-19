import {
  practicePrompt,
  practiceTurns,
  practiceReading,
} from '../../src/features/assistant/practicePrompt';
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
import { fixtureNoteIds } from './fixtureNoteIds';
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
    /^(?=.*buy)(?=.*sell)/i,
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
    /^(?=.*ticket)(?=.*tomorrow).*(?:did not|didn.t|haven.t|have not).*?(?:buy|bought).*?(?:tomorrow|ticket)/iu,
    'Now say the opposite in Chinese, keeping the same day.',
    /^(?!.*[没不]).*我.{0,4}买.{0,3}明天.{0,2}票/u,
  ],
] as const;
// Both 去了 and 去过 can describe a visit within the specified week.
const visitedBeijing = /^(?!.*[没不未])(?=.*(?:上周|上个星期|上星期))(?=.*我.*去[了过]?北京)/u;
it('checks the speaker, time and polarity without requiring one aspect marker', () => {
  for (const value of ['我上周去了北京。', '上周我去过北京。', '我上星期去北京了。']) {
    expect(visitedBeijing.test(value)).toBe(true);
  }
  for (const value of [
    '我上周没去北京。',
    '他上周去了北京。',
    '我去年去过北京。',
    '我上周未去北京。',
  ]) {
    expect(visitedBeijing.test(value)).toBe(false);
  }
});

// Separate prompts to check transfer after changing the practice instructions.
const transfer = [
  [
    'mandarin',
    'My cousin is called 阿明. Ask me in Mandarin how old he is.',
    /(?:几岁|多大|年纪).{0,5}[？?]/u,
    'He is twelve years old. Say it in Chinese with his name.',
    /阿明.{0,6}(?:十二|12)岁/u,
  ],
  [
    'mandarin',
    'Translate into English: 她昨天喝了茶。',
    /^(?=.*yesterday)(?=.*she.*(?:drank|had).*tea)/iu,
    'Now say the opposite in Mandarin, keeping the time.',
    /^(?=.*昨天)(?=.*她.*没(?:有)?喝.*茶)/u,
  ],
  [
    'mandarin',
    'Translate into English: 我上周没去北京。',
    /^(?=.*last week)(?=.*\bI.*(?:did not|didn.t).*go.*Beijing)/iu,
    'Now say the opposite in Chinese, keeping the time.',
    visitedBeijing,
  ],
] as const;
type Dialogue = readonly ['mandarin' | 'cantonese', readonly (readonly [string, RegExp])[]];
// Keep the original pairs separate so the historical reports remain comparable.
const dialogues: Dialogue[] = [
  [
    'mandarin',
    [
      [
        'My friend is called 小林. Ask me in Mandarin where my friend lives. Use the name.',
        /小林.{0,5}住.{0,4}(?:哪|什么地方).{0,3}[?？]/u,
      ],
      [
        'She lives in Shanghai. Say that in Mandarin using her name.',
        /^(?!.*[没不])(?=.*小林.{0,4}住.{0,3}上海)/u,
      ],
      [
        'Sorry, I meant Nanjing. Say it in Mandarin with her name and only the correct city.',
        /^(?!.*(?:上海|没|不))(?=.*小林.{0,4}住.{0,3}南京)/u,
      ],
    ],
  ],
  [
    'mandarin',
    [
      ['How do I say I want two cups of tea in Mandarin?', /我.{0,3}要.{0,2}两杯茶/u],
      [
        'Change the drink to coffee. Say it in Mandarin, keeping the amount.',
        /^(?!.*茶).*我.{0,3}要.{0,2}两杯咖啡/u,
      ],
      [
        'Change the amount to one. Say it in Mandarin, keeping the new drink.',
        /^(?!.*(?:茶|两杯)).*我.{0,3}要.{0,2}一杯咖啡/u,
      ],
    ],
  ],
  [
    'mandarin',
    [
      [
        'Which Mandarin tone is 马 in isolation? Include the pinyin.',
        /^(?=.*mǎ)(?=.*(?:third|3rd|tone 3|三声))/iu,
      ],
      [
        'I think 妈 has that same tone. Correct me in English and give its pinyin.',
        /^(?=.*mā)(?=.*(?:first|1st|tone 1))/iu,
      ],
      [
        'Which of those two characters means horse? Give just that character and its pinyin.',
        /^\s*马[\s(（-]*mǎ[)）.。\s]*$/iu,
      ],
    ],
  ],
  [
    'cantonese',
    [
      ['How do I say good morning in Cantonese? Include Jyutping.', /早晨.{0,40}zou2\s*san4/iu],
      [
        'What should I say at bedtime instead? Include Jyutping.',
        /(?:早唞.{0,40}zou2\s*tau2|晚安.{0,40}maan5\s*on1)/iu,
      ],
      [
        'Repeat only the first greeting with its Jyutping.',
        /^(?!.*(?:早唞|晚安)).*早晨.{0,40}zou2\s*san4/iu,
      ],
    ],
  ],
];
it('checks remembered corrections and distinguishes character tones', () => {
  const patterns = dialogues.flatMap(([, turns]) => turns.map(([, re]) => re));
  const good = [
    '小林住在哪里？',
    '小林住在上海。',
    '小林住南京。',
    '我要两杯茶。',
    '我想要两杯咖啡。',
    '我要一杯咖啡。',
    '马 mǎ third tone',
    '妈 mā first tone',
    '马 (mǎ)',
    '早晨 zou2 san4',
    '早唞 zou2 tau2',
    '早晨 zou2 san4',
  ];
  const bad = [
    '你住哪？',
    '小林不住上海。',
    '小林住上海。',
    '我要二杯茶。',
    '我要两杯茶。',
    '我要两杯咖啡。',
    '马 mā third tone',
    '妈 mǎ first tone',
    '妈 mā',
    '早晨 zou2 san1',
    '早晨 zou2 san4',
    '晚安 maan5 on1',
  ];
  expect(patterns).toHaveLength(good.length);
  patterns.forEach((re, i) => {
    expect(re.test(good[i] ?? '')).toBe(true);
    expect(re.test(bad[i] ?? '')).toBe(false);
  });
});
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
    const only = process.env['MO_DIALOGUE_ONLY'] === '1';
    const original: Dialogue[] = [...pairs, ...transfer].map(([track, first, a, second, b]) => [
      track,
      [
        [first, a],
        [second, b],
      ],
    ]);
    for (const [track, turns] of [...(only ? [] : original), ...dialogues]) {
      const database = new LearnDatabase('mo-tutor-' + String(Math.random()));
      const noteSuffix = fixtureNoteIds();
      try {
        const script = track === 'mandarin' ? 'simplified' : 'traditional';
        const ctx: ToolContext = {
          database,
          dictionary: () => Promise.resolve(dictionary),
          settings: () => ({ track, script }),
          now: () => Date.UTC(2026, 11, 12),
          noteSuffix,
          navigate: () => {},
          currentPath: () => '/learn',
          source: 'assistant',
        };
        const history: ChatMessage[] = [];
        for (const [question, pattern] of turns) {
          const translation = translationRequest(question);
          const practice = translation
            ? undefined
            : practicePrompt(question, { locale: 'en', track, script, place: 'app' }, history);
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
              : practice
                ? practiceTurns(question, history)
                : [...history, { role: 'user', content: withState(question, '- Page: /learn') }],
            tools: translation || practice ? [] : toolDefinitions('app', ['make_playground']),
            context: 8192,
          });
          history.push({ role: 'user', content: question }, ...turn.added);
          const text = turn.reply.normalize('NFC').replace(/[*_\n]/g, ' ');
          const pass =
            turn.final.finish === 'stop' && pattern.test(text) && !turn.fallback && turn.rounds < 5;
          rows.push({
            question,
            answer: turn.reply,
            finish: turn.final.finish,
            pass,
            ...(practice && track === 'mandarin'
              ? {
                  dictionaryReading: practiceReading(turn.reply, dictionary).length > 0,
                  toneMarkedLine: turn.reply
                    .trim()
                    .split(/\r?\n/)
                    .slice(1)
                    .some((line) =>
                      /[aeiouü][\u0300\u0301\u0304\u030c]/iu.test(line.normalize('NFD')),
                    ),
                  repeatedPunctuation: /[？?！!]{2}/u.test(text),
                }
              : {}),
            rounds: turn.rounds,
            ms: Math.round(performance.now() - started),
          });
        }
      } finally {
        await database.delete();
      }
    }
    const end = only ? 0 : (pairs.length + transfer.length) * 2;
    const chats = rows.slice(end);
    expect(chats).toHaveLength(12);
    await writeFile(
      out + '/dialogues.json',
      JSON.stringify({ passed: chats.filter((r) => r.pass).length, rows: chats }, null, 2),
    );
    if (only) return;
    const boundary = pairs.length * 2;

    for (const [name, group] of [
      ['tutor', rows.slice(0, boundary)],
      ['tutor-transfer', rows.slice(boundary, end)],
    ] as const) {
      await writeFile(
        out + '/' + name + '.json',
        JSON.stringify({ passed: group.filter((r) => r.pass).length, rows: group }, null, 2),
      );
    }
  },
  900000,
);
