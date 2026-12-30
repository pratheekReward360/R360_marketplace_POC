#!/usr/bin/env node
/**
 * Lists the products whose first photo is not on a plain white ground (a room, a studio wall, a coloured panel).
 * Banners and category tiles skip them, because a scene cut to a circle looks wrong. Run again after changing photos.
 *   node scripts/scene-photos.mjs   writes packages/mocks/src/catalogue/scenes.json
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sharp } from './photo-square.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const N = 100;
const scenes = [];
let seen = 0;
for (const folder of ['range', 'catalog']) {
  const dir = join(root, 'apps/web/public/assets/products', folder);
  const files = readdirSync(dir).filter((f) => f.endsWith('.webp'));
  const all = new Set(files);
  // "-2" is a second view only when the photo it follows is there too.
  const leads = files.filter((f) => !/-\d\.webp$/.test(f) || !all.has(f.replace(/-\d\.webp$/, '.webp')));
  for (const f of leads) {
    const { data, info } = await sharp(join(dir, f)).flatten({ background: '#fff' }).resize(N, N, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
    const white = (x, y) => [0, 1, 2].every((k) => data[(y * N + x) * info.channels + k] >= 247);
    let corners = 0;
    let edge = 0;
    for (let i = 0; i < N; i++) for (const [x, y] of [[i, 1], [i, N - 2], [1, i], [N - 2, i]]) edge += white(x, y);
    for (const [x, y] of [[2, 2], [N - 3, 2], [2, N - 3], [N - 3, N - 3]]) corners += white(x, y);
    seen++;
    if (corners < 4 || edge < 4 * N * 0.55) scenes.push(f.replace('.webp', ''));
  }
}
writeFileSync(join(root, 'packages/mocks/src/catalogue/scenes.json'), `${JSON.stringify([...new Set(scenes)].sort(), null, 0).replaceAll('","', '",\n"')}\n`);
console.log(`${scenes.length} of ${seen} first photos are not on plain white`);
