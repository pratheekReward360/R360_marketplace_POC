/**
 * Tries the Medusa connection and says what the store would show. Changes nothing.
 * Run: pnpm medusa:check   (reads the settings from apps/web/.env.local)
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createOrchestrator, readConfig } from '../src';
import { store } from '@edge/api';

const file = resolve(import.meta.dirname, '../../../apps/web/.env.local');
if (existsSync(file)) process.loadEnvFile(file);
try {
  const o = createOrchestrator(readConfig({ ...process.env, STORE_BACKEND: 'medusa' }));
  await o.warm();
  const { products, skipped } = o.health();
  const { items } = await o.call(store.listProducts, { query: { limit: 5 } });
  console.log(`\n${products} products can be shown. Left out: ${JSON.stringify(skipped)}\nCheck these prices against Medusa:`);
  for (const p of items) console.log(`  ${p.name}: ₹${p.price.inr.toLocaleString('en-IN')} (${p.price.points.toLocaleString('en-IN')} pts)`);
} catch (e) {
  console.error(`\nNot connected. ${(e as Error).message}`);
  process.exitCode = 1;
}
