#!/usr/bin/env node
/**
 * Stocks one category from a list of real products picked from the brands' own shops.
 *
 *   node scripts/stock-shelf.mjs <picks.json> --check     checks the list, changes nothing
 *   node scripts/stock-shelf.mjs <picks.json>             fetches photos, writes the shelf and a contact sheet
 *
 * picks.json: { "category": "dogs", "products": [ { leaf, brand, name, inr, price, source, photos, description, highlights, specs, sizes? } ] }
 *   id          only for a product already on the shelf, so a better name does not change its address
 *   leaf        sub-category id from packages/mocks/src/catalogue/taxonomy.ts
 *   price       "brand" = read off the brand's own shop, "seller" = a named Indian shop, "sample" = not confirmed
 *   source      the page the facts and price came from
 *   photos      1 to 3 addresses of the brand's own photos, first one is the product on its own
 * Shelves live in packages/mocks/src/catalogue/range/<category>.json. A photo already fetched is not fetched again.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { place, sharp } from './photo-square.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RANGE = join(root, 'packages/mocks/src/catalogue/range');
const PHOTOS = join(root, 'apps/web/public/assets/products/range');
const file = process.argv[2];
const only = process.argv.includes('--check');
/** --again=name,name  fetch and lay out these photos afresh (file names without .webp) */
const again = new Set(process.argv.find((a) => a.startsWith('--again='))?.slice(8).split(','));
const sheets = process.argv.find((a) => a.startsWith('--sheets='))?.slice(9) ?? join(process.env.TMPDIR ?? '/tmp', 'sheets');
const { category, products } = JSON.parse(readFileSync(file, 'utf8'));

const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const taxonomy = readFileSync(join(root, 'packages/mocks/src/catalogue/taxonomy.ts'), 'utf8');
const line = [...taxonomy.matchAll(/^ {4}\['([\w-]+)', '[^']+', '([^']+)'\]/gm)].find((m) => m[1] === category);
if (!line) throw new Error(`No category ${category}`);
const leaves = new Set(line[2].split('|').map((n) => `${category}-${slug(n)}`));

const taken = new Map();
for (const f of ['store-catalogue.ts', 'store-catalogue-range.ts']) for (const m of readFileSync(join(root, 'packages/mocks/src/domains', f), 'utf8').matchAll(/^\s*\[?(?:id: )?'([a-z0-9-]{6,})'[,:]/gm)) taken.set(m[1], f);
if (existsSync(RANGE)) for (const f of readdirSync(RANGE)) if (f.endsWith('.json') && f !== `${category}.json`) for (const p of JSON.parse(readFileSync(join(RANGE, f), 'utf8'))) taken.set(p.id, f);

const BOOKS = new Set(['fiction', 'non-fiction', 'childrens-books', 'study-books']);
const BANNED = /\b(commission|reward programme|reward program|MRP|best price|cheapest|guaranteed|cures?|no\.? ?1|world.s (best|first|finest)|best[- ](in|selling|seller)|bestseller|top[- ]rated)\b|#\s?1\b|[—–]|[\u{1F300}-\u{1FAFF}]|\bundefined\b|\brandom\b|&amp;|\s{2}/iu;
const faults = [];
const seen = new Map();
const items = products.map((p, i) => {
  const bad = (t) => faults.push(`${i + 1} ${p.name ?? '?'}: ${t}`);
  for (const k of ['leaf', 'brand', 'name', 'source', 'description', 'price']) if (typeof p[k] !== 'string' || !p[k].trim()) bad(`no ${k}`);
  if (!leaves.has(p.leaf)) bad(`${p.leaf} is not a sub-category of ${category}`);
  if (!(p.inr >= 49 && p.inr <= 2_000_000)) bad(`price ${p.inr}`);
  if (!['brand', 'seller', 'sample'].includes(p.price)) bad('price must be brand, seller or sample');
  if (!/^https:\/\//.test(p.source ?? '')) bad('source is not a web page');
  if (!Array.isArray(p.photos) || !p.photos.length || p.photos.some((u) => !/^https:\/\//.test(u))) bad('photos');
  if (new Set(p.photos).size !== p.photos?.length) bad('same photo twice');
  if (!(p.highlights?.length >= 2 && p.highlights.length <= 4)) bad('needs 2 to 4 highlights');
  if (!(p.specs?.length >= 2 && p.specs.length <= 8) || p.specs.some((s) => s.length !== 2 || !s[0] || !s[1])) bad('needs 2 to 8 specs');
  if (p.description?.length > 220) bad('description over 220 letters');
  if (p.highlights?.some((h) => h.length > 60)) bad('highlight over 60 letters');
  for (const t of [p.name, p.description, ...(p.highlights ?? []), ...(p.specs ?? []).flat()]) if (BANNED.test(t ?? '')) bad(`wording: ${t}`);
  for (const s of p.specs ?? []) if (/[|:]/.test(s[0]) || /\|/.test(s[1])) bad(`spec has | or : in it: ${s}`);
  if (new Set((p.specs ?? []).map((s) => s[0])).size !== p.specs?.length) bad('same spec twice');
  // A book's brand is its publisher, which does not belong in the title.
  const name = BOOKS.has(category) || p.name?.toLowerCase().startsWith(p.brand?.toLowerCase()) ? p.name : `${p.brand} ${p.name}`;
  const id = p.id ?? slug(name).slice(0, 80).replace(/-$/, ''); // an id already on the shelf is part of its address
  if (name?.length > 80) bad('name with its brand is over 80 letters');
  if (taken.has(id)) bad(`already in the store (${taken.get(id)})`);
  for (const key of [id, p.source, p.photos?.[0]]) {
    if (seen.has(key)) bad(`same product as ${seen.get(key)}`);
    seen.set(key, i + 1);
  }
  return { id, leaf: p.leaf, brand: p.brand, name, inr: Math.round(p.inr), price: p.price, source: p.source, photos: p.photos.slice(0, 3), description: p.description, highlights: p.highlights, specs: p.specs, sizes: p.sizes ?? [] };
});

const count = {};
for (const x of items) count[x.leaf] = (count[x.leaf] ?? 0) + 1;
console.log(`${category}: ${items.length} products`, count);
if (faults.length) {
  console.log(`${faults.length} faults\n  ${faults.slice(0, 80).join('\n  ')}`);
  process.exit(1);
}
// Not faults, but each one is seen on the shelf.
const advice = [];
for (const [leaf, n] of Object.entries(count)) {
  if (n < 20) advice.push(`${leaf} has ${n}: under 20, so it will not be shown as a sub-category`);
  const by = {};
  for (const x of items) if (x.leaf === leaf) by[x.brand] = (by[x.brand] ?? 0) + 1;
  const [brand, most] = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  if (n >= 6 && most > n / 3) advice.push(`${leaf}: ${most} of ${n} are ${brand}`);
}
const single = items.filter((x) => x.photos.length < 2).length;
if (single) advice.push(`${single} of ${items.length} have one photo`);
if (advice.length) console.log(`  ${advice.join('\n  ')}`);
if (only) process.exit(0);

mkdirSync(PHOTOS, { recursive: true });
mkdirSync(RANGE, { recursive: true });
mkdirSync(sheets, { recursive: true });
const shelf = join(RANGE, `${category}.json`);
const before = new Map(existsSync(shelf) ? JSON.parse(readFileSync(shelf, 'utf8')).map((p) => [p.id, p]) : []);
const notes = [];
const jobs = items.map((x) => async () => {
  const kept = [];
  let first = true;
  const old = before.get(x.id);
  for (const url of x.photos) {
    // The second photo is never the main one: without its first photo a product stays off the shelf.
    if (!first && !kept.length) break;
    first = false;
    const out = join(PHOTOS, `${x.id}${kept.length ? `-${kept.length + 1}` : ''}.webp`);
    if (!again.has(basename(out, '.webp')) && old?.photos[kept.length] === url && existsSync(out)) { kept.push(url); continue; }
    try {
      const r = await fetch(url, { headers: { accept: 'image/avif,image/webp,image/png,image/jpeg' }, signal: AbortSignal.timeout(40_000) });
      if (!r.ok) throw new Error(`${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const m = await sharp(buf).metadata();
      if (Math.max(m.width, m.height) < 700) throw new Error(`only ${m.width} × ${m.height}`);
      if (!kept.length && Math.max(m.width, m.height) < 1000) notes.push(`${x.id}: main photo is soft, ${m.width} × ${m.height}`);
      await place(buf, out, kept.length ? { max: 1000, quality: 76 } : { max: 1200, quality: 80 });
      kept.push(url);
    } catch (e) {
      notes.push(`${x.id}: photo ${x.photos.indexOf(url) + 1} skipped (${String(e.message).split('\n')[0]})`);
    }
  }
  x.photos = kept;
});
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
const good = items.filter((x) => x.photos.length);
writeFileSync(shelf, `[\n${good.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
for (const x of items) if (!x.photos.length) notes.push(`NOT STOCKED, no main photo: ${x.id}`);
const bytes = good.reduce((n, x) => n + x.photos.reduce((m, _, i) => m + statSync(join(PHOTOS, `${x.id}${i ? `-${i + 1}` : ''}.webp`)).size, 0), 0);
console.log(`${good.length} on the shelf, ${good.reduce((n, x) => n + x.photos.length, 0)} photos, ${(bytes / 1e6).toFixed(1)} MB`);
if (notes.length) console.log(`  ${notes.join('\n  ')}`);

// Contact sheets: every photo with its number and name, 40 products to a sheet, to be looked at by a person.
const W = 200;
for (let s = 0; s * 40 < good.length; s++) {
  const part = good.slice(s * 40, s * 40 + 40);
  const tiles = [];
  for (const [i, x] of part.entries()) {
    const left = (i % 4) * (W * 2 + 20);
    const top = Math.floor(i / 4) * (W + 40);
    for (const k of [0, 1]) if (x.photos[k]) tiles.push({ input: await sharp(join(PHOTOS, `${x.id}${k ? '-2' : ''}.webp`)).resize(W, W).png().toBuffer(), left: left + k * W, top });
    const t = `${s * 40 + i + 1} ${x.name}`.slice(0, 58).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    tiles.push({ input: Buffer.from(`<svg width="${W * 2}" height="34"><text x="4" y="14" font-family="Helvetica" font-size="13">${t}</text><text x="4" y="30" font-family="Helvetica" font-size="12" fill="#666">${x.leaf.replace(`${category}-`, '')} · Rs ${x.inr}</text></svg>`), left, top: top + W + 2 });
  }
  const out = join(sheets, `${category}-${s + 1}.png`);
  await sharp({ create: { width: 4 * (W * 2 + 20), height: Math.ceil(part.length / 4) * (W + 40), channels: 3, background: '#fff' } }).composite(tiles).png().toFile(out);
  console.log(out);
}
