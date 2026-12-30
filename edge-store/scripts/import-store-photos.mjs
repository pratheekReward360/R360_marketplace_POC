#!/usr/bin/env node
/**
 * Brings product photos into the store.
 *
 *   node scripts/import-store-photos.mjs <folder>           shows what matches, changes nothing
 *   node scripts/import-store-photos.mjs <folder> --write   places the photos
 *
 * Name more than one folder to layer them: a view in a later folder replaces the same view from an earlier one.
 *
 * A file is matched to a product by, in order: its numbered folder ("001-Apple-iPhone-16/01-front.png"), its number in docs/PHOTO-LIST.csv ("12.jpg", "12-2.jpg"), its product id,
 * or the words in its file and folder name. A doubtful match is listed and skipped, never guessed.
 * Photos on a plain ground are trimmed and re-centred to one size; smooth backgrounds are extended to a square; the rest
 * are cropped square. Nothing is enlarged. Saved as WebP, at most 1400 px square.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { place } from './photo-square.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'apps/web/public/assets/products/catalog');
const MANIFEST = join(root, 'packages/mocks/src/domains/store-photos.ts');

const folders = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const write = process.argv.includes('--write');
if (!folders.length) {
  console.error('Usage: node scripts/import-store-photos.mjs <folder> [more folders] [--write]');
  process.exit(1);
}

const csv = (line) => [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));
const [, ...rows] = readFileSync(join(root, 'docs/PHOTO-LIST.csv'), 'utf8').trim().split(/\r?\n/);
const products = rows.map((l) => csv(l)).map((c) => ({ no: Number(c[0]), id: c[1], brand: c[6], name: c[7] }));

const words = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const NOISE = new Set(['the', 'and', 'with', 'of', 'inch', 'image', 'img', 'photo', 'front', 'side', 'back', 'copy', 'final', 'white', 'jpg', 'png']);
const PICKS = JSON.parse(readFileSync(join(root, 'docs/photo-picks.json'), 'utf8'));
const byId = new Map(products.map((p) => [p.id, p]));
const byNo = new Map(products.filter((p) => p.no).map((p) => [p.no, p]));

function match(file) {
  const name = basename(file, extname(file));
  // Delivered sets: "001-Apple-iPhone-16/01-front.png". The folder names the product, the file names the view.
  const dir = basename(dirname(file)).match(/^(\d{3})-/);
  const angle = name.match(/^0?([1-3])-/);
  if (dir && angle && byNo.has(Number(dir[1]))) return { p: byNo.get(Number(dir[1])), view: Number(angle[1]) };
  const num = name.match(/^(\d{1,3})(?:[-_ (]+([1-3])\)?)?$/);
  if (num && byNo.has(Number(num[1]))) return { p: byNo.get(Number(num[1])), view: Number(num[2] ?? 1) };
  const slug = words(name).join('-');
  if (byId.has(slug)) return { p: byId.get(slug), view: 1 };
  const v = slug.match(/^(.*)-([1-3])$/);
  if (v && byId.has(v[1])) return { p: byId.get(v[1]), view: Number(v[2]) };
  // A leading list number plus a name ("012 Apple iPhone 16"): trust it only if the brand agrees.
  const lead = name.match(/^(\d{1,3})[-_. ]+\D/);
  const have = new Set(words(inside(file).replace(extname(file), '')));
  const led = lead && byNo.get(Number(lead[1]));
  if (led && words(led.brand).some((w) => have.has(w))) return { p: led, view: 0 };
  const scored = products
    .map((p) => {
      const want = [...new Set(words(`${p.brand} ${p.name}`))].filter((w) => !NOISE.has(w));
      return { p, score: want.length ? want.filter((w) => have.has(w)).length / want.length : 0, size: want.length };
    })
    .sort((a, b) => b.score - a.score || b.size - a.size);
  const [a, b] = scored;
  if (a.score >= 0.75 && (a.score > b.score || a.size > b.size)) return { p: a.p, view: 0 };
  return { p: null, guess: a.score > 0.4 ? a.p : null };
}

const inside = (f) => relative(folders.findLast((d) => !relative(d, f).startsWith('..')), f);
const files = folders.flatMap((folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && /\.(jpe?g|png|webp|avif|tiff?)$/i.test(d.name) && !d.name.startsWith('.'))
    .map((d) => join(d.parentPath, d.name))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })),
);

const found = new Map();
const unsure = [];
for (const f of files) {
  const m = match(f);
  if (!m.p) unsure.push(`${inside(f)}${m.guess ? `  (maybe ${m.guess.id})` : ''}`);
  else found.set(m.p.id, [...(found.get(m.p.id) ?? []).filter((x) => !m.view || x.view !== m.view), { f, view: m.view }]);
}

const before = Object.fromEntries([...readFileSync(MANIFEST, 'utf8').matchAll(/'([a-z0-9-]+)': (\d)/g)].map((m) => [m[1], Number(m[2])]));
const small = [];
const busy = [];
const failed = [];
if (write) mkdirSync(OUT, { recursive: true });
const jobs = [...found].map(([id, list]) => async () => {
  // Numbered views first, then the rest in name order. At most three.
  const hand = PICKS[byId.get(id).no] ?? {};
  const rank = (v) => (hand.order ? hand.order.indexOf(v) : v || 9);
  const picks = list.filter((x) => rank(x.view) >= 0).sort((a, b) => rank(a.view) - rank(b.view)).slice(0, 3);
  let n = 0;
  for (const { f, view } of picks) {
    try {
      const r = await place(f, join(OUT, `${id}${n ? `-${n + 1}` : ''}.webp`), { crop: hand.crop?.[view], extend: hand.extend?.includes(view), black: hand.black?.includes(view), whole: hand.whole?.includes(view), write });
      n++;
      if (r.side < 1000) small.push(`${inside(f)}  (${r.side} px)`);
      if (!r.plain) busy.push(inside(f));
    } catch (e) {
      failed.push(`${inside(f)}  (${String(e.message).split('\n')[0]})`);
    }
  }
  if (n) before[id] = n;
  else if (hand.order) delete before[id]; // an empty order: nothing delivered is usable
});
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));

for (const id of Object.keys(before)) if (!byId.has(id)) delete before[id]; // renamed or withdrawn products

if (write) {
  const body = Object.entries(before).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `  '${k}': ${v},`).join('\n');
  writeFileSync(MANIFEST, `/** Written by scripts/import-store-photos.mjs: product id → how many photos it has in /assets/products/catalog. */\nexport const STORE_PHOTOS: Record<string, number> = {${body ? `\n${body}\n` : ''}};\n`);
}
const show = (title, l) => l.length && console.log(`\n${title} (${l.length})\n  ${l.slice(0, 60).join('\n  ')}`);
console.log(`${files.length} files, ${found.size} products matched. ${write ? 'Photos placed.' : 'Nothing changed: add --write to place them.'}`);
console.log(`Products with a photo: ${Object.keys(before).length} of ${products.length}`);
show('Not matched, skipped', unsure);
show('Too small to look sharp on the product page', small);
show('Cropped to a square, check by eye', busy);
show('Could not be read', failed);
