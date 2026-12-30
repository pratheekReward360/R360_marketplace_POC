import { ApiError, buildPath, type AnyEndpoint, type EndpointArgs, type EndpointInput, type EndpointOutput, type Transport } from '@edge/api';

/**
 * The mock back end. Each domain registers handlers for its endpoints:
 *
 *   handle(store.getProduct, ({ params }) => { ... return product })
 *
 * Inputs are validated against the contract (so the UI can't send what the real back end would reject)
 * and outputs are validated too (so the mock can't drift from the contract).
 */

type Handler<E extends AnyEndpoint> = (args: EndpointArgs<E>) => EndpointOutput<E> | Promise<EndpointOutput<E>>;
type StreamHandler<E extends AnyEndpoint> = (args: EndpointArgs<E>, signal?: AbortSignal) => AsyncIterable<EndpointOutput<E>>;

/** Endpoints a real server answers: no simulated network time on top of the real one. */
export const live = new Set<string>();

/** Brings in the modules that answer an endpoint (see load.ts). Without one, every handler must already be registered. */
type Loader = (id: string, input: object) => Promise<void>;
let loader: Loader | null = null;
export function setLoader(fn: Loader) {
  loader = fn;
}

const handlers = new Map<string, Handler<any>>();
const streams = new Map<string, StreamHandler<any>>();

export function handle<E extends AnyEndpoint>(endpoint: E, fn: Handler<E>) {
  handlers.set(endpoint.id, fn);
}
export function handleStream<E extends AnyEndpoint>(endpoint: E, fn: StreamHandler<E>) {
  streams.set(endpoint.id, fn);
}

/** Throw from a handler to return an API error. */
export function fail(status: number, code: string, message: string, details?: unknown): never {
  throw new ApiError(status, code, message, details);
}

export const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      rej(new DOMException('Aborted', 'AbortError'));
    });
  });

export const config = {
  /** Simulated network time (ms) — keeps skeletons honest. */
  latency: [260, 620] as [number, number],
  validateOutput: true,
};

const jitter = () => config.latency[0] + Math.random() * (config.latency[1] - config.latency[0]);

function parseArgs(e: AnyEndpoint, input: Record<string, any>): any {
  const where = `${e.method} ${buildPath(e.path, input.params)}`;
  const parse = (schema: any, value: unknown, part: string) => {
    if (!schema) return undefined;
    const r = schema.safeParse(value ?? (part === 'query' ? {} : value));
    if (!r.success) fail(422, 'invalid_request', `${where}: invalid ${part}`, r.error.issues);
    return r.data;
  };
  return { params: parse(e.params, input.params, 'params'), query: parse(e.query, input.query, 'query'), body: parse(e.body, input.body, 'body') };
}

export const mockTransport: Transport = {
  async request(e, input, signal) {
    const from = performance.now();
    await loader?.(e.id, input);
    // The time the module took to load counts towards the simulated network time.
    if (!live.has(e.id)) await sleep(Math.max(0, (e.method === 'GET' ? jitter() : jitter() + 150) - (performance.now() - from)), signal);
    const fn = handlers.get(e.id);
    if (!fn) throw new ApiError(501, 'not_implemented', `Mock for ${e.id} is not implemented yet`);
    const out = await fn(parseArgs(e, input as any));
    if (config.validateOutput) {
      const r = e.response.safeParse(out);
      if (!r.success) {
        console.error(`[mock] ${e.id} returned data that breaks the contract`, r.error.issues, out);
        throw new ApiError(500, 'contract_violation', `Mock ${e.id} broke the contract`, r.error.issues);
      }
      return r.data as EndpointOutput<typeof e>;
    }
    return out as EndpointOutput<typeof e>;
  },
  async *stream(e, input, signal) {
    await Promise.all([loader?.(e.id, input), sleep(300, signal)]);
    const fn = streams.get(e.id);
    if (!fn) throw new ApiError(501, 'not_implemented', `Mock stream ${e.id} is not implemented yet`);
    for await (const ev of fn(parseArgs(e, input as any), signal)) {
      yield (config.validateOutput ? e.response.parse(ev) : ev) as EndpointOutput<typeof e>;
    }
  },
};

/** Calls a registered handler directly (no latency) — for one mock domain to read another. */
export async function internal<E extends AnyEndpoint>(e: E, input: EndpointInput<E> = {} as EndpointInput<E>): Promise<EndpointOutput<E>> {
  if (!handlers.has(e.id)) await loader?.(e.id, input);
  const fn = handlers.get(e.id);
  if (!fn) throw new ApiError(501, 'not_implemented', e.id);
  return fn(parseArgs(e, input as any));
}
