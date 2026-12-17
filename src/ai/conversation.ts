import type { Dictionary } from '../engines/dictionary/dictionary';
import { notWords } from './facts';
import { attachmentTokens } from './media';
import { runTool, type ToolContext, type ToolOutcome } from './tools';
import {
  AiError,
  type ChatMessage,
  type ChatProvider,
  type ChatResult,
  type ToolCall,
  type ToolDefinition,
} from './types';

/**
 * One turn of a conversation with tools: ask the model, run the tools it
 * calls, give it their results, and repeat until it answers in words. Older
 * messages are left out when the conversation outgrows the model's context.
 */

/** Rough tokens in a text: one per Chinese character, one per four other characters. */
export function estimateTokens(text: string): number {
  let han = 0;
  for (const char of text) {
    if (char.charCodeAt(0) > 0x2e7f) {
      han += 1;
    }
  }
  return han + Math.ceil((text.length - han) / 4);
}

function messageTokens(message: ChatMessage): number {
  const calls =
    message.role === 'assistant'
      ? (message.toolCalls ?? []).reduce(
          (sum, call) => sum + estimateTokens(call.name + call.arguments),
          0,
        )
      : 0;
  const media =
    message.role === 'user'
      ? (message.attachments ?? []).reduce((sum, item) => sum + attachmentTokens(item), 0)
      : 0;
  return estimateTokens(message.content) + calls + media + 4;
}

/**
 * An earlier question without its picture or clip: a note in its place. Small
 * models mix up an old picture with a new one, and the reply that followed
 * already says what was in it.
 */
export function withoutMedia(message: ChatMessage): ChatMessage {
  if (message.role !== 'user' || !message.attachments || message.attachments.length === 0) {
    return message;
  }
  const names = message.attachments
    .map((item) => `${item.kind === 'image' ? 'picture' : 'sound clip'} ${item.name}`)
    .join(', ');
  return { role: 'user', content: `${message.content}\n[Attached then: ${names}]` };
}

/** A tool result in an older turn is cut to this many characters. */
const OLD_RESULT_CHARS = 600;

/**
 * The most recent messages that fit in the budget. A tool result is never
 * kept without the request that asked for it, and the kept part always starts
 * with something the learner said.
 */
export function fitHistory(history: readonly ChatMessage[], budget: number): ChatMessage[] {
  // Trim tool results before the last user message: the model has used them.
  const lastUser = history.map((message) => message.role).lastIndexOf('user');
  const trimmed = history.map((message, index) =>
    message.role === 'tool' && index < lastUser && message.content.length > OLD_RESULT_CHARS
      ? { ...message, content: `${message.content.slice(0, OLD_RESULT_CHARS)}…` }
      : message,
  );
  let used = 0;
  let start = trimmed.length;
  for (let index = trimmed.length - 1; index >= 0; index -= 1) {
    const cost = messageTokens(trimmed[index] as ChatMessage);
    if (used + cost > budget && start < trimmed.length) {
      break;
    }
    used += cost;
    start = index;
  }
  // Begin at a message from the learner, never in the middle of a tool exchange.
  while (start < trimmed.length && trimmed[start]?.role !== 'user') {
    start += 1;
  }
  if (start >= trimmed.length) {
    // Not even the last question fits: keep it alone.
    const last = trimmed[lastUser];
    return last ? [last] : [];
  }
  return trimmed.slice(start);
}

export interface ToolEvent {
  call: ToolCall;
  outcome: ToolOutcome;
}

export interface TurnOptions {
  provider: ChatProvider;
  system: string;
  /** Earlier messages and the learner's new one, oldest first. */
  history: readonly ChatMessage[];
  tools: readonly ToolDefinition[];
  ctx: ToolContext;
  /** The model's context in tokens. */
  context: number;
  signal?: AbortSignal;
  onText?: (text: string) => void;
  onTool?: (event: ToolEvent) => void;
  /** Model calls per turn at most, so a confused model cannot loop forever. */
  maxRounds?: number;
  temperature?: number;
}

export interface TurnResult {
  /** The messages this turn added: tool requests, their results, the answer. */
  added: ChatMessage[];
  final: ChatResult;
  /** The reply to show: the model's, or the tools' own summaries when it gave none. */
  reply: string;
  /** True when the reply was made from tool summaries. */
  fallback: boolean;
  rounds: number;
  /** Tokens the model wrote over all rounds. */
  completionTokens: number;
  /** What the tools returned this turn, to check the reply's numbers against. */
  toolResults: string[];
}

/** Tokens kept free for the reply. */
const REPLY_TOKENS = 768;

/** A reply that is only markup or a tool's name, not words for the learner. */
function isEmptyReply(text: string, toolNames: ReadonlySet<string>): boolean {
  const trimmed = text.trim();
  return (
    trimmed === '' ||
    toolNames.has(trimmed.replace(/\(\)$/, '')) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}'))
  );
}

/** A server's complaint that the model wrote a tool call it could not read. */
function brokenToolCall(error: unknown): boolean {
  return (
    error instanceof AiError && error.kind === 'server' && /tool call|parse/i.test(error.message)
  );
}

const RETRY_NOTE =
  'Your last tool call was not valid JSON. Call the tool again with shorter arguments, or answer in words.';

/**
 * Asks the model once, and again if the server could not read its tool call
 * (small models sometimes break the JSON of a long note): first with a hint
 * and a cooler temperature, then without tools so it answers in words.
 */
async function askWithRetry(options: TurnOptions, messages: ChatMessage[]): Promise<ChatResult> {
  const base = {
    maxTokens: REPLY_TOKENS,
    ...(options.signal ? { signal: options.signal } : {}),
    ...(options.onText ? { onText: options.onText } : {}),
  };
  try {
    return await options.provider.chat({
      ...base,
      messages,
      tools: options.tools,
      temperature: options.temperature ?? 0.4,
    });
  } catch (error) {
    if (!brokenToolCall(error)) {
      throw error;
    }
  }
  const hinted: ChatMessage[] = [...messages, { role: 'system', content: RETRY_NOTE }];
  try {
    return await options.provider.chat({
      ...base,
      messages: hinted,
      tools: options.tools,
      temperature: 0.1,
    });
  } catch (error) {
    if (!brokenToolCall(error)) {
      throw error;
    }
  }
  return await options.provider.chat({ ...base, messages: hinted, temperature: 0.1 });
}

// Preserve whitespace inside values and ignore the order of named arguments.
function callKey(call: ToolCall) {
  let args = call.arguments.trim() || '{}';
  try {
    const parsed: unknown = JSON.parse(args);
    // Reorder each object independently so nested diagram fields stay in the key.
    args = JSON.stringify(parsed, (_key, value: unknown) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      const record = value as Record<string, unknown>;
      return Object.fromEntries(
        Object.keys(record)
          .sort()
          .map((key) => [key, record[key]]),
      );
    });
  } catch {
    // Invalid JSON is reported by runTool.
  }
  return JSON.stringify([call.name, args]);
}

export async function runTurn(options: TurnOptions): Promise<TurnResult> {
  const maxRounds = options.maxRounds ?? 5;
  const added: ChatMessage[] = [];
  const toolNames = new Set(options.tools.map((tool) => tool.name));
  const toolTokens = estimateTokens(JSON.stringify(options.tools));
  const budget = Math.max(
    256,
    options.context - REPLY_TOKENS - estimateTokens(options.system) - toolTokens,
  );
  /** Calls already run this turn, by name and arguments: a small model may repeat one. */
  const ran = new Map<string, ToolOutcome>();
  const failedWrites = new Map<string, ToolOutcome>();
  const summaries: string[] = [];
  const toolResults: string[] = [];
  let final: ChatResult | null = null;
  let rounds = 0;
  let completionTokens = 0;
  while (rounds < maxRounds) {
    rounds += 1;
    const messages: ChatMessage[] = [
      { role: 'system', content: options.system },
      ...fitHistory([...options.history, ...added], budget),
    ];
    // After a storage failure use verified summaries for display and history.
    // Still allow other tools, e.g. a fallback the learner requested.
    const request = failedWrites.size
      ? { ...options, tools: options.tools.filter((t) => !failedWrites.has(t.name)) }
      : options;
    if (failedWrites.size) delete request.onText;
    const result = await askWithRetry(request, messages);
    final = result;
    completionTokens += result.usage?.completion ?? 0;
    if (result.toolCalls.length === 0 || rounds === maxRounds) {
      if (!failedWrites.size) added.push({ role: 'assistant', content: result.content });
      break;
    }
    added.push({
      role: 'assistant',
      content: failedWrites.size ? '' : result.content,
      toolCalls: result.toolCalls,
    });
    let fresh = 0;
    for (const call of result.toolCalls) {
      if (options.signal?.aborted) {
        break;
      }
      const key = callKey(call);
      const before = ran.get(key);
      let content: string;
      const failed = failedWrites.get(call.name);
      if (failed) {
        content = JSON.stringify(failed.result);
      } else if (before) {
        content = JSON.stringify({
          summary: before.summary,
          note: 'You already did this. Now answer the learner in words.',
        });
      } else {
        fresh += 1;
        const reason = 'This action is unavailable for this request.';
        const outcome: ToolOutcome = toolNames.has(call.name)
          ? await runTool(call.name, call.arguments, options.ctx)
          : { ok: false, summary: reason, result: { error: reason } };
        if (outcome.writeFailed) failedWrites.set(call.name, outcome);
        ran.set(key, outcome);
        summaries.push(outcome.summary);
        options.onTool?.({ call, outcome });
        content = JSON.stringify(outcome.result);
        toolResults.push(content);
      }
      added.push({ role: 'tool', toolCallId: call.id, name: call.name, content });
    }
    if (fresh === 0) {
      // Only repeats: the model is going round in circles.
      break;
    }
  }
  const answer = final?.content ?? '';
  const fallback =
    failedWrites.size > 0 || (isEmptyReply(answer, toolNames) && summaries.length > 0);
  const reply = fallback ? [...new Set(summaries)].join(' ') : answer;
  if (failedWrites.size && final) {
    added.push({ role: 'assistant', content: reply });
    final = { ...final, content: reply, toolCalls: [], reasoning: '' };
  }
  return {
    added,
    final: final as ChatResult,
    reply,
    fallback,
    rounds,
    completionTokens,
    toolResults,
  };
}

/** Chinese in a reply that the dictionary does not know (see facts.ts for every check). */
export function unknownChinese(text: string, dictionary: Dictionary): string[] {
  return notWords(text, dictionary);
}
