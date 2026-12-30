import type * as z from 'zod';
import type { MedusaConfig } from '../config';
import { UpstreamError } from '../errors';
import type { Log } from '../log';

const TIMEOUT_MS = 10_000;
const TRIES = 3;
const MAX_WAIT_MS = 5000;

type Query = Record<string, string | number | undefined>;
export interface MedusaClient {
  /** Reads from the Store API and checks the answer has the shape we rely on. */
  get<S extends z.ZodType>(path: string, query: Query, shape: S): Promise<z.output<S>>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const worthRetrying = (e: UpstreamError) => e.reason === 'timeout' || e.reason === 'network' || e.status === 429 || (e.status ?? 0) >= 500;

/** Medusa's Store API over HTTP, which is the only protocol it speaks. Reads are tried again when the failure may pass. */
export function createMedusaClient(config: Pick<MedusaConfig, 'url' | 'publishableKey'>, deps: { log: Log; fetch?: typeof fetch; waitMs?: number }): MedusaClient {
  const { log, waitMs = 250 } = deps;
  const base = config.url.replace(/\/$/, '');

  async function once<S extends z.ZodType>(path: string, url: string, shape: S): Promise<{ ok: z.output<S> } | { error: UpstreamError; after?: number }> {
    let res: Response;
    let body: unknown;
    try {
      res = await (deps.fetch ?? fetch)(url, { headers: { Accept: 'application/json', 'x-publishable-api-key': config.publishableKey }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
      body = await res.json().catch((e) => {
        if (e instanceof SyntaxError) return null;
        throw e;
      });
    } catch (e) {
      const timeout = e instanceof Error && e.name === 'TimeoutError';
      return { error: new UpstreamError('medusa', timeout ? 'timeout' : 'network', `GET ${path}: ${timeout ? `no answer in ${TIMEOUT_MS / 1000} s` : 'could not connect'}`) };
    }
    if (!res.ok) {
      const message = (body as { message?: unknown } | null)?.message;
      const after = Number(res.headers.get('retry-after')) * 1000 || undefined;
      return { error: new UpstreamError('medusa', 'http', `GET ${path}: ${res.status}${typeof message === 'string' ? ` ${message.slice(0, 200)}` : ''}`, res.status), after };
    }
    const parsed = shape.safeParse(body);
    if (!parsed.success) {
      const [issue] = parsed.error.issues;
      return { error: new UpstreamError('medusa', 'invalid', `GET ${path}: unexpected answer at "${issue!.path.join('.')}": ${issue!.message}`) };
    }
    return { ok: parsed.data };
  }

  return {
    async get(path, query, shape) {
      const search = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])));
      for (let attempt = 1; ; attempt++) {
        const r = await once(path, `${base}${path}?${search}`, shape);
        if ('ok' in r) return r.ok;
        if (attempt >= TRIES || !worthRetrying(r.error)) throw r.error;
        // Longer each time, and not all at the same moment.
        const wait = Math.min(MAX_WAIT_MS, r.after ?? waitMs * 2 ** (attempt - 1) * (1 + Math.random()));
        log('warn', 'medusa.retry', { path, attempt, waitMs: Math.round(wait), cause: r.error.message });
        await sleep(wait);
      }
    },
  };
}
