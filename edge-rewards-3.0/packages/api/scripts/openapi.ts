/**
 * Generates the OpenAPI 3.1 document for the back-end team from the contract.
 * Run: pnpm openapi  →  writes docs/openapi.json (repo root)
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDocument, type ZodOpenApiPathsObject } from 'zod-openapi';
import * as contract from '../src/contract';
import { ErrorBody } from '../src/contract/common';
import type { AnyEndpoint } from '../src/endpoint';

const isEndpoint = (v: unknown): v is AnyEndpoint =>
  !!v && typeof v === 'object' && 'id' in v && 'method' in v && 'path' in v && 'response' in v;

const endpoints: AnyEndpoint[] = [];
for (const ns of Object.values(contract)) {
  if (ns && typeof ns === 'object') for (const v of Object.values(ns)) if (isEndpoint(v)) endpoints.push(v);
}

const paths: ZodOpenApiPathsObject = {};
for (const e of endpoints) {
  const method = e.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
  const ok = e.stream
    ? { description: 'Server-sent events; each `data:` line is one event', content: { 'text/event-stream': { schema: e.response } } }
    : { description: 'OK', content: { 'application/json': { schema: e.response } } };
  (paths[e.path] ??= {})[method] = {
    operationId: e.id,
    summary: e.summary,
    description: e.description,
    tags: [e.tag],
    security: e.auth === false ? [] : [{ bearer: [] }],
    ...(e.params || e.query
      ? { requestParams: { ...(e.params ? { path: e.params as any } : {}), ...(e.query ? { query: e.query as any } : {}) } }
      : {}),
    ...(e.body ? { requestBody: { content: { 'application/json': { schema: e.body as any } } } } : {}),
    responses: {
      200: ok,
      default: { description: 'Error', content: { 'application/json': { schema: ErrorBody } } },
    },
  };
}

const doc = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'EDGE REWARDS 3.0 API',
    version: '1.0.0',
    description:
      'Contract between the EDGE 3.0 front end (web + app) and the back end. Generated from packages/api/src/contract. ' +
      'Amounts: points are integers; rupees are numbers. 1 EDGE REWARD Point = ₹0.20.',
  },
  servers: [{ url: 'https://api.example.com/edge/v1' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
  paths,
});

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/openapi.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(doc, null, 2));
console.log(`OpenAPI: ${endpoints.length} endpoints → ${out}`);
