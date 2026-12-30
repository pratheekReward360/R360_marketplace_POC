import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { store } from '@edge/api';
import { demoItems } from '@edge/mocks/catalogue';
import { createOrchestrator } from '../src';
import { LiveCatalogue } from '../src/catalogue/live';
import { createMedusaClient } from '../src/medusa/client';
import { toItem } from '../src/medusa/map';
import { medusaSource } from '../src/medusa/source';
import type { Product } from '../src/medusa/wire';
import { fakeMedusa, KEY, toMedusa } from './fake-medusa';

const quiet = () => {};
const all = demoItems();
const range = all.map(toMedusa);
const base = (over: Partial<Product> = {}): Product => ({ ...range.find((p) => p.handle === 'milton-aura-thermosteel-750')!, ...over });
const itemOf = (p: Product) => {
  const r = toItem(p, Date.now());
  assert.ok('item' in r, 'expected the product to be shown');
  return { ...r.item, full: JSON.parse(r.item.full), mixedPrices: r.mixedPrices };
};

describe('a Medusa product in the store', () => {
  test('keeps its handle as its address and turns rupees into points', () => {
    const p = base();
    p.variants![0]!.calculated_price = { calculated_amount: 935, original_amount: 1200, currency_code: 'inr' };
    const x = itemOf(p);
    assert.equal(x.id, 'milton-aura-thermosteel-750');
    assert.equal(x.points, 4675);
    assert.equal(x.usual, 6000);
  });
  test('finds its shelf by category handle, else by a name only one shelf has', () => {
    assert.equal(itemOf(base({ categories: [{ name: 'x', handle: 'audio-headphones' }] })).leaf, 'audio-headphones');
    assert.equal(itemOf(base({ categories: [{ name: 'Running shoes', handle: 'running' }] })).leaf, 'footwear-running-shoes');
    assert.deepEqual(toItem(base({ categories: [{ name: 'Groceries', handle: 'groceries' }] }), 0), { skip: 'no_category' });
  });
  test('is left out without a rupee price or a photo', () => {
    const v = base().variants![0]!;
    assert.deepEqual(toItem(base({ variants: [{ ...v, calculated_price: null }] }), 0), { skip: 'no_price' });
    assert.deepEqual(toItem(base({ variants: [{ ...v, calculated_price: { calculated_amount: 9, currency_code: 'usd' } }] }), 0), { skip: 'no_price' });
    assert.deepEqual(toItem(base({ thumbnail: null, images: [] }), 0), { skip: 'no_photo' });
  });
  test('is in stock when it has units, is not counted, or can be ordered ahead', () => {
    const v = { ...base().variants![0]!, inventory_quantity: 0 };
    const out = (over: object) => itemOf(base({ variants: [{ ...v, ...over }] })).outOfStock;
    assert.equal(out({}), true);
    assert.equal(out({ inventory_quantity: 1 }), false);
    assert.equal(out({ manage_inventory: false }), false);
    assert.equal(out({ allow_backorder: true }), false);
  });
  test('offers real choices only, with stock for each, and shows the lowest price that can be bought', () => {
    const v = (size: string, qty: number, price: number) => ({ id: size, manage_inventory: true, inventory_quantity: qty, calculated_price: { calculated_amount: price, original_amount: price, currency_code: 'inr' }, options: [{ option_id: 's', value: size }, { option_id: 'c', value: 'Red' }] });
    const x = itemOf(base({ options: [{ id: 's', title: 'Size', values: [{ value: 'S' }, { value: 'M' }] }, { id: 'c', title: 'Color', values: [{ value: 'Red' }] }], variants: [v('S', 0, 100), v('M', 3, 200)] }));
    assert.deepEqual(x.full.variants.map((g: { id: string; options: { label: string; inStock: boolean }[] }) => [g.id, g.options.map((o) => [o.label, o.inStock])]), [['size', [['S', false], ['M', true]]], ['colour', [['Red', true]]]]);
    assert.equal(x.points, 1000);
    assert.equal(x.mixedPrices, true);
  });
  test('survives metadata of the wrong kind', () => {
    const x = itemOf(base({ metadata: { brand: 7, specs: 'none', highlights: null, delivery_days: 'soon' }, collection: { title: 'Milton' } }));
    assert.equal(x.brand, 'Milton');
    assert.equal(x.days, 3);
  });
});

describe('the store on Medusa', () => {
  let medusa: Awaited<ReturnType<typeof fakeMedusa>>;
  before(async () => { medusa = await fakeMedusa(range); });
  after(() => medusa.close());
  const make = (key = KEY) => createOrchestrator({ backend: 'medusa', medusa: { url: medusa.url, publishableKey: key } }, quiet);

  test('shows the same products and prices as the demo range it was filled from', async () => {
    const m = make();
    const d = createOrchestrator({ backend: 'demo' }, quiet);
    const [a, b] = await Promise.all([m.call(store.getMenu), d.call(store.getMenu)]);
    assert.equal(a.total, b.total);
    assert.deepEqual(a.departments.map((x) => [x.id, x.count]), b.departments.map((x) => [x.id, x.count]));
    for (const id of ['apple-iphone-18-pro-256-gb', 'puma-softride-enzo', all.at(-1)!.id]) {
      const [x, y] = await Promise.all([m.call(store.getProduct, { params: { id } }), d.call(store.getProduct, { params: { id } })]);
      assert.deepEqual([x.name, x.brand, x.price, x.stock, x.variants.map((g) => g.options.length)], [y.name, y.brand, y.price, y.stock, y.variants.map((g) => g.options.length)]);
    }
    const list = { query: { category: 'electronics', sort: 'points_asc' as const, minPoints: 5000 } };
    assert.deepEqual((await m.call(store.listProducts, list)).items.map((p) => p.price), (await d.call(store.listProducts, list)).items.map((p) => p.price));
  });
  test('reads every page even when Medusa gives fewer products than asked for', async () => {
    medusa.state.maxPage = 90;
    const m = make();
    assert.equal((await m.call(store.getMenu)).total, range.length);
    medusa.state.maxPage = 100;
  });
  test('works with a handful of products', async () => {
    const small = await fakeMedusa(range.slice(0, 3));
    const m = createOrchestrator({ backend: 'medusa', medusa: { url: small.url, publishableKey: KEY } }, quiet);
    const home = await m.call(store.getHome);
    assert.equal(home.total, 3);
    assert.ok(home.banners.length && home.categories.length);
    for (const d of (await m.call(store.getMenu)).departments) await m.call(store.getDepartment, { params: { id: d.id } });
    await small.close();
  });
  test('tries again after a passing failure, not after a refusal', async () => {
    const client = (key: string) => createMedusaClient({ url: medusa.url, publishableKey: key }, { log: quiet, waitMs: 1 });
    medusa.state.failNext = 2;
    medusa.state.calls = [];
    await medusaSource(client(KEY), { log: quiet }).load(null);
    assert.equal(medusa.state.calls.filter((c) => c === '/store/regions').length, 3);
    medusa.state.calls = [];
    await assert.rejects(medusaSource(client('wrong'), { log: quiet }).load(null), /400 A valid publishable key/);
    assert.equal(medusa.state.calls.length, 1);
  });
  test('keeps the last good products through an outage, and picks up a new price after it', async () => {
    let now = Date.now();
    const client = createMedusaClient({ url: medusa.url, publishableKey: KEY }, { log: quiet, waitMs: 1 });
    const c = new LiveCatalogue(medusaSource(client, { log: quiet }), { log: quiet, now: () => now });
    const id = 'milton-aura-thermosteel-750';
    const settle = async (want: string) => { for (let i = 0; i < 200 && c.health().status !== want; i++) await new Promise((r) => setTimeout(r, 25)); assert.equal(c.health().status, want); };
    assert.equal((await c.store()).product(id).price.inr, 935);
    medusa.state.down = true;
    now += 6 * 60_000;
    assert.equal((await c.store()).product(id).price.inr, 935);
    await settle('stale');
    assert.equal((await c.store()).product(id).price.inr, 935);
    medusa.state.down = false;
    const i = medusa.state.products.findIndex((p) => p.handle === id);
    medusa.state.products = medusa.state.products.with(i, { ...medusa.state.products[i]!, variants: medusa.state.products[i]!.variants!.map((v) => ({ ...v, calculated_price: { calculated_amount: 800, original_amount: 935, currency_code: 'inr' } })) });
    now += 6000;
    await c.store();
    await settle('ok');
    assert.equal((await c.store()).product(id).price.inr, 800);
  });
});
