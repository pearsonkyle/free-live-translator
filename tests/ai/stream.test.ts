import { describe, expect, it } from 'vitest';
import { ReplyAccumulator, sseEvents, toolCallsInText, visibleText } from '../../src/ai/stream';

const TOOLS = new Set(['lookup_word', 'progress_summary', 'next_step']);

function streamOf(text: string, pieceSize = 7): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + pieceSize));
      offset += pieceSize;
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const event of sseEvents(stream)) {
    out.push(event);
  }
  return out;
}

describe('visibleText', () => {
  it('drops thinking and tool-call markup', () => {
    expect(visibleText('<think>hmm</think>Hello')).toBe('Hello');
    expect(visibleText('Sure.<tool_call>{"name":"x"}</tool_call>')).toBe('Sure.');
  });

  it('treats text before a lone closing tag as thinking', () => {
    expect(visibleText('let me see…</think>你好 nǐ hǎo')).toBe('你好 nǐ hǎo');
  });

  it('hides a tag that is still streaming in', () => {
    expect(visibleText('Okay <tool_c')).toBe('Okay');
    expect(visibleText('<think>still thinking')).toBe('');
  });
});

describe('toolCallsInText', () => {
  it('reads Qwen-style JSON calls', () => {
    const calls = toolCallsInText(
      '<tool_call>\n{"name": "lookup_word", "arguments": {"word": "咖啡"}}\n</tool_call>',
      TOOLS,
    );
    expect(calls).toEqual([
      { id: 'call_text_0', name: 'lookup_word', arguments: '{"word":"咖啡"}' },
    ]);
  });

  it('reads LFM-style XML calls, parsing JSON values', () => {
    const calls = toolCallsInText(
      '<tool_call><function=lookup_word><parameter=word>咖啡</parameter><parameter=limit>3</parameter></function></tool_call>',
      TOOLS,
    );
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.arguments ?? '')).toEqual({ word: '咖啡', limit: 3 });
  });

  it('accepts "parameters" for "arguments" and string arguments', () => {
    expect(
      toolCallsInText(
        '<tool_call>{"name":"lookup_word","parameters":{"word":"茶"}}</tool_call>',
        TOOLS,
      )[0]?.arguments,
    ).toBe('{"word":"茶"}');
    expect(
      toolCallsInText(
        '<tool_call>{"name":"lookup_word","arguments":"{\\"word\\":\\"茶\\"}"}</tool_call>',
        TOOLS,
      )[0]?.arguments,
    ).toBe('{"word":"茶"}');
  });

  it('ignores calls to tools that do not exist', () => {
    expect(toolCallsInText('<tool_call>{"name":"delete_all"}</tool_call>', TOOLS)).toEqual([]);
  });

  it('reads a reply that is only a tool name', () => {
    expect(toolCallsInText('progress_summary', TOOLS)[0]?.name).toBe('progress_summary');
    expect(toolCallsInText('next_step()', TOOLS)[0]?.name).toBe('next_step');
    expect(toolCallsInText('Let me check your progress_summary', TOOLS)).toEqual([]);
  });

  it('reads a bare JSON object, with or without a code fence', () => {
    expect(toolCallsInText('{"name":"next_step","arguments":{}}', TOOLS)[0]?.name).toBe(
      'next_step',
    );
    expect(
      toolCallsInText('```json\n{"name":"lookup_word","arguments":{"word":"水"}}\n```', TOOLS)[0]
        ?.arguments,
    ).toBe('{"word":"水"}');
  });
});

describe('ReplyAccumulator', () => {
  it('joins streamed text and tool-call pieces by index', () => {
    const reply = new ReplyAccumulator(TOOLS);
    expect(reply.add({ choices: [{ delta: { content: 'Hel' } }] })).toBe(true);
    reply.add({ choices: [{ delta: { content: 'lo' } }] });
    reply.add({
      choices: [
        {
          delta: {
            tool_calls: [
              { index: 0, id: 'a', function: { name: 'lookup_word', arguments: '{"wo' } },
            ],
          },
        },
      ],
    });
    reply.add({
      choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'rd":"茶"}' } }] } }],
    });
    reply.add({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] });
    reply.add({ choices: [], usage: { prompt_tokens: 50, completion_tokens: 9 } });
    const result = reply.result(1200);
    expect(result.content).toBe('Hello');
    expect(result.toolCalls).toEqual([
      { id: 'a', name: 'lookup_word', arguments: '{"word":"茶"}' },
    ]);
    expect(result.finish).toBe('tool_calls');
    expect(result.usage).toEqual({ prompt: 50, completion: 9 });
    expect(result.ms).toBe(1200);
  });

  it('does not double a name that a server repeats with every piece', () => {
    const reply = new ReplyAccumulator(TOOLS);
    for (const args of ['{}', '']) {
      reply.add({
        choices: [
          {
            delta: { tool_calls: [{ index: 0, function: { name: 'next_step', arguments: args } }] },
          },
        ],
      });
    }
    expect(reply.result(0).toolCalls[0]?.name).toBe('next_step');
  });

  it('reads a whole completion when the server ignored stream:true', () => {
    const reply = new ReplyAccumulator(TOOLS);
    reply.add({
      choices: [{ message: { content: 'Hi', reasoning_content: 'think' }, finish_reason: 'stop' }],
    });
    const result = reply.result(0);
    expect(result.content).toBe('Hi');
    expect(result.reasoning).toBe('think');
    expect(result.finish).toBe('stop');
  });

  it('finds tool calls written into the text and hides them', () => {
    const reply = new ReplyAccumulator(TOOLS);
    reply.add({ choices: [{ delta: { content: '<think>ok</think>progress_summary' } }] });
    const result = reply.result(0);
    expect(result.toolCalls[0]?.name).toBe('progress_summary');
    expect(result.content).toBe('');
    expect(result.reasoning).toBe('ok');
  });

  it('keeps words around a tagged call', () => {
    const reply = new ReplyAccumulator(TOOLS);
    reply.add({
      choices: [
        {
          delta: {
            content: 'One moment. <tool_call>{"name":"next_step","arguments":{}}</tool_call>',
          },
        },
      ],
    });
    const result = reply.result(0);
    expect(result.content).toBe('One moment.');
    expect(result.toolCalls).toHaveLength(1);
  });

  it('preserves length even for a complete tagged call followed by a trailing stop', () => {
    const reply = new ReplyAccumulator(TOOLS);
    reply.add({
      choices: [
        {
          message: { content: '<tool_call>{"name":"next_step","arguments":{}}</tool_call>' },
          finish_reason: 'length',
        },
      ],
    });
    reply.add({ choices: [{ delta: {}, finish_reason: 'stop' }] });
    expect(reply.result(0)).toMatchObject({ finish: 'length', toolCalls: [{ name: 'next_step' }] });
  });

  it('maps finish reasons and ignores junk', () => {
    const reply = new ReplyAccumulator();
    expect(reply.add(null)).toBe(false);
    expect(reply.add({ choices: 'no' })).toBe(false);
    reply.add({ choices: [{ delta: { content: 'x' }, finish_reason: 'length' }] });
    expect(reply.result(0).finish).toBe('length');
  });
});

describe('sseEvents', () => {
  it('yields each data line, across chunk boundaries, until [DONE]', async () => {
    const events = await collect(
      streamOf(
        'data: {"a":1}\n\n: keep-alive\n\ndata: {"b":"你好"}\r\n\ndata: [DONE]\n\ndata: {"c":3}\n',
      ),
    );
    expect(events).toEqual([{ a: 1 }, { b: '你好' }]);
  });

  it('skips lines that are not JSON and reads a last line without a newline', async () => {
    const events = await collect(streamOf('data: nope\ndata: {"x":true}'));
    expect(events).toEqual([{ x: true }]);
  });
});
