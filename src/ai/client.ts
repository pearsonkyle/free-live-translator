import { toBase64 } from './media';
import { ReplyAccumulator, sseEvents } from './stream';
import {
  AiError,
  type Attachment,
  type ChatMessage,
  type ChatProvider,
  type ChatRequest,
  type ChatResult,
  type ToolDefinition,
} from './types';

/**
 * A model on a server that speaks the OpenAI chat API: LM Studio, Ollama,
 * llama.cpp's llama-server, or anything else on this computer, the local
 * network or a VPN. Only the address the learner typed is ever contacted.
 */

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * The server address in a standard form: a scheme, no trailing slash, and
 * `/v1` when only a host was given. Returns null for anything that is not an
 * http(s) address.
 */
export function normaliseBaseUrl(input: string): string | null {
  let text = input.trim();
  if (text === '') {
    return null;
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    text = `http://${text}`;
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  let path = url.pathname.replace(/\/+$/, '');
  path = path.replace(/\/(chat\/completions|completions|models)$/, '');
  if (path === '') {
    path = '/v1';
  }
  return `${url.protocol}//${url.host}${path}`;
}

export function isLocalHost(baseUrl: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(baseUrl).hostname);
  } catch {
    return false;
  }
}

/**
 * An address on the home network or a VPN: private IPv4 ranges, Tailscale's
 * 100.64/10, link-local, IPv6 unique-local, and .local names.
 */
export function isPrivateHost(baseUrl: string): boolean {
  let host: string;
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host.endsWith('.local') || /^\[f[cd][0-9a-f]{2}:/.test(host)) {
    return true;
  }
  const parts = host.split('.').map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }
  const [a = 0, b = 0] = parts;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254)
  );
}

/**
 * True when a secure page will certainly be stopped from calling this
 * address: http on the open internet. Http on this computer is allowed, and
 * http on the local network may be, after a permission prompt, in browsers
 * with Local Network Access (see localNetworkInit).
 */
export function blockedAsMixedContent(baseUrl: string, pageProtocol: string): boolean {
  return (
    pageProtocol === 'https:' &&
    baseUrl.startsWith('http:') &&
    !isLocalHost(baseUrl) &&
    !isPrivateHost(baseUrl)
  );
}

/**
 * Tells browsers with Local Network Access that this request is meant for the
 * local network, which lets a secure page (such as the GitHub Pages site)
 * call an http server there once the learner allows it. Other browsers ignore
 * the field.
 */
export function localNetworkInit(baseUrl: string): Record<string, string> {
  return isPrivateHost(baseUrl) ? { targetAddressSpace: 'local' } : {};
}

export interface ServerOptions {
  baseUrl: string;
  apiKey?: string;
  /** Model id; empty means the server's first model. */
  model: string;
  fetchFn?: FetchFn;
  /** The page's own protocol, to explain mixed-content blocks. */
  pageProtocol?: string;
  /** Extra fields for every request, e.g. turning thinking off for Qwen 3. */
  extraBody?: Record<string, unknown>;
}

function headers(apiKey: string | undefined): Record<string, string> {
  const out: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) {
    out['Authorization'] = `Bearer ${apiKey}`;
  }
  return out;
}

function failure(error: unknown, signal: AbortSignal | undefined): AiError {
  if (error instanceof AiError) {
    return error;
  }
  if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
    return new AiError('aborted', 'Stopped.');
  }
  return new AiError(
    'unreachable',
    'Could not reach the server. Is it running, and does it allow this page (CORS)?',
  );
}

async function statusError(response: Response): Promise<AiError> {
  let detail = '';
  try {
    detail = (await response.text()).slice(0, 200);
  } catch {
    // The body is not needed to explain the status.
  }
  const status = String(response.status);
  if (response.status === 401 || response.status === 403) {
    return new AiError('auth', `The server wants an API key (HTTP ${status}).`);
  }
  if (response.status === 404) {
    return new AiError(
      'not-found',
      `Nothing at that address (HTTP ${status}). Check the /v1 part.`,
    );
  }
  return new AiError('server', `The server answered HTTP ${status}${detail ? `: ${detail}` : ''}`);
}

/**
 * A message's pictures and sound with its text. Servers take the OpenAI parts
 * (a data URL, base64 audio); wllama takes the bytes themselves.
 */
function userContent(
  content: string,
  attachments: readonly Attachment[],
  media: 'openai' | 'wllama',
): unknown[] {
  const parts: unknown[] = attachments.map((attachment) => {
    if (media === 'wllama') {
      return { type: attachment.kind, data: attachment.data };
    }
    return attachment.kind === 'image'
      ? {
          type: 'image_url',
          image_url: { url: `data:${attachment.mime};base64,${toBase64(attachment.data)}` },
        }
      : { type: 'input_audio', input_audio: { data: toBase64(attachment.data), format: 'wav' } };
  });
  return [...parts, { type: 'text', text: content }];
}

/** Messages in the OpenAI wire format (or wllama's, for pictures and sound). */
export function toWire(
  messages: readonly ChatMessage[],
  media: 'openai' | 'wllama' = 'openai',
): Record<string, unknown>[] {
  return messages.map((message) => {
    switch (message.role) {
      case 'user':
        return message.attachments && message.attachments.length > 0
          ? { role: 'user', content: userContent(message.content, message.attachments, media) }
          : { role: 'user', content: message.content };
      case 'assistant':
        return message.toolCalls && message.toolCalls.length > 0
          ? {
              role: 'assistant',
              content: message.content,
              tool_calls: message.toolCalls.map((call) => ({
                id: call.id,
                type: 'function',
                function: { name: call.name, arguments: call.arguments },
              })),
            }
          : { role: 'assistant', content: message.content };
      case 'tool':
        return {
          role: 'tool',
          tool_call_id: message.toolCallId,
          name: message.name,
          content: message.content,
        };
      default:
        return { role: message.role, content: message.content };
    }
  });
}

export function toolsWire(tools: readonly ToolDefinition[]): Record<string, unknown>[] {
  return tools.map((tool) => ({
    type: 'function',
    function: { name: tool.name, description: tool.description, parameters: tool.parameters },
  }));
}

/** The model ids the server offers, in its order. */
export async function listModels(
  options: Pick<ServerOptions, 'baseUrl' | 'apiKey' | 'fetchFn' | 'pageProtocol'>,
  signal?: AbortSignal,
): Promise<string[]> {
  const fetchFn = options.fetchFn ?? ((url, init) => globalThis.fetch(url, init));
  if (blockedAsMixedContent(options.baseUrl, options.pageProtocol ?? '')) {
    throw new AiError('mixed-content', 'This secure page cannot call an http address.');
  }
  let response: Response;
  try {
    response = await fetchFn(`${options.baseUrl}/models`, {
      headers: headers(options.apiKey),
      ...localNetworkInit(options.baseUrl),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    throw failure(error, signal);
  }
  if (!response.ok) {
    throw await statusError(response);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AiError('bad-response', 'The server did not answer with JSON.');
  }
  const data = (body as { data?: unknown }).data ?? (body as { models?: unknown }).models;
  if (!Array.isArray(data)) {
    throw new AiError('bad-response', 'The server did not list any models.');
  }
  return data
    .map((item: unknown) =>
      typeof item === 'object' && item !== null
        ? ((item as { id?: unknown; name?: unknown }).id ?? (item as { name?: unknown }).name)
        : null,
    )
    .filter((id): id is string => typeof id === 'string' && id !== '');
}

/** A short name for the server, for the label beside replies. */
function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}

export class ServerProvider implements ChatProvider {
  private readonly fetchFn: FetchFn;

  constructor(private readonly options: ServerOptions) {
    this.fetchFn = options.fetchFn ?? ((url, init) => globalThis.fetch(url, init));
  }

  get label(): string {
    const host = hostOf(this.options.baseUrl);
    return this.options.model ? `${this.options.model} · ${host}` : host;
  }

  async chat(request: ChatRequest): Promise<ChatResult> {
    const { baseUrl, apiKey, model } = this.options;
    if (blockedAsMixedContent(baseUrl, this.options.pageProtocol ?? '')) {
      throw new AiError('mixed-content', 'This secure page cannot call an http address.');
    }
    const started = Date.now();
    const tools = request.tools ?? [];
    const body: Record<string, unknown> = {
      ...this.options.extraBody,
      model: model || undefined,
      messages: toWire(request.messages),
      stream: true,
      stream_options: { include_usage: true },
      temperature: request.temperature ?? 0.4,
      ...(request.maxTokens ? { max_tokens: request.maxTokens } : {}),
      ...(tools.length > 0 ? { tools: toolsWire(tools), tool_choice: 'auto' } : {}),
    };
    let response: Response;
    try {
      response = await this.fetchFn(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: headers(apiKey),
        body: JSON.stringify(body),
        ...localNetworkInit(baseUrl),
        ...(request.signal ? { signal: request.signal } : {}),
      });
    } catch (error) {
      throw failure(error, request.signal);
    }
    if (!response.ok) {
      throw await statusError(response);
    }
    const accumulator = new ReplyAccumulator(new Set(tools.map((tool) => tool.name)));
    try {
      const type = response.headers.get('content-type') ?? '';
      if (!response.body || type.includes('application/json')) {
        accumulator.add(await response.json());
        request.onText?.(accumulator.text);
      } else {
        for await (const event of sseEvents(response.body)) {
          if (accumulator.add(event)) {
            request.onText?.(accumulator.text);
          }
        }
      }
    } catch (error) {
      if (request.signal?.aborted) {
        throw new AiError('aborted', 'Stopped.');
      }
      throw error instanceof AiError
        ? error
        : new AiError('bad-response', 'The reply stopped part way through.');
    }
    return accumulator.result(Date.now() - started);
  }
}
