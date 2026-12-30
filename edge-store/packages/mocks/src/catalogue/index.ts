import { ApiError, store, type AnyEndpoint } from '@edge/api';
import { PRODUCTS, type Def } from '../domains/store-catalogue';
import { createTables, finish, load, openFile, type Item } from './db';
import { home, WEEKLY } from './home';
import { fmtNum } from '@edge/core';
import { AFTER, FEATURED, leafOf } from './placement';
import { Store, type Card, type Full } from './query';
import { factLine, keyFacts, lookOf } from './presentation';
import { stockedItems } from './stocked';
import type { Node } from './taxonomy';

/**
 * The store's product back end. Runs on the server only: the browser asks for one page at a time over /api/store/...
 * and never holds the product list.
 */

const toItem = (d: Def, leaf: Node): Item => {
  const weekly = WEEKLY.includes(d.id);
  const points = weekly ? Math.floor((d.points * 10) / 13 / 50) * 50 : d.points;
  const look = lookOf(leaf)!;
  const sizes = (d.variants ?? []).find((g) => g.id === 'size')?.options.map((o) => o.label) ?? [];
  const card: Card = { brand: d.brand, byline: d.brand, fact: factLine(look, d.name, d.specs), name: d.name, image: d.gallery[0]!, requiresChoice: sizes.length > 0, badge: weekly ? { label: `Save ${fmtNum(d.points - points)} pts`, tone: 'brand' } : null };
  const full: Full = { type: look.type, keyFacts: keyFacts(look, d.specs, ['Warranty', ...(d.variants ?? []).map((g) => g.label)]), gallery: d.gallery, description: d.description, highlights: d.highlights, specs: d.specs.map(([label, value]) => ({ label, value })), variants: d.variants ?? [], warranty: d.warranty, returnDays: d.returnDays };
  return {
    id: d.id,
    brand: d.brand,
    name: d.name,
    leaf: leaf.id,
    points,
    usual: weekly ? d.points : null,
    days: d.days,
    outOfStock: d.stock === 'out_of_stock',
    age: d.added,
    words: d.highlights.join(' '),
    specs: d.specs,
    sizes,
    card: JSON.stringify(card),
    full: JSON.stringify(full),
  };
};

/** The demo range, in featured order. */
export function demoItems(): Item[] {
  return [...PRODUCTS.flatMap((d) => { const leaf = leafOf(d); return leaf ? [{ item: toItem(d, leaf), pop: d.pop }] : []; }), ...stockedItems()]
    .map((x) => ({ ...x, pop: (FEATURED[x.item.id] ?? x.pop) - (AFTER[x.item.leaf] ?? 0) }))
    .sort((a, b) => Number(a.item.outOfStock) - Number(b.item.outOfStock) || b.pop - a.pop)
    .map((x) => x.item);
}

let open: Store | null = null;
export function catalogue(): Store {
  if (open) return open;
  // The scale test points this at a file of generated products kept outside the repo. Never set for the demo.
  const file = process.env.STORE_SCALE_TEST_DB;
  const db = openFile(file || ':memory:');
  if (!file) {
    createTables(db);
    load(db, demoItems());
    finish(db);
  }
  open = new Store(db);
  return open;
}

type Args = { params: Record<string, string>; query: any };
const ROUTES: [AnyEndpoint, (s: Store, a: Args) => unknown][] = [
  [store.getHome, (s) => home(s)],
  [store.getMenu, (s) => s.menu()],
  [store.getCategory, (s, { params }) => s.category(params.id!)],
  [store.getDepartment, (s, { params }) => s.department(params.id!)],
  [store.listBrands, (s, { query }) => s.brandList(query)],
  [store.suggest, (s, { query }) => s.suggest(query.q)],
  [store.listProducts, (s, { query }) => s.list(query)],
  [store.getProducts, (s, { query }) => s.products(query.ids.split(',').filter(Boolean).slice(0, 50))],
  [store.similarProducts, (s, { params }) => s.similar(params.id!)],
  [store.getProduct, (s, { params }) => s.product(params.id!)],
];

const matchers = ROUTES.map(([endpoint, run]) => ({ endpoint, run, path: new RegExp(`^${endpoint.path.replace(/\{(\w+)\}/g, '(?<$1>[^/]+)')}$`) }));

/** Answers a GET under /store. `path` starts with "/store/". */
export function answer(path: string, search: URLSearchParams): { status: number; body: unknown } {
  try {
    for (const { endpoint, run, path: re } of matchers) {
      const m = re.exec(path);
      if (!m) continue;
      const params = Object.fromEntries(Object.entries(m.groups ?? {}).map(([k, v]) => [k, decodeURIComponent(v!)]));
      const query = endpoint.query?.safeParse(Object.fromEntries(search));
      if (query && !query.success) throw new ApiError(422, 'invalid_request', 'Some filters were not understood.', query.error.issues);
      return { status: 200, body: run(catalogue(), { params, query: query?.data }) };
    }
    throw new ApiError(404, 'not_found', 'There is nothing at this address.');
  } catch (e) {
    if (e instanceof ApiError) return { status: e.status, body: { error: { code: e.code, message: e.message, details: e.details } } };
    throw e;
  }
}
