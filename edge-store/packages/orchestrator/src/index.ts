import { catalogueRoutes } from './catalogue/routes';
import { LiveCatalogue } from './catalogue/live';
import { demoSource } from './catalogue/demo';
import { readConfig, type Config } from './config';
import { createGateway } from './gateway';
import { jsonLog, type Log } from './log';
import { createMedusaClient } from './medusa/client';
import { medusaSource } from './medusa/source';

/**
 * The orchestration layer: the one server-side door between the store's screens and whatever is behind them.
 *
 *   screens → contract (@edge/api) → gateway → routes → catalogue ← source (demo range | Medusa)
 *
 * Server only. See docs/ORCHESTRATION.md.
 */
export function createOrchestrator(config: Config, log: Log = jsonLog) {
  const source = config.backend === 'medusa' ? medusaSource(createMedusaClient(config.medusa, { log }), { regionId: config.medusa.regionId, log }) : demoSource;
  const catalogue = new LiveCatalogue(source, { log });
  return {
    backend: config.backend,
    ...createGateway(catalogueRoutes(catalogue), { log }),
    /** Loads the products now, so the first visitor does not wait for them. */
    warm: () => catalogue.store().then(() => {}),
    health: () => catalogue.health(),
  };
}
export type Orchestrator = ReturnType<typeof createOrchestrator>;

// Next.js bundles pages and route handlers separately; both must share one product index.
const KEY = Symbol.for('edge.orchestrator');
type Shared = typeof globalThis & { [KEY]?: Orchestrator };

/** This server's orchestrator, made from its environment the first time it is asked for. */
export const orchestrator = (): Orchestrator => ((globalThis as Shared)[KEY] ??= createOrchestrator(readConfig(process.env)));

export { readConfig } from './config';
