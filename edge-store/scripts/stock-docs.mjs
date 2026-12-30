/**
 * Writes two lists from the stocked products, so they never fall out of step with the shelves:
 *   docs/PRICE-SAMPLES.md      products whose price nobody has confirmed
 *   docs/PHOTO-RIGHTS-BRANDS.csv  who to ask about product photos, by brand and site
 *   node scripts/stock-docs.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'packages/mocks/src/catalogue/range/';
const all = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(dir + f, 'utf8')).map((p) => ({ ...p, shelf: f.replace('.json', '') })));
// The first products, written by hand and checked one by one.
const checked = JSON.parse(readFileSync('packages/mocks/src/domains/store-checked.json', 'utf8'));
const off = new Set(readFileSync('packages/mocks/src/domains/store-catalogue.ts', 'utf8').match(/OFF_SHELF = new Set\(\[([\s\S]*?)\]\)/)[1].match(/'[a-z0-9-]+'/g).map((x) => x.slice(1, -1)));
const first = Object.entries(checked).filter(([id]) => !off.has(id)).map(([id, c]) => ({ id, shelf: 'first range', photos: [], ...c, name: c.name ?? c.title }));
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const samples = [...all, ...first].filter((p) => p.price === 'sample').sort((a, b) => by(a.shelf + a.name, b.shelf + b.name));
writeFileSync('docs/PRICE-SAMPLES.md', `# Sample prices to confirm

${samples.length} of the ${all.length + first.length} products have a sample price: the product, facts and photo are real, but no current Indian price was found. The other prices were read on the page recorded with each product on 26 and 27 December 2026.

| Product | Shelf | Sample price | Product page |
|---|---|---|---|
${samples.map((p) => `| ${p.name} | ${p.shelf} | ₹${p.inr.toLocaleString('en-IN')} | ${p.source ? `<${p.source}>` : 'none found'} |`).join('\n')}

Four experiences also have sample prices: Old Delhi food walk, Ranga Shankara play, Kalakshetra campus visit and Devdan show.
`);

const rows = new Map();
for (const p of all) {
  const k = `${p.brand}\t${host(p.source)}`;
  const r = rows.get(k) ?? { products: 0, photos: 0 };
  r.products += 1;
  r.photos += p.photos.length;
  rows.set(k, r);
}
const q = (s) => (/[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
writeFileSync('docs/PHOTO-RIGHTS-BRANDS.csv', `Brand,Photos taken from,Products,Photos,Permission\n${[...rows].sort((a, b) => by(a[0].toLowerCase(), b[0].toLowerCase())).map(([k, r]) => { const [b, h] = k.split('\t'); return `${q(b)},${h},${r.products},${r.photos},Not given`; }).join('\n')}\n`);
console.log(`${samples.length} sample prices, ${rows.size} brand and site pairs`);
