import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { isApiError, search, store, type AnyEndpoint, type EndpointInput, type EndpointOutput } from '@edge/api';
import { sharedSearch } from '@edge/mocks/search';
import { orchestrator } from '@edge/orchestrator';
import { createLoader } from 'nuqs/server';
import { isFront, PAGE, parsers, toQuery } from '@/features/store/list-query';
import type { ServerAnswer } from './server-answers';

/**
 * The store's shared data for a page's first HTML. Products and categories only: nothing here may depend on the
 * member. One page of products at most, so it costs the same with 500 products or 500,000.
 */

/** With the real back end switched on, pages ask it from the browser as before. */
const live = process.env.NEXT_PUBLIC_API_MODE === 'live';

type Reply = { status: number; body: unknown; at: number };

/** Medusa's products can change at any time; the demo's never do. */
const share = () => (process.env.STORE_BACKEND === 'medusa' ? cacheLife('minutes') : cacheLife('hours'));

/** A failure of the store itself is thrown, never returned: these answers are kept, and an outage must not be. */
async function read<E extends AnyEndpoint>(e: E, input: EndpointInput<E>): Promise<Reply> {
  try {
    return { status: 200, body: await orchestrator().call(e, input), at: Date.now() };
  } catch (error) {
    if (isApiError(error) && error.status < 500) return { status: error.status, body: null, at: Date.now() };
    throw error;
  }
}

/** The same key `useApi` builds. */
const keyOf = (e: AnyEndpoint, input?: object) => (input ? [e.id, input] : [e.id]);

async function home() {
  'use cache';
  share();
  return read(store.getHome, {});
}
async function department(id: string) {
  'use cache';
  share();
  return read(store.getDepartment, { params: { id } });
}
async function product(id: string) {
  'use cache';
  share();
  return read(store.getProduct, { params: { id } });
}
async function menu() {
  'use cache';
  share();
  return orchestrator().call(store.getMenu);
}
async function category(id: string) {
  'use cache';
  share();
  return read(store.getCategory, { params: { id } });
}

const answersFrom = (e: AnyEndpoint, input: object | undefined, r: Reply): ServerAnswer[] => (r.status === 200 ? [{ key: keyOf(e, input), data: r.body, at: r.at }] : []);

/** Every department with products in it, in the store's order, for the bar. */
export const departmentLinks = async () => (await menu()).departments.map(({ id, name, href }) => ({ id, name, href }));

/** The products people see first, whose pages are made ahead of time. */
export const leadingProducts = async (limit: number) => (await orchestrator().call(store.listProducts, { query: { limit } })).items.map((p) => p.id);

export const homeAnswers = async () => (live ? [] : answersFrom(store.getHome, undefined, await home()));

export const productAnswers = async (id: string) => (live ? [] : answersFrom(store.getProduct, { params: { id } }, await product(id)));

export async function productName(id: string) {
  const r = live ? null : await product(id);
  return r?.status === 200 ? (r.body as store.Product).name : undefined;
}

type Search = Record<string, string | string[] | undefined>;
const loadList = createLoader(parsers);

/** /store/c/...: the department's front page, or the first page of the list. */
export async function placeAnswers(id: string, search: Search): Promise<{ answers: ServerAnswer[]; listed: boolean }> {
  if (live) return { answers: [], listed: false };
  const front = isFront(id, Object.keys(search).length > 0);
  if (front) {
    const r = await department(id);
    if (r.status === 200 && (r.body as store.DepartmentPage).front) return { answers: answersFrom(store.getDepartment, { params: { id } }, r), listed: false };
  }
  const f = await loadList(search);
  // "Fits my balance" needs the member's balance, which the server's shared HTML must not carry.
  if (f.fits) return { answers: [], listed: front };
  const query: EndpointInput<typeof store.listProducts>['query'] = toQuery(id, f.sub, f.q, f.sort, { brands: f.brands, min: f.min, max: f.max, days: f.days, fits: false, inStock: f.stock, specs: f.specs }, f.collection, undefined);
  const input = { query: { ...query, limit: PAGE } };
  await connection(); // read for this request, never kept
  const r = await read(store.listProducts, input);
  const answers = r.status === 200 ? [{ key: [...keyOf(store.listProducts, input), 'pages'], data: { pages: [r.body as EndpointOutput<typeof store.listProducts>], pageParams: [undefined] }, at: r.at }] : [];
  return { answers, listed: front };
}

export async function categoryName(id: string) {
  const r = live ? null : await category(id);
  return r?.status === 200 ? (r.body as EndpointOutput<typeof store.getCategory>).name : undefined;
}

/** What a list or department is called, for the page title. */
export async function placeName(id: string, search: Search): Promise<string | undefined> {
  const f = await loadList(search);
  if (f.q) return `“${f.q}”`;
  const node = f.sub ?? (id === 'all' ? null : id);
  if (node) return categoryName(node);
  return f.collection === 'deals' ? 'Offers' : f.brands.length === 1 ? f.brands[0] : f.collection === 'new' || f.sort === 'new' ? 'New in the store' : 'All products';
}

const findProducts = async (q: string) => (await orchestrator().call(store.listProducts, { query: { q, limit: 8 } })).items;

/** Search results that are the same for everybody. Marked old, so the browser still asks for the member's own. */
export async function searchAnswers(q: string): Promise<ServerAnswer[]> {
  await connection(); // flights and offers read today's date
  const found = live ? null : await sharedSearch(q, findProducts).catch(() => null);
  if (!found) return [];
  // The product cards come with the page too, asked for exactly as the page asks.
  const ids = (found as EndpointOutput<typeof search.query>).groups.find((g) => g.type === 'product')?.items.map((h) => h.id) ?? [];
  const input = { query: { ids: ids.join(','), limit: ids.length } };
  return [{ key: keyOf(search.query, { query: { q } }), data: found, at: 0 }, ...(ids.length ? answersFrom(store.listProducts, input, await read(store.listProducts, input)) : [])];
}
