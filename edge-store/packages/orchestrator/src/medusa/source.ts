import { createHash } from 'node:crypto';
import { AFTER, buildStore, FEATURED, type Item } from '@edge/mocks/catalogue';
import type { CatalogueSource } from '../catalogue/live';
import { UpstreamError } from '../errors';
import type { Log } from '../log';
import type { MedusaClient } from './client';
import { toItem } from './map';
import { PRODUCT_FIELDS, ProductPage, RegionPage, type Product } from './wire';

const PAGE = 100;
/** Pages read at once. */
const LANES = 4;
const FRESH_MS = 5 * 60_000;

async function rupeeRegion(medusa: MedusaClient) {
  const { regions } = await medusa.get('/store/regions', { limit: PAGE }, RegionPage);
  const hit = regions.find((r) => r.currency_code.toLowerCase() === 'inr');
  if (!hit) throw new UpstreamError('medusa', 'invalid', 'No region sells in rupees (INR). Add one in Medusa, or set MEDUSA_REGION_ID.');
  return hit.id;
}

/** Every product in the sales channel, once each. */
export async function readProducts(medusa: MedusaClient, regionId: string): Promise<Product[]> {
  const page = (offset: number) => medusa.get('/store/products', { fields: PRODUCT_FIELDS, region_id: regionId, order: 'id', limit: PAGE, offset }, ProductPage);
  const first = await page(0);
  // Medusa may allow fewer on a page than asked for.
  const step = first.products.length;
  const offsets = step ? Array.from({ length: Math.ceil(first.count / step) - 1 }, (_, i) => (i + 1) * step) : [];
  const pages = new Map<number, Product[]>([[0, first.products]]);
  const queue = [...offsets];
  await Promise.all(Array.from({ length: Math.min(LANES, queue.length) }, async () => {
    for (let o = queue.shift(); o !== undefined; o = queue.shift()) pages.set(o, (await page(o)).products);
  }));
  // A product added while reading can push another onto two pages.
  return [...new Map([0, ...offsets].flatMap((o) => pages.get(o)!).map((p) => [p.id, p])).values()];
}

/** Featured order: hand-picked first, then the first of every shelf, the second of every shelf, and so on. Out of stock last. */
function inOrder(items: Item[]): Item[] {
  const seen = new Map<string, number>();
  return items
    .map((item) => {
      const place = seen.get(item.leaf) ?? 0;
      seen.set(item.leaf, place + 1);
      return { item, pop: (FEATURED[item.id] ?? 84 - place * 3) - (AFTER[item.leaf] ?? 0) };
    })
    .sort((a, b) => Number(a.item.outOfStock) - Number(b.item.outOfStock) || b.pop - a.pop)
    .map((x) => x.item);
}

/**
 * Products from Medusa. The Store API has no filter counts, price order or brand list, so its products are read into the
 * same index the demo uses and browsing is answered from there. Medusa stays the owner of products, prices and stock.
 */
export function medusaSource(medusa: MedusaClient, { regionId, log, now = Date.now }: { regionId?: string; log: Log; now?: () => number }): CatalogueSource {
  return {
    name: 'medusa',
    freshMs: FRESH_MS,
    async load(current) {
      const products = await readProducts(medusa, regionId ?? (await rupeeRegion(medusa)));
      const skipped: Record<string, number> = {};
      const items: Item[] = [];
      const mixed: string[] = [];
      for (const p of products) {
        const r = toItem(p, now());
        if ('skip' in r) skipped[r.skip] = (skipped[r.skip] ?? 0) + 1;
        else {
          items.push(r.item);
          if (r.mixedPrices) mixed.push(p.handle);
        }
      }
      if (!items.length) throw new UpstreamError('medusa', 'invalid', `None of its ${products.length} products can be shown: ${JSON.stringify(skipped)}`);
      const fingerprint = createHash('sha256').update(JSON.stringify(items)).digest('hex');
      if (fingerprint === current) return null;
      if (mixed.length) log('warn', 'catalogue.mixed_prices', { products: mixed.length, first: mixed.slice(0, 5), shown: 'the lowest price' });
      // Medusa decides what is sold, so a category shows as soon as it has a product.
      return { store: buildStore(inOrder(items), 1), report: { products: items.length, skipped }, fingerprint };
    },
  };
}
