/** Makes a brand photo square for the store. Shared by import-store-photos.mjs and stock-shelf.mjs. */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = createRequire(join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'apps/web/package.json'));
export const sharp = createRequire(web.resolve('next/package.json'))('sharp');

/** What is round the edge: its main colour, whether it is plain, and how much of it is white. */
export async function ground(buf) {
  const { data, info } = await sharp(buf).resize(100, 100, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const px = [];
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) {
      if (x > 1 && x < 98 && y > 1 && y < 98) continue;
      const i = (y * 100 + x) * info.channels;
      px.push([data[i], data[i + 1], data[i + 2]]);
    }
  const mid = [0, 1, 2].map((k) => px.map((c) => c[k]).sort((a, b) => a - b)[px.length >> 1]);
  const near = px.filter((c) => c.every((v, k) => Math.abs(v - mid[k]) < 9)).length / px.length;
  const light = px.filter((c) => c.every((v) => v > 243)).length / px.length;
  const [r, g, b] = mid.every((v) => v > 252) ? [255, 255, 255] : mid;
  return { colour: { r, g, b }, plain: near > 0.88 || light > 0.88, light, white: mid.every((v) => v > 243) };
}

/** Can this picture be made square by carrying its short-side edges outwards? Only when those edges are smooth. */
async function smoothEdges(buf, wide) {
  const { data, info } = await sharp(buf).resize(100, 100, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => data[(y * 100 + x) * info.channels];
  let worst = 0;
  for (const e of [0, 99]) for (let k = 1; k < 100; k++) worst = Math.max(worst, wide ? Math.abs(at(k, e) - at(k - 1, e)) : Math.abs(at(e, k) - at(e, k - 1)));
  return worst < 12;
}

/** An almost white ground becomes white, or the picture shows as a grey square on a store card. */
export const toWhite = (buf, { r, g, b }) => (r + g + b === 765 ? buf : sharp(buf).removeAlpha().linear([255 / r, 255 / g, 255 / b], [0, 0, 0]).png().toBuffer());

const save = (img, out, quality) => img.webp({ quality, smartSubsample: true }).toFile(out);

async function onGround(img, bg, share, out, { write, max, quality }) {
  const { width, height } = await sharp(img).metadata();
  const long = Math.min(max * share, Math.max(width, height));
  const side = Math.round(long / share);
  const item = await sharp(img).resize(Math.round(long), Math.round(long), { fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const left = Math.round((side - item.info.width) / 2);
  const top = Math.round((side - item.info.height) / 2);
  if (write) await save(sharp({ create: { width: side, height: side, channels: 3, background: bg } }).composite([{ input: item.data, left, top }]), out, quality);
  return { side, plain: true };
}

/** Some brands' cut-outs arrive on black. Clears the black joined to the edge, keeps the largest piece left. */
async function offBlack(buf) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const kind = new Int32Array(w * h);
  const flood = (start, id, ok) => {
    const stack = [start];
    let n = 0;
    while (stack.length) {
      const p = stack.pop();
      if (kind[p] || !ok(p)) continue;
      kind[p] = id;
      n++;
      const x = p % w;
      if (x) stack.push(p - 1);
      if (x < w - 1) stack.push(p + 1);
      if (p >= w) stack.push(p - w);
      if (p < w * (h - 1)) stack.push(p + w);
    }
    return n;
  };
  const black = (p) => Math.max(data[p * c], data[p * c + 1], data[p * c + 2]) <= 20;
  for (let p = 0; p < w * h; p++) if (p < w || p >= w * (h - 1) || p % w === 0 || p % w === w - 1) flood(p, 1, black);
  let best = [0, 0];
  for (let p = 0, id = 2; p < w * h; p++) if (!kind[p]) { const n = flood(p, id, () => true); if (n > best[1]) best = [id, n]; id++; }
  for (let p = 0; p < w * h; p++) if (kind[p] !== best[0]) data.fill(255, p * c, p * c + 3);
  return sharp(data, { raw: { width: w, height: h, channels: c } }).png().toBuffer();
}

export async function place(file, out, { crop, extend, black, whole, write = true, max = 1400, quality = 88 } = {}) {
  const o = { write, max, quality };
  let flat = await sharp(file).rotate().toColourspace('srgb').flatten({ background: '#ffffff' }).png().toBuffer();
  if (black) flat = await offBlack(flat);
  if (crop) {
    const m = await sharp(flat).metadata();
    const [l, t, w, h] = crop;
    flat = await sharp(flat).extract({ left: Math.round(l * m.width), top: Math.round(t * m.height), width: Math.floor(w * m.width), height: Math.floor(h * m.height) }).png().toBuffer();
  }
  let bg = await ground(flat);
  // Some shops leave a thin white rim round a tinted picture, which would show as a box. Look just inside it.
  if (!bg.plain && !whole) {
    const m = await sharp(flat).metadata();
    const [x, y] = [Math.ceil(m.width * 0.02), Math.ceil(m.height * 0.02)];
    const inner = await sharp(flat).extract({ left: x, top: y, width: m.width - 2 * x, height: m.height - 2 * y }).png().toBuffer();
    const inside = await ground(inner);
    if (inside.plain && inside.white) [flat, bg] = [inner, inside];
  }
  if (bg.plain && bg.white) [flat, bg] = [await toWhite(flat, bg.colour), { ...bg, colour: { r: 255, g: 255, b: 255 } }];
  const { width, height } = await sharp(flat).metadata();
  const ratio = Math.max(width, height) / Math.min(width, height);
  if (bg.plain && bg.white && !whole) {
    const cut = await sharp(flat).trim({ background: bg.colour, threshold: 14 }).toBuffer();
    const c = await sharp(cut).metadata();
    const tall = Math.max(c.width, c.height) / Math.min(c.width, c.height) >= 1.4;
    return onGround(cut, bg.colour, tall ? 0.86 : 0.72, out, o); // how much of the square the product fills
  }
  if (ratio > 1.02 && (extend || bg.plain || (await smoothEdges(flat, width > height)))) {
    const full = Math.max(width, height);
    const gapX = full - width;
    const gapY = full - height;
    const square = await sharp(flat).extend({ left: gapX >> 1, right: gapX - (gapX >> 1), top: gapY >> 1, bottom: gapY - (gapY >> 1), extendWith: 'copy' }).png().toBuffer();
    const side = Math.min(max, full);
    if (write) await save(sharp(square).resize(side, side), out, quality);
    return { side, plain: true };
  }
  // On white but touching an edge: show all of it rather than cut it.
  if (bg.light > 0.4 && !whole) return onGround(flat, { r: 255, g: 255, b: 255 }, 0.86, out, o);
  const side = Math.min(max, width, height);
  if (write) await save(sharp(flat).resize(side, side, { fit: 'cover', position: 'centre' }), out, quality);
  return { side, plain: ratio < 1.1 };
}
