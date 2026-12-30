import { demoStore } from '@edge/mocks/catalogue';
import type { CatalogueSource } from './live';

/** The demo range that ships with the code. */
export const demoSource: CatalogueSource = {
  name: 'demo',
  freshMs: null,
  async load() {
    const store = demoStore();
    return { store, report: { products: store.total, skipped: {} }, fingerprint: 'demo' };
  },
};
