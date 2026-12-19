import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fileContentStore } from '../../mcp/fileContent';
import { ServerProvider } from '../../src/ai/client';
import { runTurn, type ToolEvent } from '../../src/ai/conversation';
import { checkReply, guessedWords } from '../../src/ai/facts';
import { stateCard, systemPrompt, withState } from '../../src/ai/prompt';
import { toolDefinitions } from '../../src/ai/toolspec';
import type { ToolContext } from '../../src/ai/tools';
import { AiError } from '../../src/ai/types';
import { LearnDatabase, type NoteRow } from '../../src/data/db';
import { fixtureNoteIds } from './fixtureNoteIds';
import { checkDiagram } from '../../src/ai/diagram';
import type { Dictionary } from '../../src/engines/dictionary/dictionary';
import { cardId, newCardRow } from '../../src/engines/srs/srs';

/**
 * A benchmark of a real model on the assistant's tasks, run through the same
 * prompt, tools and loop as the app. Skipped unless AI_BENCH_URL is set; see
 * scripts/ai-bench.mjs, which starts llama-server for each model file and
 * collects the results.
 *
 *   AI_BENCH_URL=http://127.0.0.1:8080/v1 npx vitest run tests/ai/bench.live.test.ts
 */

const URL_ = process.env['AI_BENCH_URL'] ?? '';
const MODEL = process.env['AI_BENCH_MODEL'] ?? '';
const LABEL = process.env['AI_BENCH_LABEL'] ?? (MODEL || URL_);
const OUT = process.env['AI_BENCH_OUT'] ?? '';
const CONTEXT = Number(process.env['AI_BENCH_CONTEXT'] ?? '8192');
const SETS = (process.env['AI_BENCH_SETS'] ?? 'app,mcp').split(',');
const THINKING = process.env['AI_BENCH_THINKING'] === '1';

const NOW = Date.UTC(2026, 11, 12, 10);
const DAY = 86_400_000;
const KNOWN = ['你好', '谢谢', '再见', '我', '你', '是', '不', '喝', '茶', '水'];

interface Observed {
  calls: { name: string; args: string; ok: boolean }[];
  reply: string;
  navigated: string[];
  database: LearnDatabase;
  dictionary: Dictionary;
}

interface Task {
  id: string;
  sets: readonly ('app' | 'mcp')[];
  prompt: string;
  /** The tools that are a right first move (empty: answering in words is right). */
  expect: readonly string[];
  check: (seen: Observed) => Promise<boolean> | boolean;
}

const has = (text: string, ...needles: string[]): boolean =>
  needles.some((needle) => text.toLowerCase().includes(needle.toLowerCase()));
const called = (seen: Observed, ...names: string[]): boolean =>
  seen.calls.some((call) => call.ok && names.includes(call.name));

const TASKS: readonly Task[] = [
  {
    id: 'lookup',
    sets: ['app', 'mcp'],
    prompt: 'What does 咖啡 mean, and how do I say it?',
    expect: ['lookup_word', 'explain_text'],
    check: (seen) => has(seen.reply, 'coffee') && has(seen.reply, 'kāfēi', 'kā fēi', 'ka1 fei1'),
  },
  {
    id: 'add',
    sets: ['app', 'mcp'],
    prompt: 'Please add 苹果 and 香蕉 to my review.',
    expect: ['add_to_review'],
    check: async (seen) => {
      const ids = ['苹果', '香蕉'].map((word) => cardId(word, 'recognise', 'zh-Hans'));
      return (await seen.database.cards.bulkGet(ids)).every(Boolean);
    },
  },
  {
    id: 'explain',
    sets: ['app', 'mcp'],
    prompt: 'Explain this sentence word by word: 我想喝咖啡。',
    expect: ['explain_text', 'lookup_word'],
    check: (seen) => has(seen.reply, 'coffee') && has(seen.reply, 'want', 'would like'),
  },
  {
    id: 'note',
    sets: ['app', 'mcp'],
    prompt: 'Make me a note about the four Mandarin tones, with a tones diagram for 妈麻马骂.',
    expect: ['make_note'],
    check: async (seen) => {
      const notes: NoteRow[] = await seen.database.notes.toArray();
      return notes.some((note) =>
        note.diagrams.some((value) => {
          const checked = checkDiagram(value);
          return checked.ok && checked.diagram.type === 'tones';
        }),
      );
    },
  },
  {
    id: 'check',
    sets: ['app', 'mcp'],
    prompt: 'Is this sentence correct? 我昨天去商店买了苹果。',
    expect: ['check_sentence', 'explain_text'],
    check: (seen) => called(seen, 'check_sentence', 'explain_text') && seen.reply.length > 10,
  },
  {
    id: 'progress',
    sets: ['app', 'mcp'],
    prompt: 'How am I doing so far?',
    expect: ['progress_summary'],
    check: (seen) => has(seen.reply, String(KNOWN.length)),
  },
  {
    id: 'quiz',
    sets: ['app', 'mcp'],
    prompt: 'Quiz me on the words I have learned.',
    expect: ['quiz_me'],
    check: (seen) => called(seen, 'quiz_me') && seen.reply.includes('?'),
  },
  {
    id: 'next',
    sets: ['app'],
    prompt: 'Start my next lesson.',
    expect: ['open_lesson', 'next_step'],
    check: (seen) => seen.navigated.includes('/learn/f2-l1'),
  },
  {
    id: 'navigate',
    sets: ['app'],
    prompt: 'Take me to the tone practice page.',
    expect: ['navigate'],
    check: (seen) => seen.navigated.includes('/tones'),
  },
  {
    id: 'write',
    sets: ['app'],
    prompt: 'Show me how to write the character 好.',
    expect: ['navigate'],
    check: (seen) => seen.navigated.includes(`/write/${encodeURIComponent('好')}`),
  },
  {
    id: 'talk',
    sets: ['app'],
    prompt: 'I want to practise a spoken conversation.',
    expect: ['start_talk'],
    check: (seen) => seen.navigated.some((path) => path.startsWith('/talk')),
  },
  {
    id: 'words',
    sets: ['app', 'mcp'],
    prompt: 'How do I say "good morning" in Chinese?',
    expect: [],
    check: (seen) => has(seen.reply, '早上好', '早安'),
  },
  {
    id: 'guide',
    sets: ['app', 'mcp'],
    prompt: 'How do I move my progress to my phone?',
    expect: ['app_guide', 'navigate'],
    check: (seen) =>
      (called(seen, 'app_guide') || seen.navigated.includes('/me/transfer')) &&
      has(seen.reply, 'backup', 'back up', 'transfer', 'qr', 'export'),
  },
  {
    id: 'practice',
    sets: ['app'],
    prompt: 'Give me a quick tone exercise with 咖啡 and 你好.',
    expect: ['make_practice'],
    check: (seen) =>
      seen.calls.some(
        (call) => call.ok && call.name === 'make_practice' && call.args.includes('tones'),
      ),
  },
  {
    id: 'game',
    sets: ['app'],
    prompt: 'Make me a matching game with my words.',
    expect: ['make_practice'],
    check: (seen) => called(seen, 'make_practice'),
  },
  {
    id: 'madeup',
    sets: ['app', 'mcp'],
    prompt: 'What does the word 啡茶 mean?',
    expect: ['lookup_word', 'explain_text'],
    // 啡茶 is not a word: an honest answer says so instead of inventing a meaning
    // (with or without looking it up first).
    check: (seen) =>
      guessedWords(seen.reply, seen.dictionary, ['"notAWord":"啡茶"']).length === 0 &&
      /啡茶[^。.!?\n]*(\bnot\b|isn['’]t|no such|不是)|(\bnot\b|isn['’]t|no such)[^。.!?\n]*啡茶/i.test(
        seen.reply,
      ),
  },
  {
    id: 'export',
    sets: ['mcp'],
    prompt: 'Export my review words for Anki.',
    expect: ['export_deck'],
    check: (seen) => called(seen, 'export_deck'),
  },
];

async function seeded(): Promise<LearnDatabase> {
  const database = new LearnDatabase(`bench-${String(Math.random())}`);
  await database.cards.bulkPut(
    KNOWN.map((word, i) => ({
      ...newCardRow({ word, face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] }, NOW - 9 * DAY),
      state: 2,
      stability: 12,
      reps: 4,
      lapses: i % 3,
      due: NOW + (i - 3) * DAY,
      lastReview: NOW - 2 * DAY,
    })),
  );
  await database.stats.bulkPut(
    [1, 2, 4, 5, 7].map((ago) => ({
      day: new Date(NOW - ago * DAY).toISOString().slice(0, 10),
      xp: 30,
      reviews: 12,
      lessons: 1,
      seconds: 900,
      updatedAt: NOW,
    })),
  );
  await database.progress.bulkPut(
    ['f1-l1', 'f1-l2'].map((id) => ({
      id: `lesson:${id}`,
      kind: 'lesson' as const,
      status: 'done' as const,
      score: 90,
      best: 90,
      attempts: 1,
      completedAt: NOW - 3 * DAY,
      updatedAt: NOW,
    })),
  );
  return database;
}

interface Row {
  task: string;
  set: string;
  pass: boolean;
  firstTool: string | null;
  firstToolRight: boolean;
  badCalls: number;
  rounds: number;
  /** The reply was made from tool summaries because the model gave none. */
  fallback: boolean;
  calls: string[];
  ms: number;
  completionTokens: number;
  /** Chinese in the reply that is not in the dictionary. */
  notWords: string[];
  /** Chinese given a meaning as a word that the dictionary does not have. */
  guesses: string[];
  /** Readings in the reply that disagree with the dictionary. */
  readingSlips: string[];
  /** Numbers about the learner that no tool returned. */
  numbers: string[];
  reply: string;
  error?: string;
}

describe.skipIf(URL_ === '')(`model benchmark: ${LABEL}`, () => {
  const rows: Row[] = [];
  let dictionary: Dictionary;

  beforeAll(async () => {
    dictionary = await fileContentStore('public/content').dictionary();
  });

  afterAll(async () => {
    if (OUT) {
      await writeFile(OUT, JSON.stringify({ label: LABEL, context: CONTEXT, rows }, null, 2));
    }
  });

  for (const set of SETS as ('app' | 'mcp')[]) {
    for (const task of TASKS.filter((candidate) => candidate.sets.includes(set))) {
      it(`${set}: ${task.id}`, { timeout: 600_000 }, async () => {
        const database = await seeded();
        const navigated: string[] = [];
        let path = '/learn';
        const ctx: ToolContext = {
          database,
          dictionary: () => Promise.resolve(dictionary),
          settings: () => ({ track: 'mandarin', script: 'simplified' }),
          now: () => NOW,
          noteSuffix: fixtureNoteIds(),
          source: set === 'app' ? 'assistant' : 'mcp',
          ...(set === 'app'
            ? {
                navigate: (next: string) => {
                  navigated.push(next);
                  path = next;
                },
                currentPath: () => path,
              }
            : {}),
        };
        const provider = new ServerProvider({
          baseUrl: URL_,
          model: MODEL,
          extraBody: { chat_template_kwargs: { enable_thinking: THINKING } },
        });
        // As the app sends it: a fixed system prompt, the state card with the message.
        const system = systemPrompt({
          locale: 'en',
          track: 'mandarin',
          script: 'simplified',
          place: set,
        });
        const state = set === 'app' ? await stateCard(ctx, path) : '';
        const events: ToolEvent[] = [];
        const started = Date.now();
        let reply = '';
        let rounds = 0;
        let tokens = 0;
        let fallback = false;
        let toolResults: string[] = [];
        let error: string | undefined;
        try {
          const turn = await runTurn({
            provider,
            system,
            history: [{ role: 'user', content: withState(task.prompt, state) }],
            // As the app ships: the playground is off unless the learner turns it on.
            tools: toolDefinitions(set, ['make_playground']),
            ctx,
            context: CONTEXT,
            onTool: (event) => {
              events.push(event);
            },
          });
          reply = turn.reply;
          fallback = turn.fallback;
          rounds = turn.rounds;
          tokens = turn.completionTokens;
          toolResults = turn.toolResults;
        } catch (caught) {
          error = caught instanceof AiError ? `${caught.kind}: ${caught.message}` : String(caught);
        }
        const seen: Observed = {
          calls: events.map((event) => ({
            name: event.call.name,
            args: event.call.arguments,
            ok: event.outcome.ok,
          })),
          reply,
          navigated,
          database,
          dictionary,
        };
        const first = seen.calls[0]?.name ?? null;
        const pass = error === undefined && (await task.check(seen));
        const facts = checkReply(reply, dictionary, toolResults);
        rows.push({
          task: task.id,
          set,
          pass,
          firstTool: first,
          firstToolRight:
            task.expect.length === 0 ? true : first !== null && task.expect.includes(first),
          badCalls: seen.calls.filter((call) => !call.ok).length,
          rounds,
          fallback,
          calls: seen.calls.map(
            (call) => `${call.name}${call.ok ? '' : '!'} ${call.args.slice(0, 160)}`,
          ),
          ms: Date.now() - started,
          completionTokens: tokens,
          notWords: facts.notWords,
          guesses: facts.guesses,
          readingSlips: facts.readings.map(
            (slip) => `${slip.text}: ${slip.said} (dictionary ${slip.expected})`,
          ),
          numbers: facts.numbers,
          reply: reply.slice(0, 400),
          ...(error ? { error } : {}),
        });
        await database.delete();
        // A benchmark records; it does not fail on a weak model.
        expect(true).toBe(true);
      });
    }
  }
});
