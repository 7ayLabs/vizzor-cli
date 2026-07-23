import { readAuth, resolveEngineUrl } from '../config/store.js';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatMetadata {
  locale?: string;
  timezone?: string;
  client?: string;
}

export interface SseEvent {
  event: string;
  data: unknown;
}

export class NotPairedError extends Error {
  constructor() {
    super('Not paired. Run `vizzor setup` to pair your account.');
    this.name = 'NotPairedError';
  }
}

export class EngineError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'EngineError';
    this.status = status;
  }
}

function authToken(): string {
  const rec = readAuth();
  if (!rec) throw new NotPairedError();
  return rec.token;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    'x-vizzor-auth': authToken(),
    'content-type': 'application/json',
    ...extra,
  };
}

/** GET a JSON endpoint on the engine. */
export async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${resolveEngineUrl()}${path}`, { headers: headers() });
  if (!res.ok) throw new EngineError(res.status, await errorText(res));
  return (await res.json()) as T;
}

/** POST a JSON body and return the parsed JSON response. */
export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${resolveEngineUrl()}${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new EngineError(res.status, await errorText(res));
  return (await res.json()) as T;
}

/**
 * POST to /chat and yield decoded SSE events (`text`, `tool_start`,
 * `tool_result`, `done`). The engine builds the persona and the tool
 * catalogue server-side, so the request carries only the conversation and
 * light metadata — never a system prompt or tool list.
 */
export async function* streamChat(
  messages: ChatMessage[],
  opts?: { conversationId?: string; metadata?: ChatMetadata; signal?: AbortSignal },
): AsyncGenerator<SseEvent> {
  const res = await fetch(`${resolveEngineUrl()}/chat`, {
    method: 'POST',
    headers: headers({ accept: 'text/event-stream' }),
    body: JSON.stringify({
      messages,
      conversationId: opts?.conversationId,
      metadata: { client: 'cli', ...opts?.metadata },
    }),
    ...(opts?.signal ? { signal: opts.signal } : {}),
  });

  if (!res.ok || !res.body) {
    throw new EngineError(res.status, await errorText(res));
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sep: number;
      while ((sep = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const parsed = parseFrame(frame);
        if (parsed) yield parsed;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseFrame(frame: string): SseEvent | undefined {
  let event = 'message';
  const dataLines: string[] = [];
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }
  if (dataLines.length === 0) return undefined;
  const raw = dataLines.join('\n');
  let data: unknown = raw;
  try {
    data = JSON.parse(raw);
  } catch {
    /* keep raw string */
  }
  return { event, data };
}

async function errorText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    return body.message ?? body.error ?? `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}
