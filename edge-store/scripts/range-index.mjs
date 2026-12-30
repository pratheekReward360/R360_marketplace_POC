#!/usr/bin/env node
/** Lists every shelf file for the catalogue. Run after adding a category: node scripts/range-index.mjs */
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'packages/mocks/src/catalogue/range');
const names = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const v = (n) => n.replace(/-(\w)/g, (_, c) => c.toUpperCase());
writeFileSync(join(dir, 'index.ts'), `/** Written by scripts/range-index.mjs. */\n${names.map((n) => `import ${v(n)} from './${n}.json';`).join('\n')}\nimport type { Stocked } from '../stocked';\n\nexport const RANGE_FILES = [${names.map(v).join(', ')}] as unknown as Stocked[][];\n`);
console.log(`${names.length} categories`);
