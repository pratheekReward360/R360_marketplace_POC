/**
 * Tests the store's product database at marketplace size, on generated products.
 *   npx tsx packages/mocks/scripts/store-scale-test.ts <new file outside the repo> [how many, default 500000]
 * The generated products live only in that file. The demo never reads it, so they never show in the store or its counts.
 */
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { demoItems } from '../src/catalogue';
import { createTables, finish, load, openFile, type Item } from '../src/catalogue/db';
import { home } from '../src/catalogue/home';
import { splitBrands } from '@edge/core';
import { Store } from '../src/catalogue/query';
import { TAXONOMY } from '../src/catalogue/taxonomy';

const [file, many = '500000'] = process.argv.slice(2);
const N = Number(many);
if (!file || !N) throw new Error('Usage: store-scale-test.ts <file outside the repo> [how many]');
if (resolve(file).startsWith(resolve(import.meta.dirname, '../../..'))) throw new Error('Keep the generated file outside the repo.');

let seed = 42;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const pick = <T>(l: T[]) => l[Math.floor(rnd() * l.length)]!;
const A = 'ba ce di fo gu la me ni po ru sa te vi wo za ki lo mu ne ra'.split(' ');
const word = (n: number) => Array.from({ length: n }, () => pick(A)).join('');
/** 40,000 made-up words, some used far more than others, like real product text. */
const WORDS = Array.from({ length: 40000 }, () => word(2 + Math.floor(rnd() * 3)));
const common = () => WORDS[Math.floor(rnd() ** 3 * WORDS.length)]!;
const BRANDS = Array.from({ length: 8000 }, (_, i) => `Test ${word(3)} ${i}`);
const PLAIN = 'black white blue steel cotton leather classic pro mini large set kit premium wireless compact'.split(' ');

const MATERIALS = 'Steel|Cotton|Glass|Leather|Wood|Plastic|Ceramic|Nylon'.split('|');
const COLOURS = 'Black|White|Blue|Red|Green|Grey|Pink|Silver|Gold|Yellow|Purple|Teal'.split('|');

function* generated(n: number): Generator<Item> {
  const leaves = TAXONOMY.all.filter((x) => x.level === 3);
  for (let i = 0; i < n; i++) {
    const leaf = leaves[Math.floor(rnd() ** 1.6 * leaves.length)]!;
    const brand = BRANDS[Math.floor(rnd() ** 2.5 * BRANDS.length)]!;
    const name = `${brand} ${pick(PLAIN)} ${common()} ${common()} ${leaf.name.toLowerCase()} ${Math.floor(rnd() * 900)}`;
    const image = { src: '/EdgeStore/assets/products/awaiting/new.png', alt: name, fit: 'cover' as const };
    const points = Math.round(Math.exp(6 + rnd() * 6.5) / 5) * 5;
    yield {
      id: `generated-${i}`, brand, name, leaf: leaf.id, points, usual: rnd() < 0.02 ? Math.round(points * 1.3) : null, days: 1 + Math.floor(rnd() * 7), outOfStock: i > n * 0.95, age: Math.floor(rnd() * 900),
      words: Array.from({ length: 10 }, common).join(' '),
      specs: [['Material', pick(MATERIALS)], ['Colour', pick(COLOURS)], ['Weight', `${1 + Math.floor(rnd() ** 2 * 60) * 50} g`], ['Warranty', pick(['6 months', '1 year', '2 years'])]],
      sizes: [],
      card: JSON.stringify({ brand, byline: brand, fact: pick(MATERIALS), name, image, requiresChoice: false, badge: null }),
      full: JSON.stringify({ type: 'compared', keyFacts: [], gallery: [image], description: Array.from({ length: 30 }, common).join(' '), highlights: [common(), common()], specs: Array.from({ length: 6 }, () => ({ label: common(), value: common() })), variants: [], warranty: null, returnDays: 7 }),
    };
  }
}

const now = () => performance.now();
const db = openFile(file);
if (!existsSync(file) || statSync(file).size === 0) {
  db.exec('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA cache_size=-400000');
  let t = now();
  createTables(db);
  const real = demoItems();
  load(db, (function* () { yield* real; yield* generated(N - real.length); })());
  console.log(`loaded in ${((now() - t) / 1000).toFixed(1)} s`);
  t = now();
  finish(db);
  console.log(`indexed in ${((now() - t) / 1000).toFixed(1)} s`);
}
let t = now();
let s = new Store(db);
console.log(`opened in ${(now() - t).toFixed(0)} ms · ${s.total.toLocaleString('en-IN')} products · ${(statSync(file).size / 1e6).toFixed(0)} MB · ${s.brandList({ limit: 1 }).total} brands\n`);

const base = { sort: 'popular' as const, limit: 24 };
/** Walks to page 50 one cursor at a time, then times the next. */
const deep = (q: object) => {
  let cursor: string | undefined;
  for (let i = 0; i < 50; i++) cursor = s.list({ ...base, ...q, cursor }).nextCursor ?? undefined;
  return () => s.list({ ...base, ...q, cursor });
};
const some = s.topBrands(3).map((b) => b.name).join(',');
const cases: [string, () => unknown][] = [
  ['store front', () => home(s)],
  ['menu, every department', () => s.menu()],
  ['menu panel: electronics', () => s.category('electronics')],
  ['all products, first page', () => s.list(base)],
  ['department, first page', () => s.list({ ...base, category: 'electronics' })],
  ['sub-category, first page', () => s.list({ ...base, category: 'electronics', sub: 'audio-headphones' })],
  ['all, points low to high', () => s.list({ ...base, sort: 'points_asc' })],
  ['all, newest', () => s.list({ ...base, sort: 'new' })],
  ['department, high to low, page 51', deep({ category: 'electronics', sort: 'points_desc' })],
  ['all, page 51', deep({})],
  ['all, points range', () => s.list({ ...base, minPoints: 5000, maxPoints: 15000 })],
  ['all, fits a balance of 48,250', () => s.list({ ...base, maxPoints: 48250 })],
  ['all, three brands + in 3 days', () => s.list({ ...base, brands: some, maxDeliveryDays: 3 })],
  ['department, brand + points + sorted', () => s.list({ ...base, category: 'fashion', brands: some, maxPoints: 20000, sort: 'points_asc' })],
  ['deals', () => s.list({ ...base, collection: 'deals' })],
  ['search "sony headphones"', () => s.list({ ...base, q: 'sony headphones' })],
  ['search "wireless" (very common)', () => s.list({ ...base, q: 'wireless' })],
  ['search "leather", low to high', () => s.list({ ...base, q: 'leather', sort: 'points_asc' })],
  ['search "hedphones" (misspelt)', () => s.list({ ...base, q: 'hedphones' })],
  ['search "gift for her under 5000"', () => s.list({ ...base, q: 'gift for her under 5000' })],
  ['suggestions for "wat"', () => s.suggest('wat')],
  ['suggestions for "s" + "sa"', () => s.suggest('sa')],
  ['one product', () => s.product('sony-wh-1000xm5')],
  ['similar products', () => s.similar('sony-wh-1000xm5')],
  ['brands, page of T', () => s.brandList({ letter: 'T', limit: 60 })],
];
console.log(`${'request'.padEnd(40)}first (ms)   again (ms)   products`);
for (const [name, run] of cases) {
  s = new Store(db); // nothing remembered: the first time is a true first time
  t = now();
  const out = run() as { total?: number };
  const first = now() - t;
  t = now();
  for (let i = 0; i < 5; i++) run();
  console.log(`${name.padEnd(40)}${first.toFixed(1).padStart(8)}   ${((now() - t) / 5).toFixed(1).padStart(8)}   ${out.total === undefined ? '' : out.total.toLocaleString('en-IN').padStart(10)}`);
}

/* Right answers, not just quick ones: random filters against a plain count, and every page walked to the end. */
const nodes = TAXONOMY.all;
const all = s.topBrands(40).map((b) => b.name);
let walked = 0;
const RUNS = 200;
for (let i = 0; i < RUNS; i++) {
  const node = rnd() < 0.8 ? pick(nodes) : null;
  const q = {
    category: node?.id,
    brands: rnd() < 0.4 ? [pick(all), pick(all)].join(',') : undefined,
    minPoints: rnd() < 0.3 ? Math.floor(rnd() * 9000) : undefined,
    maxPoints: rnd() < 0.5 ? pick([5000, 10000, 15000, 48250, 3333]) : undefined,
    maxDeliveryDays: rnd() < 0.3 ? 3 : undefined,
    inStock: rnd() < 0.3,
    collection: rnd() < 0.2 ? ('deals' as const) : undefined,
    q: rnd() < 0.3 ? pick(['wireless', 'leather', 'sony', 'steel set']) : undefined,
    sort: pick(['popular', 'points_asc', 'points_desc', 'new'] as const),
  };
  const words = q.q?.split(' ').map((w) => `"${w}"*`).join(' AND ');
  const names = (q.brands ? splitBrands(q.brands) : undefined)?.map((b) => `'${b.replace(/'/g, "''")}'`).join(',');
  const where = [
    node && `${'dcs'[node.level - 1]} = ${node.k}`, names && `b IN (SELECT k FROM brand WHERE name IN (${names}))`, q.minPoints !== undefined && `points >= ${q.minPoints}`, q.maxPoints !== undefined && `points <= ${q.maxPoints}`,
    q.maxDeliveryDays && `days <= ${q.maxDeliveryDays}`, q.inStock && 'oos = 0', q.collection && 'usual IS NOT NULL', words && `rank IN (SELECT rowid FROM words WHERE words MATCH '${words}')`,
  ].filter(Boolean);
  const want = Number(db.prepare(`SELECT COUNT(*) n FROM p WHERE ${where.join(' AND ') || '1'}`).get()!.n);
  const first = s.list({ ...q, limit: 100 });
  if (first.total !== want) throw new Error(`Total ${first.total}, should be ${want}: ${JSON.stringify(q)}`);
  if (want > 4000) continue;
  walked += 1;
  const seen: { id: string; points: number; out: boolean }[] = [];
  for (let page = first; ; ) {
    seen.push(...page.items.map((x) => ({ id: x.id, points: x.price.points, out: x.stock === 'out_of_stock' })));
    if (!page.nextCursor) break;
    page = s.list({ ...q, limit: 100, cursor: page.nextCursor });
  }
  if (new Set(seen.map((x) => x.id)).size !== want || seen.length !== want) throw new Error(`Pages held ${seen.length} products, should be ${want}: ${JSON.stringify(q)}`);
  if (q.sort.startsWith('points')) seen.forEach((x, j) => { const y = seen[j - 1]; if (y && y.out === x.out && (q.sort === 'points_asc' ? y.points > x.points : y.points < x.points)) throw new Error(`Out of order: ${JSON.stringify(q)}`); });
}
console.log(`\n${RUNS} random lists counted right; ${walked} of them walked page by page to the end, no product missed or repeated.`);
