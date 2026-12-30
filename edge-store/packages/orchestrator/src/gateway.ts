import { ApiError, type AnyEndpoint, type EndpointArgs, type EndpointInput, type EndpointOutput } from '@edge/api';
import { toApiError } from './errors';
import type { Log } from './log';

type Handler<E extends AnyEndpoint> = (args: EndpointArgs<E>) => EndpointOutput<E> | Promise<EndpointOutput<E>>;
export interface Route {
  endpoint: AnyEndpoint;
  run: Handler<AnyEndpoint>;
}
/** Answers one endpoint of the contract. `run` gets checked input and must return what the contract promises. */
export const route = <E extends AnyEndpoint>(endpoint: E, run: Handler<E>): Route => ({ endpoint, run: run as unknown as Handler<AnyEndpoint> });

/** Slower than this is worth a line in the log. */
const SLOW_MS = 1000;
const REQUEST_ID = /^[\w-]{8,64}$/;

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    throw new ApiError(404, 'not_found', 'There is nothing at this address.');
  }
};

/**
 * Every request goes the same way: find the endpoint, check the input against the contract, run it, turn any failure into
 * the contract's error shape, log what went wrong. Routes hold no HTTP code and screens hold no knowledge of what answers.
 */
export function createGateway(routes: Route[], { log }: { log: Log }) {
  const byId = new Map(routes.map((r) => [r.endpoint.id, r]));
  if (byId.size !== routes.length) throw new Error('Two routes answer the same endpoint.');
  const table = routes.map((r) => ({ ...r, path: new RegExp(`^${r.endpoint.path.replace(/\{(\w+)\}/g, '(?<$1>[^/]+)')}$`) }));

  function check(e: AnyEndpoint, input: { params?: unknown; query?: unknown; body?: unknown }) {
    const part = (name: 'params' | 'query' | 'body') => {
      const r = e[name]?.safeParse(input[name] ?? (name === 'query' ? {} : undefined));
      if (r && !r.success) throw new ApiError(422, 'invalid_request', 'Some of this request was not understood.', r.error.issues);
      return r?.data;
    };
    return { params: part('params'), query: part('query'), body: part('body') } as EndpointArgs<AnyEndpoint>;
  }

  async function run(r: Route, input: Parameters<typeof check>[1], requestId?: string) {
    const from = performance.now();
    try {
      return await r.run(check(r.endpoint, input));
    } catch (e) {
      const error = toApiError(e);
      if (error.status >= 500) log('error', 'request.failed', { endpoint: r.endpoint.id, requestId, status: error.status, cause: e instanceof Error ? `${e.name}: ${e.message}` : String(e) });
      throw error;
    } finally {
      const ms = Math.round(performance.now() - from);
      if (ms > SLOW_MS) log('warn', 'request.slow', { endpoint: r.endpoint.id, requestId, ms });
    }
  }

  return {
    /** For server components. Throws ApiError, like `call` does in the browser. */
    async call<E extends AnyEndpoint>(endpoint: E, input: EndpointInput<E> = {} as EndpointInput<E>): Promise<EndpointOutput<E>> {
      const r = byId.get(endpoint.id);
      if (!r) throw new ApiError(501, 'not_implemented', `Nothing answers ${endpoint.id} yet.`);
      return endpoint.response.parse(await run(r, input)) as EndpointOutput<E>;
    },

    /** For the HTTP route. `path` is the contract's, e.g. "/store/products". The browser checks the answer against the contract. */
    async handle(req: Request, path: string): Promise<Response> {
      const given = req.headers.get('x-request-id');
      const requestId = given && REQUEST_ID.test(given) ? given : crypto.randomUUID();
      const headers: Record<string, string> = { 'X-Request-Id': requestId };
      try {
        const hits = table.flatMap((r) => ({ r, m: r.path.exec(path) })).filter((x) => x.m);
        if (!hits.length) throw new ApiError(404, 'not_found', 'There is nothing at this address.');
        const hit = hits.find((x) => x.r.endpoint.method === req.method);
        if (!hit) throw new ApiError(405, 'method_not_allowed', 'This address does not take that kind of request.');
        const params = Object.fromEntries(Object.entries(hit.m!.groups ?? {}).map(([k, v]) => [k, decode(v!)]));
        const query = Object.fromEntries(new URL(req.url).searchParams);
        const text = hit.r.endpoint.body ? await req.text() : '';
        let body: unknown;
        try {
          body = text ? JSON.parse(text) : undefined;
        } catch {
          throw new ApiError(400, 'invalid_json', 'This request was not understood.');
        }
        const out = await run(hit.r, { params, query, body }, requestId);
        // Pages may sit behind a passcode and answers may become personal, so only this browser keeps them.
        return Response.json(out, { headers: { ...headers, 'Cache-Control': req.method === 'GET' ? 'private, max-age=60' : 'no-store' } });
      } catch (e) {
        const { status, code, message, details } = toApiError(e);
        return Response.json({ error: { code, message, details } }, { status, headers: { ...headers, 'Cache-Control': 'no-store', ...(status === 503 ? { 'Retry-After': '5' } : {}) } });
      }
    },
  };
}
