#!/usr/bin/env node
/** Lists product photos where a tinted picture sits as a faint box on white. Redo them with stock-shelf.mjs --again=… */
import { readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sharp } from './photo-square.mjs';

const dir = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'apps/web/public/assets/products/range');
const N = 200;
for (const f of readdirSync(dir).filter((f) => f.endsWith('.webp'))) {
  const { data, info } = await sharp(join(dir, f)).resize(N, N, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => [0, 1, 2].map((k) => data[(y * N + x) * info.channels + k]);
  const white = (c) => c.every((v) => v >= 254);
  if (![at(2, 2), at(N - 3, 2), at(2, N - 3), at(N - 3, N - 3)].every(white)) continue;
  // The corners of the box, at the 86% and 72% lines.
  for (const share of [0.86, 0.72]) {
    const a = Math.round((N * (1 - share)) / 2) + 3;
    const b = N - 1 - a;
    const c = [at(a, a), at(b, a), at(a, b), at(b, b)];
    const tinted = c.filter((v) => !white(v)).length;
    if (tinted >= 3) { console.log(f.replace('.webp', '')); break; }
  }
}
