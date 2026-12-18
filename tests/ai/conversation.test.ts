import { ReplyAccumulator } from '../../src/ai/stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  estimateTokens,
  fitHistory,
  runTurn,
  unknownChinese,
  type ToolEvent,
} from '../../src/ai/conversation';
import { toolDefinitions } from '../../src/ai/toolspec';
import type { ToolContext } from '../../src/ai/tools';
import {
  AiError,
  type ChatMessage,
  type ChatProvider,
  type ChatRequest,
  type ChatResult,
  type ToolCall,
} from '../../src/ai/types';
import { LearnDatabase } from '../../src/data/db';
import { fixtureDictionary } from '../engines/fixtures';

type Step = Partial<ChatResult> | Error;

/** Answers each request with the next scripted step, and remembers the requests. */
function scripted(steps: Step[]): ChatProvider & { requests: ChatRequest[] } {
  const requests: ChatRequest[] = [];
  return {
    label: 'script',
    requests,
    chat: (request) => {
      requests.push(request);
      const step = steps.shift() ?? { content: 'Done.' };
      if (step instanceof Error) {
        return Promise.reject(step);
      }
      return Promise.resolve({
        content: '',
        reasoning: '',
        toolCalls: [],
        finish: 'stop',
        usage: { prompt: 10, completion: 5 },
        ms: 1,
        ...step,
      });
    },
  };
}

function call(name: string, args: Record<string, unknown> = {}, id = name): ToolCall {
  return { id, name, arguments: JSON.stringify(args) };
}

let ctx: ToolContext;
let visited: string[];

beforeEach(() => {
  visited = [];
  const dictionary = fixtureDictionary();
  ctx = {
    database: new LearnDatabase(`ai-turn-${String(Math.random())}`),
    dictionary: () => Promise.resolve(dictionary),
    settings: () => ({ track: 'mandarin', script: 'simplified' }),
    now: () => Date.UTC(2026, 11, 12),
    navigate: (path) => visited.push(path),
    currentPath: () => '/',
    source: 'assistant',
  };
});

function turn(provider: ChatProvider, question = '咖啡?', events: ToolEvent[] = []) {
  return runTurn({
    provider,
    system: 'You help.',
    history: [{ role: 'user', content: question }],
    tools: toolDefinitions('app'),
    ctx,
    context: 8192,
    onTool: (event) => events.push(event),
  });
}

describe('runTurn', () => {
  it('blocks changed retries after a storage error and keeps the actual fallback result', async () => {
    const put = vi
      .spyOn(ctx.database.notes, 'put')
      .mockRejectedValueOnce(new Error('private detail'));
    const provider = scripted([
      { toolCalls: [call('make_note', { title: 'Weather', body: '台风' })] },
      {
        toolCalls: [
          call('make_note', { title: 'Weather 2', body: '台风' }, 'retry'),
          call('add_to_review', { words: ['咖啡'] }),
        ],
      },
      { content: 'I saved your note.' },
    ]);
    const onText = vi.fn();
    const result = await runTurn({
      provider,
      system: 'Help.',
      history: [{ role: 'user', content: 'Make a note or save coffee to review if that fails.' }],
      tools: toolDefinitions('app'),
      ctx,
      context: 8192,
      onText,
    });
    expect(put).toHaveBeenCalledTimes(1);
    expect(provider.requests[1]?.onText).toBeUndefined();
    expect(provider.requests[1]?.tools?.some((t) => t.name === 'make_note')).toBe(false);
    expect(result.reply).toContain('couldn’t confirm');
    expect(result.reply).toContain('咖啡');
    expect(await ctx.database.cards.count()).toBe(1);
    expect(result.final.content).toBe(result.reply);
    expect(result.added.at(-1)?.content).toBe(result.reply);
    expect(JSON.stringify(result)).not.toMatch(/private detail|I saved your note/);
  });
  it('allows a corrected note before any write was attempted', async () => {
    const result = await turn(
      scripted([
        { toolCalls: [call('make_note', {})] },
        { toolCalls: [call('make_note', { title: 'Weather', body: '台风' }, 'fixed')] },
        { content: 'Saved.' },
      ]),
    );
    expect(await ctx.database.notes.count()).toBe(1);
    expect(result.reply).toBe('Saved.');
  });
  it('runs the tools the model asks for, then returns its answer', async () => {
    const provider = scripted([
      { toolCalls: [call('lookup_word', { word: '咖啡' })], finish: 'tool_calls' },
      { content: '咖啡 (kāfēi) means coffee.' },
    ]);
    const events: ToolEvent[] = [];
    const result = await turn(provider, '咖啡?', events);
    expect(result.reply).toBe('咖啡 (kāfēi) means coffee.');
    expect(result.fallback).toBe(false);
    expect(result.rounds).toBe(2);
    expect(result.completionTokens).toBe(10);
    expect(events.map((event) => event.call.name)).toEqual(['lookup_word']);
    expect(result.added.map((message) => message.role)).toEqual(['assistant', 'tool', 'assistant']);
    const toolMessage = provider.requests[1]?.messages.find((message) => message.role === 'tool');
    expect(toolMessage?.content).toMatch(/^\{"summary":"咖啡 kāfēi: coffee/);
  });

  it('answers a repeated call with the earlier result and stops a loop', async () => {
    const again = { toolCalls: [call('next_step')], finish: 'tool_calls' as const };
    const provider = scripted([again, again, again, again]);
    const events: ToolEvent[] = [];
    const result = await turn(provider, 'what next?', events);
    expect(events).toHaveLength(1);
    expect(result.rounds).toBe(2);
    const repeat = result.added.filter((message) => message.role === 'tool')[1];
    expect(repeat?.content).toMatch(/You already did this/);
  });

  it('stops an empty lookup repeated with different casing, spaces and extra fields', async () => {
    const provider = scripted([
      { toolCalls: [call('lookup_word', { word: 'zzqvx' })] },
      {
        content: 'I found a match!',
        toolCalls: [call('lookup_word', { word: '  ZZQVX ', limit: 9 })],
      },
    ]);
    const events: ToolEvent[] = [];
    const result = await turn(provider, 'Look up zzqvx', events);
    expect(events).toHaveLength(1);
    expect(result.rounds).toBe(2);
    expect(result.fallback).toBe(true);
    expect(result.reply).toContain('Nothing in the dictionary');
    expect(JSON.stringify(result.added)).not.toContain('I found a match');
    expect(result.added.at(-1)).toEqual({ role: 'assistant', content: result.reply });
    expect(result.final.toolCalls).toEqual([]);
  });

  it('preserves ordered Chinese alternatives without quoting arbitrary instructions', async () => {
    const provider = scripted([{ content: 'OK' }]);
    await turn(provider, '先查「abcXY」，如果查不到就再查「茶」。再讲个故事。');
    const system = provider.requests[0]?.messages[0]?.content;
    expect(system).toContain('word="abcXY"');
    expect(system).toContain('look up "茶"');
    expect(system).not.toContain('故事');
  });

  it.each([
    ['咖啡的英文意思是“咖啡”（coffee）。', true],
    ['Its reading is **咖啡**, meaning coffee.', true],
    ['The word 咖啡 means coffee. Its pinyin is kāfēi.', false],
    ['咖啡的意思是咖啡饮品。', false],
  ] as const)(
    'checks whether lookup labels repeat the headword in %s',
    async (content, fallback) => {
      const provider = scripted([
        { toolCalls: [call('lookup_word', { word: '咖啡' })] },
        { content },
      ]);
      const result = await turn(provider);
      expect(result.fallback).toBe(fallback);
      if (fallback) {
        expect(result.reply).toMatch(/咖啡 kāfēi: coffee/);
        expect(result.added.at(-1)?.content).toBe(result.reply);
      }
    },
  );

  it('bounds invented searches after two rounds of misses', async () => {
    const provider = scripted(
      ['zzqvx', 'zzqvxr', 'zzqv', 'zzqvxz'].map((word) => ({
        toolCalls: [call('lookup_word', { word })],
      })),
    );
    const events: ToolEvent[] = [];
    const result = await turn(provider, 'Find zzqvx', events);
    expect(result.rounds).toBe(3);
    expect(events).toHaveLength(2);
    expect(result.fallback).toBe(true);
    expect(result.reply).not.toContain('“zzqv”');
  });

  it('allows named alternatives and independent actions after two misses', async () => {
    const provider = scripted([
      { toolCalls: [call('lookup_word', { word: 'zzqvx' })] },
      { toolCalls: [call('lookup_word', { word: 'vvzxq' })] },
      { toolCalls: [call('lookup_word', { word: '咖啡' }), call('navigate', { page: 'review' })] },
      { content: 'Coffee.' },
    ]);
    const events: ToolEvent[] = [];
    const result = await turn(provider, 'Try zzqvx, vvzxq, then 咖啡 and open Review.', events);
    expect(result.reply).toBe('Coffee.');
    expect(events).toHaveLength(4);
    expect(visited).toHaveLength(1);
  });

  it('does not count invalid calls or mixed responses as empty search rounds', async () => {
    const provider = scripted([
      { toolCalls: [call('lookup_word', {})] },
      {
        toolCalls: [
          call('lookup_word', { word: 'zzqvx' }),
          call('lookup_word', { word: '茶' }, 'second'),
        ],
      },
      { toolCalls: [call('lookup_word', { word: 'vvzxq' })] },
      { toolCalls: [call('lookup_word', { word: '咖啡' })] },
      { content: 'Coffee.' },
    ]);
    const events: ToolEvent[] = [];
    await turn(provider, 'Translate', events);
    expect(events.at(-1)?.outcome.summary).toContain('coffee');
  });

  it('never reports a discarded last-round write as completed', async () => {
    const provider = scripted([
      { toolCalls: [call('lookup_word', { word: '咖啡' })] },
      { content: 'Note saved!', toolCalls: [call('make_note', { title: 'Brew', body: 'Coffee' })] },
    ]);
    const result = await runTurn({
      provider,
      system: '',
      history: [{ role: 'user', content: 'Look up coffee and save a note.' }],
      tools: toolDefinitions('app'),
      ctx,
      context: 8192,
      maxRounds: 2,
    });
    expect(provider.requests.at(-1)?.tools).toEqual([]);
    expect(result.fallback).toBe(true);
    expect(result.reply).toContain('skipped');
    expect(result.reply).toContain('coffee');
    expect(JSON.stringify(result.added)).not.toContain('Note saved!');
    expect(await ctx.database.notes.count()).toBe(0);
  });

  it('stops reordered calls without stripping spaces from the word', async () => {
    const provider = scripted([
      { toolCalls: [call('navigate', { page: 'write', word: '好' })] },
      { toolCalls: [call('navigate', { word: '好', page: 'write' })] },
    ]);
    const result = await turn(provider);
    expect(result.rounds).toBe(2);
    expect(visited).toHaveLength(1);
    const events: ToolEvent[] = [];
    await turn(
      scripted([
        {
          toolCalls: [
            call('check_sentence', { sentence: 'a b' }),
            call('check_sentence', { sentence: 'ab' }),
          ],
        },
        { content: 'Done' },
      ]),
      'check',
      events,
    );
    expect(events).toHaveLength(2);
  });

  it('saves a note only once after trimming and dropping irrelevant fields', async () => {
    const provider = scripted([
      { toolCalls: [call('make_note', { title: 'Tea', body: '茶' })] },
      { toolCalls: [call('make_note', { body: ' 茶 ', title: 'Tea ', extra: 'again' })] },
    ]);
    const result = await turn(provider);
    expect(await ctx.database.notes.count()).toBe(1);
    expect(result.rounds).toBe(2);
    expect(result.fallback).toBe(true);
  });

  it.each(['length', 'content_filter'])(
    'skips parsed writes when the server reports %s',
    async (reason) => {
      const stream = new ReplyAccumulator();
      stream.add({
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  index: 0,
                  function: { name: 'make_note', arguments: '{"title":"Tea","body":"茶"}' },
                },
              ],
            },
          },
        ],
      });
      stream.add({ choices: [{ delta: {}, finish_reason: reason }] });
      const reply = stream.result(1);
      expect(reply.toolCalls).toHaveLength(1);
      const result = await turn(scripted([reply]));
      expect(await ctx.database.notes.count()).toBe(0);
      expect(result.fallback).toBe(true);
    },
  );

  it('skips the whole action batch when generation was cut off', async () => {
    const result = await turn(
      scripted([
        {
          finish: 'length',
          toolCalls: [
            call('make_note', { title: 'Tea', body: '茶' }),
            call('navigate', { page: 'notes' }),
          ],
        },
      ]),
    );
    expect(await ctx.database.notes.count()).toBe(0);
    expect(visited).toEqual([]);
    expect(result.reply).toContain('cut off');
  });

  it('cannot restore a write tool removed for the final JSON repair attempt', async () => {
    const broken = new AiError('server', 'Failed to parse tool call');
    const provider = scripted([
      broken,
      broken,
      { toolCalls: [call('make_note', { title: 'Tea', body: '茶' })] },
      { content: 'Skipped.' },
    ]);
    const result = await turn(provider);
    expect(provider.requests[2]?.tools).toBeUndefined();
    expect(await ctx.database.notes.count()).toBe(0);
    expect(result.toolResults[0]).toContain('unavailable');
  });

  it('distinguishes different diagrams while ignoring property order', async () => {
    const note = (id: string, diagram: Record<string, string>) =>
      call('make_note', { title: 'Compare', body: 'Study', diagrams: [diagram] }, id);
    const events: ToolEvent[] = [];
    await turn(
      scripted([
        {
          toolCalls: [
            note('a', { kind: 'tones', word: '早' }),
            note('b', { word: '早', kind: 'tones' }),
            note('c', { word: '晚', kind: 'tones' }),
          ],
        },
        { content: 'Done.' },
      ]),
      'notes',
      events,
    );
    expect(events.map((event) => event.call.id)).toEqual(['a', 'c']);
  });

  it('cannot execute unadvertised tools during a translation', async () => {
    const result = await runTurn({
      provider: scripted([
        { toolCalls: [call('navigate', { page: 'review' })] },
        { content: 'Review' },
      ]),
      system: 'Translate',
      history: [{ role: 'user', content: '复习' }],
      tools: [],
      ctx,
      context: 8192,
    });
    expect(visited).toEqual([]);
    expect(result.toolResults[0]).toContain('unavailable');
  });

  it('uses the tools’ own summaries when the model gives no words', async () => {
    const provider = scripted([
      { toolCalls: [call('progress_summary')], finish: 'tool_calls' },
      { content: 'progress_summary' },
    ]);
    const result = await turn(provider, 'how am I doing?');
    expect(result.fallback).toBe(true);
    expect(result.reply).toMatch(/^The learner knows 0 words/);
  });

  it('counts invalid JSON attempts and missing usage against the same turn budget', async () => {
    const broken = new AiError('server', 'Failed to parse tool call arguments as JSON');
    const provider = scripted([
      broken,
      broken,
      { usage: null, toolCalls: [call('navigate', { page: 'review' })] },
    ]);
    const result = await turn(provider);
    expect(provider.requests.map((r) => r.maxTokens)).toEqual([768, 768, 512]);
    expect(visited).toHaveLength(0);
    expect(result.fallback).toBe(true);
  });

  it('rejects a whole oversize tool batch before any side effects', async () => {
    const provider = scripted([
      {
        toolCalls: Array.from({ length: 9 }, (_, i) =>
          call('make_note', { title: String(i), body: 'text' }, String(i)),
        ),
      },
    ]);
    const result = await turn(provider);
    expect(await ctx.database.notes.count()).toBe(0);
    expect(result.fallback).toBe(true);
    expect(result.final.toolCalls).toEqual([]);
  });

  it('charges retry attempts to the request cap even when a caller asks for more rounds', async () => {
    const broken = new AiError('server', 'Failed to parse tool call arguments as JSON');
    const provider = scripted([
      broken,
      { toolCalls: [call('lookup_word', { word: '茶' })] },
      broken,
      { toolCalls: [call('lookup_word', { word: '咖啡' })] },
      { content: 'Done.' },
    ]);
    const result = await runTurn({
      provider,
      system: '',
      history: [{ role: 'user', content: 'Look up tea and coffee.' }],
      ctx,
      tools: toolDefinitions('app'),
      maxRounds: Infinity,
      context: 8192,
    });
    expect(provider.requests).toHaveLength(5);
    expect(provider.requests.at(-1)?.tools).toEqual([]);
    expect(result.reply).toBe('Done.');
  });

  it('rechecks dictionary membership after a verified save without replaying writes', async () => {
    const find = call('lookup_word', { word: '咖啡' });
    const save = call('add_to_review', { words: ['咖啡'] });
    const events: ToolEvent[] = [];
    const result = await turn(
      scripted([
        { toolCalls: [find] },
        { toolCalls: [save] },
        { toolCalls: [find] },
        { toolCalls: [save] },
      ]),
      'Find coffee, add it to review, and verify.',
      events,
    );
    expect(events.map((e) => e.call.name)).toEqual(['lookup_word', 'add_to_review', 'lookup_word']);
    expect(events[0]?.outcome.result).toMatchObject({ inReview: false });
    expect(events[2]?.outcome.result).toMatchObject({ inReview: true });
    expect(result.fallback).toBe(true);
  });

  it('stops after the most rounds allowed', async () => {
    const steps: Step[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((word) => ({
      toolCalls: [call('lookup_word', { word: `${word}茶` }, word)],
      finish: 'tool_calls',
    }));
    const result = await runTurn({
      provider: scripted(steps),
      system: '',
      history: [{ role: 'user', content: 'go' }],
      tools: toolDefinitions('app'),
      ctx,
      context: 8192,
      maxRounds: 3,
    });
    expect(result.rounds).toBe(3);
  });

  it('retries when the server cannot read a tool call, then answers without tools', async () => {
    const broken = new AiError('server', 'Failed to parse tool call arguments as JSON');
    const provider = scripted([broken, broken, { content: 'Here is your note in words.' }]);
    const result = await turn(provider, 'make me a note');
    expect(result.reply).toBe('Here is your note in words.');
    expect(provider.requests).toHaveLength(3);
    expect(provider.requests[1]?.temperature).toBe(0.1);
    expect(provider.requests[1]?.messages.at(-1)?.content).toMatch(/not valid JSON/);
    expect(provider.requests[2]?.tools).toBeUndefined();
  });

  it('passes other errors on', async () => {
    const provider = scripted([new AiError('unreachable', 'down')]);
    await expect(turn(provider)).rejects.toMatchObject({ kind: 'unreachable' });
  });
});

describe('fitHistory', () => {
  const long = 'x'.repeat(4000);

  it('keeps the newest messages that fit and starts with the learner', () => {
    const history: ChatMessage[] = [
      { role: 'user', content: long },
      { role: 'assistant', content: long },
      { role: 'user', content: 'second' },
      { role: 'assistant', content: 'ok' },
      { role: 'user', content: 'third' },
    ];
    const kept = fitHistory(history, 100);
    expect(kept[0]).toEqual({ role: 'user', content: 'second' });
    expect(kept.at(-1)).toEqual({ role: 'user', content: 'third' });
  });

  it('cuts old tool results but never the newest', () => {
    const history: ChatMessage[] = [
      { role: 'user', content: 'a' },
      { role: 'assistant', content: '', toolCalls: [call('lookup_word')] },
      { role: 'tool', toolCallId: 'lookup_word', name: 'lookup_word', content: long },
      { role: 'assistant', content: 'b' },
      { role: 'user', content: 'c' },
      { role: 'assistant', content: '', toolCalls: [call('next_step')] },
      { role: 'tool', toolCallId: 'next_step', name: 'next_step', content: long },
    ];
    const kept = fitHistory(history, 100_000);
    expect(kept[2]?.content.length).toBe(601);
    expect(kept[6]?.content.length).toBe(4000);
  });

  it('keeps the last question alone when nothing else fits', () => {
    expect(fitHistory([{ role: 'user', content: long }], 10)).toEqual([
      { role: 'user', content: long },
    ]);
  });
});

describe('checks on replies', () => {
  it('counts a Chinese character as about one token', () => {
    expect(estimateTokens('你好')).toBe(2);
    expect(estimateTokens('hello world!')).toBe(3);
  });

  it('flags Chinese the dictionary does not know', () => {
    const dictionary = fixtureDictionary();
    // The test dictionary has no 啡 on its own, so both characters of 呵啡 are flagged.
    expect(unknownChinese('咖啡 means coffee; 呵啡 does not.', dictionary)).toEqual(['呵', '啡']);
    expect(unknownChinese('我喝茶', dictionary)).toEqual([]);
  });
});

describe('navigation through a turn', () => {
  it('moves the app when the model calls navigate', async () => {
    const provider = scripted([
      { toolCalls: [call('navigate', { page: 'tones' })], finish: 'tool_calls' },
      { content: 'Opened tone practice.' },
    ]);
    await turn(provider, 'tones please');
    expect(visited).toEqual(['/tones']);
  });
});

describe('automatic conversation compaction', () => {
  it('keeps a recent answer while shedding its tool trace and old app state', () => {
    const history: ChatMessage[] = [
      {
        role: 'user',
        content:
          '[Where the learner is now, from the app]\n' +
          'x'.repeat(900) +
          '\n\n[The learner]\nHow do I say tea?',
      },
      { role: 'assistant', content: '', toolCalls: [call('lookup_word')] },
      { role: 'tool', name: 'lookup_word', toolCallId: 'lookup_word', content: 'x'.repeat(900) },
      { role: 'assistant', content: '茶 (chá)' },
      { role: 'user', content: 'Save it.' },
    ];
    expect(fitHistory(history, 60)).toEqual([
      { role: 'user', content: 'How do I say tea?' },
      ...history.slice(-2),
    ]);
    expect(history[0]?.content).toContain('Where the learner');
  });
  it('never drops the result of an active write to make space', () => {
    const current: ChatMessage[] = [
      { role: 'user', content: 'Make a note.' },
      { role: 'assistant', content: '', toolCalls: [call('make_note')] },
      { role: 'tool', name: 'make_note', toolCallId: 'make_note', content: 'x'.repeat(900) },
    ];
    expect(fitHistory(current, 60)).toEqual(current);
  });
});

it('refuses an oversized learner turn before invoking a model or any tool', async () => {
  const provider = scripted([]);
  await expect(turn(provider, '茶'.repeat(10000))).rejects.toThrow('conversation memory');
  expect(provider.requests).toHaveLength(0);
});

it('fits a dictionary exchange on the smallest context with every default tool', async () => {
  const provider = scripted([
    { toolCalls: [call('lookup_word', { word: '咖啡' })] },
    { content: 'Coffee is kāfēi.' },
  ]);
  const { systemPrompt } = await import('../../src/ai/prompt');
  const result = await runTurn({
    provider,
    ctx,
    history: [{ role: 'user', content: 'How do you say 咖啡?' }],
    system: systemPrompt({ locale: 'en', place: 'app', track: 'mandarin', script: 'simplified' }),
    tools: toolDefinitions('app', ['make_playground']),
    context: 4096,
  });
  expect(result.fallback).toBe(false);
  expect(provider.requests).toHaveLength(2);
});

it('does not report a review check when the model stops after the write', async () => {
  const provider = scripted([
    { toolCalls: [call('add_to_review', { words: ['咖啡'] })] },
    { content: 'I checked the dictionary and verified it.' },
  ]);
  const result = await turn(provider, 'Add coffee to review and verify.');
  expect(result.reply).toMatch(/could not verify/i);
  expect(result.reply).not.toMatch(/I checked/);
  expect(result.fallback).toBe(true);
  expect(provider.requests).toHaveLength(2);
  expect(await ctx.database.cards.count()).toBe(1);
});
it('allows a confirmation after the word has actually been checked', async () => {
  const provider = scripted([
    { toolCalls: [call('add_to_review', { words: ['咖啡'] })] },
    { toolCalls: [call('lookup_word', { word: '咖啡' })] },
    { content: 'Verified.' },
  ]);
  const result = await turn(provider, 'Add coffee to review and verify.');
  expect(result.fallback).toBe(false);
  expect(result.reply).toBe('Verified.');
});
