/**
 * Proves the store is complete. Run against a running build:
 *   node scripts/prove-store.mjs [http://localhost:3177]
 * It opens every category, brand, filter link and product, and every photo file. It prints each fault and exits 1 if there is one.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3177';
const root = resolve(import.meta.dirname, '..');
const pub = join(root, 'apps/web/public');
const src = join(root, 'packages/mocks/src');
const FULL = 20;
const faults = {};
/** Files sit in public/; their addresses start with the app's own path. */
const file = (path) => join(pub, path.replace(/^\/EdgeStore(?=\/)/, ''));
const fault = (kind, what) => (faults[kind] ??= []).push(what);
const done = [];

const get = async (path) => {
  const r = await fetch(`${base}/api${path}`);
  return { status: r.status, body: await r.json() };
};
const ok = async (path) => {
  const r = await get(path);
  if (r.status !== 200) fault('answers', `${r.status} ${path}`);
  return r.body;
};
/** Runs jobs a few at a time. */
async function each(list, job, n = 12) {
  const queue = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await job(queue.shift()); }));
}
const image = (img, where) => {
  if (!img) return fault('photos missing', `${where}: no photo`);
  const path = typeof img === 'string' ? img : img.src;
  if (/awaiting|placeholder/.test(path)) return fault('placeholders', `${where}: ${path}`);
  if (path.startsWith('/') && !existsSync(file(path))) fault('photos missing', `${where}: ${path}`);
};
/** A store address as the list the page asks for. */
const listOf = (href) => {
  const u = new URL(href, base);
  const q = new URLSearchParams({ limit: '1' });
  const place = u.pathname.split('/').at(-1);
  if (place !== 'all') q.set('category', place);
  for (const [from, to] of [['sub', 'sub'], ['brands', 'brands'], ['specs', 'specs'], ['min', 'minPoints'], ['max', 'maxPoints'], ['q', 'q'], ['collection', 'collection']]) if (u.searchParams.get(from)) q.set(to, u.searchParams.get(from));
  return `/store/products?${q}`;
};
const links = new Map();
const link = (href, count, where) => href.startsWith('/store/c/') && links.set(href, { count, where });

/* 1. Every place in the store */
const menu = await ok('/store/menu');
const tree = readFileSync(join(src, 'catalogue/taxonomy.ts'), 'utf8');
const all = [...tree.matchAll(/^\s*\['([\w-]+)', '[^']+', '[^']*', '\w+', \[/gm)].map((m) => m[1]);
if (all.length !== 9) fault('script', `read ${all.length} departments from the tree, not 9`);
for (const id of all) if (!menu.departments.some((d) => d.id === id)) fault('departments not stocked', id);
let categories = 0;
let leaves = 0;
for (const d of menu.departments) {
  image(d.image, d.id);
  link(d.href, d.count, 'menu');
  if (!d.categories.length) fault('empty shelves', d.id);
  const front = await ok(`/store/departments/${d.id}`);
  const seen = [...front.banners.map((b) => b.product.id), ...front.aisles.flatMap((a) => a.items.map((p) => p.id)), ...front.items.map((p) => p.id)];
  if (new Set(seen).size !== seen.length) fault('repeats on a front page', d.id);
  for (const x of [...front.points, ...front.brands, ...(front.shopBy?.values ?? [])]) link(x.href, x.count, `front of ${d.id}`);
  for (const c of d.categories) {
    categories += 1;
    // A category shows with any stock at all; a sub-category only once it is full.
    if (!c.count) fault('empty shelves', c.id);
    const page = await ok(`/store/categories/${c.id}`);
    for (const s of page.children) {
      leaves += 1;
      if (s.count < FULL) fault('empty shelves', `${s.id}: ${s.count}`);
      image(s.image, s.id);
      link(s.href, s.count, `inside ${c.id}`);
    }
    link(c.href, c.count, 'menu');
    for (const b of page.brands) link(b.href, b.count, `brands of ${c.id}`);
    const { facets } = await ok(`${listOf(c.href)}`);
    for (const g of facets.specs) for (const v of g.values) link(`${c.href}&specs=${encodeURIComponent(`${g.label}:${v.value}`)}`, v.count, `filters of ${c.id}`);
  }
}
const [, block] = tree.split('const DEPARTMENTS');
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const every = [...block.matchAll(/^\s+\['([\w-]+)', '[^']+', '([^']*)'\],$/gm)].flatMap(([, id, subs]) => [id, ...subs.split('|').map((s) => { const [, kind = id, name] = /^(?:([a-z-]+):)?([^=]+)/.exec(s); return `${kind}-${slug(name)}`; })]);
// Addresses from before the categories were changed still open something.
every.push('learning', 'school', 'refrigerators', 'refrigerators-single-door', 'oral-care', 'bedroom-furniture-beds', 'living-furniture');
// An address of a place that is not stocked opens the nearest one above it that is.
await each(every, async (id) => {
  const r = await get(`/store/products?category=${id}&limit=1`);
  if (r.status !== 200 || !r.body.total) fault('direct addresses', `${id}: ${r.status} ${r.body.total ?? ''}`);
});
done.push(`${menu.departments.length} departments, ${categories} categories, ${leaves} sub-categories shown; ${every.length} direct addresses`);

/* 2. Every link gives what it promises */
await each(links, async ([href, { count, where }]) => {
  const { total } = await ok(listOf(href));
  if (!total || total !== count) fault('links', `${where}: ${href} says ${count}, opens ${total}`);
});
done.push(`${links.size} category, brand, points and filter links`);

/* 3. Every product */
const items = [];
for (let cursor; ; ) {
  const page = await ok(`/store/products?limit=60${cursor ? `&cursor=${cursor}` : ''}`);
  items.push(...page.items);
  cursor = page.nextCursor;
  if (!cursor) break;
}
if (items.length !== menu.total) fault('products', `listed ${items.length}, menu says ${menu.total}`);
const names = new Map();
let photos = 0;
await each(items, async (x) => {
  const p = await ok(`/store/products/${x.id}`);
  for (const g of p.gallery) { photos += 1; image(g, x.id); }
  const key = `${p.brand} ${p.name}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  if (names.has(key)) fault('duplicates', `${x.id} and ${names.get(key)}`);
  names.set(key, x.id);
  if (!(p.price.points > 0)) fault('products', `${x.id}: no price`);
  if (!p.description || !p.specs.length) fault('products', `${x.id}: no description or facts`);
  const text = JSON.stringify([p.name, p.description, p.highlights, p.specs]);
  const bad = /commission|reward program|\bMRP\b|best ?sell|top.rated|(?<!Harvard Business )\breviews?\b|(?<!IP |PA |[Ee]nergy |BEE )\brating|coming soon|lorem|—/i.exec(text);
  if (bad) fault('wording', `${x.id}: "${bad[0]}"`);
});
const files = new Map();
for (const x of items) files.set(x.image.src, [...(files.get(x.image.src) ?? []), x.id]);
for (const [f, ids] of files) if (ids.length > 1) fault('duplicates', `one photo for ${ids.join(', ')}`);
done.push(`${items.length} products, ${photos} product photos`);

/* 4. Sources and prices of the stocked range */
const range = join(src, 'catalogue/range');
const price = {};
const stockedIds = new Set();
for (const f of readdirSync(range).filter((f) => f.endsWith('.json')))
  for (const p of JSON.parse(readFileSync(join(range, f), 'utf8'))) {
    price[p.price] = (price[p.price] ?? 0) + 1;
    stockedIds.add(p.id);
    if (!/^https:\/\//.test(p.source) || p.photos.some((u) => !/^https:\/\//.test(u))) fault('sources', p.id);
  }
// The first range, written by hand: each product has a checked entry, and the store shows that price.
const checked = JSON.parse(readFileSync(join(src, 'domains/store-checked.json'), 'utf8'));
for (const x of items.filter((x) => !stockedIds.has(x.id))) {
  const c = checked[x.id];
  if (!c) { fault('not fact checked', x.id); continue; }
  price[c.price] = (price[c.price] ?? 0) + 1;
  if (c.price !== 'sample' && !/^https:\/\//.test(c.source ?? '')) fault('sources', x.id);
  const usual = x.usualPoints ?? x.price.points; // this week's offers show a lower price beside it
  if (usual !== Math.round(c.inr) * 5) fault('prices', `${x.id}: shows ${usual} pts, checked ₹${c.inr}`);
}
done.push(`stocked prices: ${JSON.stringify(price)}`);

/* 5. Photos: no library photo left, no name in the code without a file */
const doc = readFileSync(join(root, 'docs/LIBRARY-PHOTOS.md'), 'utf8');
const library = [...doc.matchAll(/`?([\w-]+)\.(?:jpe?g|webp|png|avif)`?/g)].map((m) => m[1]);
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const assets = walk(join(pub, 'assets'));
for (const f of assets) {
  const name = f.split('/').at(-1).replace(/\.\w+$/, '');
  if (library.includes(name) || /^\d{10,13}-[0-9a-f]{10,}$/.test(name)) fault('library photos', f.slice(pub.length));
}
const code = ['apps/web/app', 'apps/web/features', 'apps/web/components', 'apps/web/lib', 'packages/mocks/src', 'packages/core/src', 'packages/tokens'].map((d) => join(root, d)).filter(existsSync).flatMap(walk).filter((f) => /\.(tsx?|css|json)$/.test(f) && !f.includes('node_modules'));
let named = 0;
for (const f of code) {
  const text = readFileSync(f, 'utf8');
  for (const [path] of text.matchAll(/\/assets\/[\w./@-]+\.(?:webp|png|jpe?g|avif|svg|mp4)/g)) { named += 1; if (!existsSync(file(path))) fault('photos missing', `${f.slice(root.length + 1)}: ${path}`); }
}
// The same for short helpers, such as A('products/x.webp') and shot('x'): fill in the name, then look for the file.
const texts = code.filter((f) => /\.tsx?$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
for (const [home, text] of texts)
  for (const [, exported, fn, start, end] of text.matchAll(/(export )?const (\w+) = \(\w+: string\) => (?:\(\{ src: )?`((?:\/EdgeStore)?\/assets\/[^`$]*)\$\{\w+\}([^`$]*)`/g))
    for (const [f, t] of exported ? texts : [[home, text]])
      for (const [, , name] of t.matchAll(new RegExp(`(^|[^\\w.])${fn}\\('([\\w./@-]+)'\\)`, 'gm'))) {
        if (exported && f !== home && !new RegExp(`import [^;]*\\b${fn}\\b`).test(t)) continue;
        named += 1;
        if (!existsSync(file(start + name + end))) fault('photos missing', `${f.slice(root.length + 1)}: ${start + name + end}`);
      }
done.push(`${assets.length} files in assets, ${named} written in the code`);

/* 6. No scores or reviews anywhere in the answers */
const api = readFileSync(join(root, 'docs/openapi.json'), 'utf8');
for (const word of ['rating', 'ratings', 'reviews', 'reviewCount', 'stars_count']) if (api.includes(`"${word}"`)) fault('invented reviews', `field "${word}" in the API`);

for (const d of done) console.log(`checked  ${d}`);
for (const [k, list] of Object.entries(faults)) {
  console.log(`\nFAULT  ${k}: ${list.length}`);
  for (const x of list.slice(0, process.argv.includes('--all') ? Infinity : 12)) console.log(`   ${x}`);
}
if (Object.keys(faults).length) process.exitCode = 1;
else console.log('\nNo faults.');
