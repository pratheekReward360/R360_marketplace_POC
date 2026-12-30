#!/usr/bin/env node
/** Turns an almost white ground pure white in store photos already saved. --write saves; without it, only counts. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ground, sharp, toWhite } from './photo-square.mjs';

const base = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'apps/web/public/assets/products');
const write = process.argv.includes('--write');
let n = 0;
let all = 0;
for (const dir of process.argv.includes('--catalog') ? ['catalog'] : ['range', 'catalog'])
  for (const f of readdirSync(join(base, dir), { recursive: true })) {
    const file = join(base, dir, String(f));
    if (!/\.webp$/.test(file) || !statSync(file).isFile()) continue;
    all++;
    const buf = readFileSync(file);
    const g = await ground(await sharp(buf).removeAlpha().toBuffer());
    const { r, g: gr, b } = g.colour;
    if (!g.plain || !g.white || r + gr + b === 765) continue;
    n++;
    if (write) await sharp(await toWhite(buf, g.colour)).webp({ quality: 88, smartSubsample: true }).toFile(file);
  }
console.log(`${n} of ${all} photos ${write ? 'whitened' : 'have an almost white ground'}`);
