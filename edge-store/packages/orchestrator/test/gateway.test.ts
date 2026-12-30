import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { store, type ApiError } from '@edge/api';
import { TAXONOMY } from '@edge/mocks/catalogue';
import { createOrchestrator, readConfig } from '../src';
import { LiveCatalogue } from '../src/catalogue/live';
import { UpstreamError } from '../src/errors';
import { createGateway, route } from '../src/gateway';

const quiet = () => {};
const demo = createOrchestrator({ backend: 'demo' }, quiet);
const get = async (path: string, init?: RequestInit) => {
  const res = await demo.handle(new Request(`http://store${path}`, init), path.split('?')[0]!);
  return { res, body: await res.json() };
};

describe('gateway', () => {
  test('answers an endpoint of the contract and says who may keep it', async () => {
    const { res, body } = await get('/store/products?category=electronics&limit=3');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'private, max-age=60');
    store.listProducts.response.parse(body);
    assert.equal(body.items.length, 3);
  });
  test('opens every department, category and sub-category', async () => {
    for (const { id, level } of TAXONOMY.all) {
      if (level === 1) assert.equal((await get(`/store/departments/${id}`)).res.status, 200, id);
      assert.equal((await get(`/store/products?category=${id}&limit=1`)).res.status, 200, id);
    }
  });
  test('shows every category of the agreed list, even one with a single product', async () => {
    const { departments } = (await get('/store/menu')).body;
    const names = Object.fromEntries(departments.map((d: { id: string; categories: { name: string }[] }) => [d.id, d.categories.map((c) => c.name)]));
    const agreed: Record<string, string[]> = {
      mobile: ['Mobiles', 'Mobile Accessories'],
      electronics: ['Laptops & computers', 'Tablets', 'TV & gaming', 'Wearables', 'Headphones & Earphones', 'Speakers & Audio', 'Computer Accessories', 'Cameras & Accessories', 'Projectors & Streaming Devices'],
      'home-kitchen': ['Cookware & Bakeware', 'Bottles, Flasks & Mugs', 'Kitchen Storage & Lunch Boxes', 'Tableware & Serveware', 'Kitchen Tools & Knives', 'Bed, Bath & Furnishing', 'Home Décor & Fragrance', 'Lighting & Electricals'],
      'large-appliances': ['Mixers, Juicers & Blenders', 'Air Fryers, Ovens & Grills', 'Kettles & Electric Cookers', 'Coffee & Tea Makers', 'Cooktops & Gas Stoves', 'Irons, Steamers & Vacuums', 'Heating, Cooling & Air Quality', 'Large Appliances'],
      'travel-gear': ['Luggage & Trolley Bags', 'Backpacks', 'Laptop & Messenger Bags', 'Duffle Bags', 'Travel Accessories'],
      'beauty-wellness': ['Fragrances', 'Skincare', 'Makeup', 'Bath & Body', 'Grooming Appliances'],
      fashion: ['Eyewear', 'Handbags, Slings & Wallets', 'Watches', 'Jewellery', 'Caps'],
      kids: ['STEM & Learning Toys', 'Games & Play Toys', 'Desk Organisers', 'Pens', 'Art & School Supplies', 'Notebooks & Diaries'],
      'sports-fitness': ['Gym & Yoga'],
    };
    for (const [id, wanted] of Object.entries(agreed)) for (const name of wanted) assert.ok(names[id].includes(name), `${id}: ${name}`);
    assert.doesNotMatch(JSON.stringify(names), /furniture/i);
  });
  test('opens addresses from before the categories changed', async () => {
    for (const [old, now] of [['refrigerators-single-door', 'refrigerators-single-door'], ['learning', 'toys'], ['oral-care', 'personal-care'], ['bedroom-furniture-beds', 'home-kitchen']])
      assert.equal((await get(`/store/categories/${old}`)).body.id, now);
  });
  test('refuses what the contract does not allow', async () => {
    assert.equal((await get('/store/products?limit=9999')).res.status, 422);
    assert.equal((await get('/store/nothing')).res.status, 404);
    assert.equal((await get('/store/products/%E0%A4%A')).res.status, 404);
    assert.equal((await get('/store/products', { method: 'POST' })).res.status, 405);
    const missing = await get('/store/products/no-such-product');
    assert.equal(missing.res.status, 404);
    assert.equal(missing.body.error.code, 'not_found');
  });
  test('passes on a well-formed request id and replaces any other', async () => {
    const id = async (given: string) => (await get('/store/menu', { headers: { 'x-request-id': given } })).res.headers.get('x-request-id');
    assert.equal(await id('abc-12345678'), 'abc-12345678');
    assert.match((await id('<script>'))!, /^[\w-]{36}$/);
  });
  test('tells the member nothing about a failure, and the log everything', async () => {
    const logged: unknown[] = [];
    const fail = (e: Error) => createGateway([route(store.getMenu, () => { throw e; })], { log: (_l, event, facts) => logged.push([event, facts?.cause]) });
    const down = await fail(new UpstreamError('medusa', 'network', 'GET http://10.0.0.5')).handle(new Request('http://store/store/menu'), '/store/menu');
    assert.equal(down.status, 503);
    assert.equal(down.headers.get('retry-after'), '5');
    assert.doesNotMatch(await down.text(), /10\.0\.0\.5|medusa/);
    await assert.rejects(fail(new Error('secret')).call(store.getMenu), (e: ApiError) => e.status === 500 && !e.message.includes('secret'));
    assert.deepEqual(logged, [['request.failed', 'UpstreamError: GET http://10.0.0.5'], ['request.failed', 'Error: secret']]);
  });
});

describe('live catalogue', () => {
  test('loads once for many requests, and rests after a failure', async () => {
    let now = 0;
    let loads = 0;
    const c = new LiveCatalogue({ name: 'x', freshMs: 1000, load: async () => { loads++; throw new UpstreamError('x', 'network', 'down'); } }, { log: quiet, now: () => now });
    await Promise.allSettled([c.store(), c.store(), c.store()]);
    await assert.rejects(c.store());
    assert.equal(loads, 1);
    now += 6000;
    await assert.rejects(c.store());
    assert.equal(loads, 2);
    assert.equal(c.health().status, 'down');
  });
});

describe('settings', () => {
  test('default to the demo and name what is missing', () => {
    assert.deepEqual(readConfig({}), { backend: 'demo' });
    assert.throws(() => readConfig({ STORE_BACKEND: 'medusa', MEDUSA_URL: 'localhost' }), /MEDUSA_URL, MEDUSA_PUBLISHABLE_KEY/);
    assert.throws(() => readConfig({ STORE_BACKEND: 'shopify' }), /must be "demo" or "medusa"/);
  });
});
