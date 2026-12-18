import type { ChatResult, FinishReason, ToolCall } from './types';

/**
 * Turns the pieces of a streamed chat reply into one result. Servers differ in
 * the details, and small models often write their tool calls and thinking into
 * the text instead of the fields meant for them, so this reads both.
 */

const THINK = /<think>[\s\S]*?(?:<\/think>|$)/g;
const TOOL_CALL = /<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/g;
/** A tag that has started streaming but is not complete yet, e.g. "<tool_c". */
const OPEN_TAG_TAIL = /<\/?[a-z_]{0,10}$/;

/**
 * Some chat templates open the <think> tag in the prompt, so the reply has
 * only the closing one: everything before it is thinking.
 */
function openedInPrompt(raw: string): string {
  const close = raw.indexOf('</think>');
  return close >= 0 && !raw.slice(0, close).includes('<think>') ? `<think>${raw}` : raw;
}

/** The reply as a reader should see it: no thinking, no tool-call markup. */
export function visibleText(raw: string): string {
  return openedInPrompt(raw)
    .replace(THINK, '')
    .replace(TOOL_CALL, '')
    .replace(OPEN_TAG_TAIL, '')
    .trim();
}

/** The thinking written into the text between <think> tags. */
function thinkingIn(raw: string): string {
  const parts: string[] = [];
  for (const match of openedInPrompt(raw).matchAll(/<think>([\s\S]*?)(?:<\/think>|$)/g)) {
    parts.push(match[1]?.trim() ?? '');
  }
  return parts.filter(Boolean).join('\n');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads `{"name": …, "arguments": …}` the way Qwen and Hermes models write it. */
function callFromJson(text: string, index: number): ToolCall | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value['name'] !== 'string') {
    return null;
  }
  const args = value['arguments'] ?? value['parameters'] ?? {};
  return {
    id: `call_text_${String(index)}`,
    name: value['name'],
    arguments: typeof args === 'string' ? args : JSON.stringify(args),
  };
}

/** A parameter value as written in XML: JSON when it parses (numbers, lists), else text. */
function xmlValue(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return trimmed;
  }
}

/**
 * Reads `<function=name><parameter=key>value</parameter></function>`, the
 * XML form LFM3 and Qwen3-Coder use.
 */
function callFromXml(text: string, index: number): ToolCall | null {
  const fn = /<function=([\w.-]+)>([\s\S]*?)(?:<\/function>|$)/.exec(text);
  if (!fn?.[1]) {
    return null;
  }
  const args: Record<string, unknown> = {};
  for (const param of (fn[2] ?? '').matchAll(/<parameter=([\w.-]+)>([\s\S]*?)<\/parameter>/g)) {
    if (param[1]) {
      args[param[1]] = xmlValue(param[2] ?? '');
    }
  }
  return { id: `call_text_${String(index)}`, name: fn[1], arguments: JSON.stringify(args) };
}

/**
 * Tool calls written as text: `<tool_call>{…}</tool_call>` blocks (JSON or
 * XML inside), or a reply that is nothing but such a JSON object naming one
 * of the tools.
 */
export function toolCallsInText(raw: string, toolNames: ReadonlySet<string>): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const match of raw.matchAll(TOOL_CALL)) {
    const inner = match[1] ?? '';
    const call = callFromJson(inner, calls.length) ?? callFromXml(inner, calls.length);
    if (call && toolNames.has(call.name)) {
      calls.push(call);
    }
  }
  if (calls.length === 0) {
    // Only a tool's name, e.g. "progress_summary" or "next_step()".
    const name = visibleText(raw).replace(/\(\s*\)$/, '');
    if (toolNames.has(name)) {
      return [{ id: 'call_text_0', name, arguments: '{}' }];
    }
    const bare = openedInPrompt(raw)
      .replace(THINK, '')
      .trim()
      .replace(/^```(?:json)?\s*|\s*```$/g, '');
    if (bare.startsWith('{') && bare.endsWith('}')) {
      const call = callFromJson(bare, 0);
      if (call && toolNames.has(call.name)) {
        calls.push(call);
      }
    }
  }
  return calls;
}

interface PartialCall {
  id: string;
  name: string;
  arguments: string;
}

const FINISH: Record<string, FinishReason> = {
  stop: 'stop',
  length: 'length',
  tool_calls: 'tool_calls',
  function_call: 'tool_calls',
};

/** Collects OpenAI chat-completion chunks (or one whole completion). */
export class ReplyAccumulator {
  private raw = '';
  private reasoningField = '';
  private readonly calls: PartialCall[] = [];
  private finishReason: FinishReason = 'stop';
  private usage: ChatResult['usage'] = null;

  constructor(private readonly toolNames: ReadonlySet<string> = new Set()) {}

  /** Adds one chunk; returns true when it changed the visible text. */
  add(chunk: unknown): boolean {
    if (!isRecord(chunk)) {
      return false;
    }
    const usage = chunk['usage'];
    if (isRecord(usage) && typeof usage['prompt_tokens'] === 'number') {
      this.usage = {
        prompt: usage['prompt_tokens'],
        completion: typeof usage['completion_tokens'] === 'number' ? usage['completion_tokens'] : 0,
      };
    }
    const choices = chunk['choices'];
    const choice: unknown = Array.isArray(choices) ? choices[0] : undefined;
    if (!isRecord(choice)) {
      return false;
    }
    // A later trailer must not turn an interrupted batch into a success.
    const reason = choice['finish_reason'];
    if (
      typeof reason === 'string' &&
      this.finishReason !== 'length' &&
      this.finishReason !== 'other'
    ) {
      this.finishReason = Object.hasOwn(FINISH, reason) ? (FINISH[reason] ?? 'other') : 'other';
    }
    // Streaming servers send `delta`; a server that ignored stream:true sends `message`.
    const delta = isRecord(choice['delta'])
      ? choice['delta']
      : isRecord(choice['message'])
        ? choice['message']
        : null;
    if (!delta) {
      return false;
    }
    let changed = false;
    if (typeof delta['content'] === 'string' && delta['content'] !== '') {
      this.raw += delta['content'];
      changed = true;
    }
    for (const key of ['reasoning_content', 'reasoning']) {
      if (typeof delta[key] === 'string') {
        this.reasoningField += delta[key];
      }
    }
    const toolCalls = delta['tool_calls'];
    if (Array.isArray(toolCalls)) {
      for (const [position, piece] of toolCalls.entries()) {
        this.addCallPiece(piece, position);
      }
    }
    return changed;
  }

  private addCallPiece(piece: unknown, position: number): void {
    if (!isRecord(piece)) {
      return;
    }
    const index = typeof piece['index'] === 'number' ? piece['index'] : position;
    const call = (this.calls[index] ??= { id: '', name: '', arguments: '' });
    if (typeof piece['id'] === 'string' && piece['id'] !== '') {
      call.id = piece['id'];
    }
    const fn = piece['function'];
    if (isRecord(fn)) {
      if (typeof fn['name'] === 'string') {
        // Most servers send the name once; a few repeat it with every piece.
        call.name = call.name === fn['name'] ? call.name : call.name + fn['name'];
      }
      if (typeof fn['arguments'] === 'string') {
        call.arguments += fn['arguments'];
      } else if (isRecord(fn['arguments'])) {
        call.arguments = JSON.stringify(fn['arguments']);
      }
    }
  }

  /** The visible reply so far. */
  get text(): string {
    return visibleText(this.raw);
  }

  result(ms: number): ChatResult {
    let toolCalls: ToolCall[] = this.calls
      .filter((call) => call.name !== '')
      .map((call, index) => ({
        id: call.id || `call_${String(index)}`,
        name: call.name,
        arguments: call.arguments.trim() === '' ? '{}' : call.arguments,
      }));
    let content = visibleText(this.raw);
    if (toolCalls.length === 0) {
      toolCalls = toolCallsInText(this.raw, this.toolNames);
      if (toolCalls.length > 0 && !this.raw.includes('<tool_call>')) {
        // The whole reply was the call: there is nothing to show.
        content = '';
      }
    }
    const reasoning = [this.reasoningField.trim(), thinkingIn(this.raw)].filter(Boolean).join('\n');
    // A parseable call can be the first item in a truncated batch.
    const reason = this.finishReason;
    const finish = reason === 'stop' && toolCalls.length > 0 ? 'tool_calls' : reason;
    return { content, reasoning, toolCalls, finish, usage: this.usage, ms };
  }
}

/**
 * The JSON payloads of a server-sent-events stream, as they arrive. Stops at
 * `[DONE]` or the end of the stream; lines that are not JSON are skipped.
 */
export async function* sseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = done ? '' : (lines.pop() ?? '');
      for (const line of lines) {
        if (!line.startsWith('data:')) {
          continue;
        }
        const data = line.slice(5).trim();
        if (data === '[DONE]') {
          return;
        }
        try {
          yield JSON.parse(data) as unknown;
        } catch {
          // A keep-alive or a comment: not part of the reply.
        }
      }
      if (done) {
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
