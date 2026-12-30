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
 * The store's product index and the demo range that fills it. Runs on the server only. What is asked of it, and where
 * the products come from, is decided in @edge/orchestrator.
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

/** Products in featured order, ready to be asked anything the store asks. */
export function buildStore(items: Iterable<Item>, fullShelf?: number): Store {
  const db = openFile(':memory:');
  createTables(db);
  load(db, items);
  finish(db);
  return new Store(db, fullShelf);
}

export function demoStore(): Store {
  // The scale test points this at a file of generated products kept outside the repo. Never set for the demo.
  const file = process.env.STORE_SCALE_TEST_DB;
  return file ? new Store(openFile(file)) : buildStore(demoItems());
}

export { home, Store };
export type { Card, Full, Item, Node };
export { AFTER, FEATURED } from './placement';
export { factLine, keyFacts, lookOf } from './presentation';
export { termsOf } from './stocked';
export { TAXONOMY } from './taxonomy';
