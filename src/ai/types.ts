/**
 * The shapes shared by every way of reaching a language model: a server that
 * speaks the OpenAI chat API (LM Studio, Ollama, llama.cpp, a VPN address) or
 * a small model running in this browser. Both take the same messages and give
 * back the same result, so the assistant does not care which one answers.
 */

export interface ToolCall {
  id: string;
  name: string;
  /** JSON text, as the model wrote it; parsed and checked by the tool itself. */
  arguments: string;
}

export type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; content: string; toolCallId: string; name: string };

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema of the arguments object. */
  parameters: Record<string, unknown>;
}

export interface ChatRequest {
  messages: readonly ChatMessage[];
  tools?: readonly ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  /** Called with the visible reply so far, as it streams in. */
  onText?: (text: string) => void;
}

export type FinishReason = 'stop' | 'length' | 'tool_calls' | 'other';

export interface ChatResult {
  /** The visible reply: thinking and tool-call markup removed. */
  content: string;
  /** What the model thought before answering, when it says so. */
  reasoning: string;
  toolCalls: ToolCall[];
  finish: FinishReason;
  usage: { prompt: number; completion: number } | null;
  /** Wall time of the request. */
  ms: number;
}

export interface ChatProvider {
  /** Shown beside replies, e.g. "qwen3-4b on 192.168.1.68". */
  readonly label: string;
  chat(request: ChatRequest): Promise<ChatResult>;
}

/** Why a request failed, so that the page can say what to do about it. */
export type AiErrorKind =
  | 'mixed-content'
  | 'unreachable'
  | 'auth'
  | 'not-found'
  | 'server'
  | 'bad-response'
  | 'aborted'
  | 'no-model';

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'AiError';
  }
}
