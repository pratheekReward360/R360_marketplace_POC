import type { z } from 'zod';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type ZodAny = z.ZodType;

/**
 * One API endpoint. The contract is the single source of truth:
 *  - the web/app client calls it with `call(endpoint, input)`
 *  - the mock back end implements it (`packages/mocks`)
 *  - `pnpm openapi` turns every endpoint into an OpenAPI 3.1 document for the real back end.
 */
export interface Endpoint<
  P extends ZodAny | undefined = ZodAny | undefined,
  Q extends ZodAny | undefined = ZodAny | undefined,
  B extends ZodAny | undefined = ZodAny | undefined,
  R extends ZodAny = ZodAny,
> {
  /** Stable id, "domain.action" — also the React Query key prefix. */
  id: string;
  method: Method;
  /** OpenAPI-style path, e.g. "/store/products/{id}" */
  path: string;
  summary: string;
  /** OpenAPI tag (domain) */
  tag: string;
  description?: string;
  params?: P;
  query?: Q;
  body?: B;
  response: R;
  /** Defaults to true: needs the signed-in customer. */
  auth?: boolean;
  /** Server-sent events stream instead of a JSON response (AHA!). `response` describes one event. */
  stream?: boolean;
}

export type AnyEndpoint = Endpoint<ZodAny | undefined, ZodAny | undefined, ZodAny | undefined, ZodAny>;

type In<S> = S extends ZodAny ? z.input<S> : never;
type Out<S> = S extends ZodAny ? z.output<S> : never;

/** What the caller passes. Keys only exist when the endpoint defines them.
 *  (Inferred from the endpoint's type arguments — the optional properties would otherwise include `undefined`.) */
export type EndpointInput<E extends AnyEndpoint> =
  E extends Endpoint<infer P, infer Q, infer B, ZodAny>
    ? ([P] extends [ZodAny] ? { params: In<P> } : {}) & ([Q] extends [ZodAny] ? { query?: In<Q> } : {}) & ([B] extends [ZodAny] ? { body: In<B> } : {})
    : never;

/** Parsed (output) version of the input — what a handler receives. */
export type EndpointArgs<E extends AnyEndpoint> = {
  params: Out<E['params']>;
  query: Out<E['query']>;
  body: Out<E['body']>;
};

export type EndpointOutput<E extends AnyEndpoint> = z.output<E['response']>;

export function endpoint<
  P extends ZodAny | undefined = undefined,
  Q extends ZodAny | undefined = undefined,
  B extends ZodAny | undefined = undefined,
  R extends ZodAny = ZodAny,
>(def: Endpoint<P, Q, B, R>): Endpoint<P, Q, B, R> {
  return def;
}

/** Fills "{id}" placeholders. */
export function buildPath(path: string, params?: Record<string, unknown>) {
  return path.replace(/\{(\w+)\}/g, (_, k: string) => encodeURIComponent(String(params?.[k] ?? '')));
}
