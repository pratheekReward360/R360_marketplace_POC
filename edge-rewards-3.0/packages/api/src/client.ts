import { buildPath, type AnyEndpoint, type EndpointInput, type EndpointOutput } from './endpoint';

/** Error envelope every endpoint may return: `{ "error": { "code", "message", "details"? } }` */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** Moves requests. Swap the mock transport for `httpTransport` to talk to the real back end. */
export interface Transport {
  request<E extends AnyEndpoint>(endpoint: E, input: EndpointInput<E>, signal?: AbortSignal): Promise<EndpointOutput<E>>;
  stream<E extends AnyEndpoint>(endpoint: E, input: EndpointInput<E>, signal?: AbortSignal): AsyncIterable<EndpointOutput<E>>;
}

let transport: Transport | null = null;
export function setTransport(t: Transport) {
  transport = t;
}
function current(): Transport {
  if (!transport) throw new Error('No API transport set. Call setTransport(httpTransport(...)) or installMocks().');
  return transport;
}

/** Calls an endpoint and returns its typed response. */
export function call<E extends AnyEndpoint>(endpoint: E, input: EndpointInput<E> = {} as EndpointInput<E>, signal?: AbortSignal) {
  return current().request(endpoint, input, signal);
}

/** Opens a server-sent-events stream (AHA!). Yields typed events. */
export function stream<E extends AnyEndpoint>(endpoint: E, input: EndpointInput<E> = {} as EndpointInput<E>, signal?: AbortSignal) {
  return current().stream(endpoint, input, signal);
}

/** Real back end over HTTP + JSON. Bearer token from `getToken`. */
export function httpTransport(opts: { baseUrl: string; getToken?: () => string | null | undefined }): Transport {
  const url = (e: AnyEndpoint, input: Record<string, any>) => {
    const u = new URL(opts.baseUrl.replace(/\/$/, '') + buildPath(e.path, input.params));
    for (const [k, v] of Object.entries(input.query ?? {})) {
      if (v === undefined || v === null || v === '') continue;
      if (Array.isArray(v)) v.forEach((x) => u.searchParams.append(k, String(x)));
      else u.searchParams.set(k, String(v));
    }
    return u.toString();
  };
  const headers = (accept: string) => {
    const h: Record<string, string> = { Accept: accept };
    const t = opts.getToken?.();
    if (t) h.Authorization = `Bearer ${t}`;
    return h;
  };
  const fail = async (res: Response) => {
    let body: any = null;
    try {
      body = await res.json();
    } catch {}
    throw new ApiError(res.status, body?.error?.code ?? 'http_error', body?.error?.message ?? res.statusText, body?.error?.details);
  };

  return {
    async request(e, input, signal) {
      const i = input as Record<string, any>;
      const res = await fetch(url(e, i), {
        method: e.method,
        headers: { ...headers('application/json'), ...(i.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        body: i.body !== undefined ? JSON.stringify(i.body) : undefined,
        signal,
      });
      if (!res.ok) await fail(res);
      if (res.status === 204) return undefined as any;
      const json = await res.json();
      return e.response.parse(json);
    },
    async *stream(e, input, signal) {
      const i = input as Record<string, any>;
      const res = await fetch(url(e, i), {
        method: e.method,
        headers: { ...headers('text/event-stream'), 'Content-Type': 'application/json' },
        body: i.body !== undefined ? JSON.stringify(i.body) : undefined,
        signal,
      });
      if (!res.ok || !res.body) await fail(res);
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let idx: number;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const data = chunk
            .split('\n')
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.slice(5).trim())
            .join('\n');
          if (data && data !== '[DONE]') yield e.response.parse(JSON.parse(data)) as EndpointOutput<typeof e>;
        }
      }
    },
  };
}
