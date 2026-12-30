import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pointsToInr } from '@edge/core';
import { demoItems, type Card, type Full, type Item } from '@edge/mocks/catalogue';
import type { Product } from '../src/medusa/wire';

/**
 * Stands in for a Medusa v2 server: the two Store API reads the orchestrator makes, with Medusa's shapes, paging, key check
 * and error body. It is written from Medusa's published types, so it proves our side, not Medusa's.
 *
 * Also runs alone, with the demo range as its products:  tsx test/fake-medusa.ts 9000
 */
export const KEY = 'pk_test';
const PHOTOS = join(import.meta.dirname, '../../../apps/web/public');

export function toMedusa(x: Item, i: number): Product {
  const card = JSON.parse(x.card) as Card;
  const full = JSON.parse(x.full) as Full;
  const price = pointsToInr(x.points);
  const options = full.variants.map((g) => ({ id: `opt_${g.id}`, title: g.label, values: g.options.map((o) => ({ value: o.label })) }));
  const rows = full.variants.reduce<{ option_id: string; value: string }[][]>((all, g) => all.flatMap((r) => g.options.map((o) => [...r, { option_id: `opt_${g.id}`, value: o.label }])), [[]]);
  return {
    id: `prod_${String(i).padStart(6, '0')}`,
    handle: x.id,
    title: x.name,
    subtitle: null,
    description: full.description,
    thumbnail: card.image.src,
    material: null,
    created_at: new Date(Date.now() - x.age * 86_400_000).toISOString(),
    collection: null,
    categories: [{ name: 'Any name', handle: x.leaf }],
    images: full.gallery.map((g) => ({ url: g.src })),
    options: options.length ? options : [{ id: 'opt_default', title: 'Default option', values: [{ value: 'Default option value' }] }],
    variants: rows.map((r, n) => ({ id: `variant_${i}_${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: x.outOfStock ? 0 : 7, calculated_price: { calculated_amount: price, original_amount: x.usual ? pointsToInr(x.usual) : price, currency_code: 'inr' }, options: r })),
    metadata: { brand: x.brand, highlights: full.highlights, specs: Object.fromEntries(x.specs), delivery_days: x.days, return_days: full.returnDays, ...(full.warranty ? { warranty: full.warranty } : {}) },
  };
}

export async function fakeMedusa(products: Product[], port = 0) {
  const state = { products, calls: [] as string[], failNext: 0, down: false, maxPage: 100 };
  const server = createServer((req, res) => {
    const url = new URL(req.url!, 'http://medusa');
    const send = (status: number, body: unknown) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    state.calls.push(url.pathname);
    if (url.pathname.startsWith('/static/')) return void readFile(join(PHOTOS, normalize(url.pathname.slice(7)))).then((f) => res.writeHead(200, { 'Content-Type': 'image/webp' }).end(f), () => send(404, {}));
    if (state.down || state.failNext-- > 0) return send(500, { code: 'unknown_error', type: 'unknown_error', message: 'An unknown error occurred.' });
    if (req.headers['x-publishable-api-key'] !== KEY) return send(400, { type: 'not_allowed', message: 'A valid publishable key is required to proceed with the request' });
    const limit = Math.min(state.maxPage, Number(url.searchParams.get('limit') ?? 50));
    const offset = Number(url.searchParams.get('offset') ?? 0);
    if (url.pathname === '/store/regions') return send(200, { regions: [{ id: 'reg_eu', currency_code: 'eur' }, { id: 'reg_in', currency_code: 'inr' }], count: 2, offset, limit });
    if (url.pathname === '/store/products') {
      if (url.searchParams.get('region_id') !== 'reg_in') return send(400, { type: 'invalid_data', message: 'Missing required pricing context to calculate prices - region_id' });
      return send(200, { products: state.products.slice(offset, offset + limit), count: state.products.length, offset, limit });
    }
    return send(404, { type: 'not_found', message: 'Not found' });
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
  return { state, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 9000);
  // Photos come from Medusa's own address, as they do with its local file storage.
  const there = (src: string) => src.replace(/^\/EdgeStore/, `http://127.0.0.1:${port}/static`);
  const { url } = await fakeMedusa(demoItems().map(toMedusa).map((p) => ({ ...p, thumbnail: there(p.thumbnail!), images: p.images!.map((i) => ({ url: there(i.url) })) })), port);
  console.log(`Stand-in Medusa at ${url}, publishable key ${KEY}`);
}
