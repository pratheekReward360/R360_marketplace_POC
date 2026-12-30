import { httpTransport, store, type AnyEndpoint, type Transport } from '@edge/api';
import { fail, handle, live } from '../runtime';

/**
 * The browser's side of the product database (see ../catalogue). Lists, search and product pages go straight to the
 * server, one page at a time. The cart, wishlist and orders keep only the few products they hold, loaded by id.
 */
type Product = store.Product;

let server: Transport | null = null;
const api = () => (server ??= httpTransport({ baseUrl: `${window.location.origin}/EdgeStore/api` }));

export function fromServer(...endpoints: AnyEndpoint[]) {
  for (const e of endpoints) {
    live.add(e.id);
    handle(e, (({ params, query }: { params: never; query: never }) => api().request(e, { params, query } as never)) as never);
  }
}

const KEEP_MS = 5 * 60_000;
const held = new Map<string, { at: number; p: Product | null }>();

/** Loads these products unless they are already here. Ask for everything a handler touches before touching it. */
export async function need(ids: (string | null | undefined)[]) {
  const now = Date.now();
  const missing = [...new Set(ids)].filter((id): id is string => !!id && !(now - (held.get(id)?.at ?? 0) < KEEP_MS));
  for (let i = 0; i < missing.length; i += 50) {
    const part = missing.slice(i, i + 50);
    const got = await api().request(store.getProducts, { query: { ids: part.join(',') } });
    for (const id of part) held.set(id, { at: now, p: got.find((x) => x.id === id) ?? null });
  }
}
/** A product loaded with `need`, or nothing when the store no longer has it. */
export const known = (id: string) => held.get(id)?.p ?? undefined;
export function product(id: string): Product {
  return known(id) ?? fail(404, 'not_found', 'We could not find that product. It may have been removed from the store.');
}
