import type { Store } from '@edge/mocks/catalogue';
import type { Log } from '../log';

/** What came in, and what was left out and why. */
export interface Report {
  products: number;
  skipped: Record<string, number>;
}
export interface Loaded {
  store: Store;
  report: Report;
  /** Same products, same fingerprint. */
  fingerprint: string;
}

/** Where products come from. Implement this to put another system behind the store. */
export interface CatalogueSource {
  name: string;
  /** How long products are good for before they are read again; null when they never change. */
  freshMs: number | null;
  /** Reads every product. Returns null when they are the ones already loaded. */
  load(current: string | null): Promise<Loaded | null>;
}

/** After a failed load, how long before the source is asked again. Keeps a struggling service from being hammered. */
const REST_MS = 5000;

/**
 * The products the store is showing. Loaded once and kept in memory, so browsing never waits for the source. When they
 * are no longer fresh the next request starts a reload and is answered from what is here. If a reload fails, the store keeps
 * showing the last good products; only a store that never loaded any reports an error.
 */
export class LiveCatalogue {
  private current: (Loaded & { at: number }) | null = null;
  private loading: Promise<void> | null = null;
  private failed: { at: number; error: unknown } | null = null;

  constructor(
    private readonly source: CatalogueSource,
    private readonly deps: { log: Log; now?: () => number },
  ) {}

  private now = () => (this.deps.now ?? Date.now)();
  private resting = () => !!this.failed && this.now() - this.failed.at < REST_MS;

  /** One load at a time, however many requests ask for it. */
  private reload(): Promise<void> {
    return (this.loading ??= this.read().finally(() => {
      this.loading = null;
    }));
  }

  private async read() {
    const from = this.now();
    try {
      const next = await this.source.load(this.current?.fingerprint ?? null);
      const loaded = next ?? this.current!;
      this.current = { ...loaded, at: this.now() };
      this.failed = null;
      if (next) this.deps.log('info', 'catalogue.loaded', { source: this.source.name, ms: this.now() - from, ...next.report });
    } catch (error) {
      this.failed = { at: this.now(), error };
      this.deps.log('error', 'catalogue.load_failed', { source: this.source.name, showing: this.current ? 'last good products' : 'nothing', cause: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  }

  async store(): Promise<Store> {
    if (!this.current) {
      if (this.resting() && !this.loading) throw this.failed!.error;
      await this.reload();
      return this.current!.store;
    }
    const { freshMs } = this.source;
    // Already logged; the products on show stay.
    if (freshMs !== null && this.now() - this.current.at > freshMs && !this.resting()) void this.reload().catch(() => {});
    return this.current.store;
  }

  health() {
    const c = this.current;
    return { status: c ? (this.failed ? 'stale' : 'ok') : this.failed ? 'down' : 'starting', source: this.source.name, loadedAt: c && new Date(c.at).toISOString(), ...(c?.report ?? { products: 0, skipped: {} }) };
  }
}
