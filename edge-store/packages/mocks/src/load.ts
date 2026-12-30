
/**
 * Which modules answer which endpoint. A module registers its handlers when it loads, so a page only downloads the
 * journeys it uses. `internal()` loads what it calls by itself; list here what a handler reaches through
 * `provider(...)`, `onPaid(...)` or a shared slice.
 */
const MODULES = {
  account: () => import('./shared/account'),
  wallet: () => import('./shared/wallet'),
  payments: () => import('./shared/payments'),
  orders: () => import('./shared/orders'),
  notifications: () => import('./shared/notifications'),
  store: () => import('./domains/store'),
  aha: () => import('./domains/aha'),
  search: () => import('./domains/search'),
  help: () => import('./domains/help'),
};
type Module = keyof typeof MODULES;

/** Every journey with a `search.*` provider. */
const SEARCHED: Module[] = ['store', 'help'];

const PAID_BY: Record<string, Module> = { store_order: 'store' };

/** The journey that fulfils a payment: named when the payment starts, looked up by its id after that. */
async function paidBy(input: { params?: { id?: string }; body?: { purpose?: { kind?: string } } }): Promise<Module[]> {
  const kind = input.body?.purpose?.kind ?? (await MODULES.payments()).kindOf(input.params?.id ?? '');
  const m = kind && PAID_BY[kind];
  return m ? ['payments', m] : ['payments'];
}

const NEEDS: Record<string, Module[]> = {
  auth: ['account'],
  demo: ['account'],
  points: ['wallet'],
  orders: ['orders', 'store'], // the store keeps its own orders listed there
  help: ['help', 'store'],
  search: ['search', ...SEARCHED],
  'search.trending': ['search'],
  aha: ['aha', ...SEARCHED],
};

/** Loads what an endpoint needs. Later calls cost nothing: a module only loads once. */
export async function need(id: string, input: object) {
  const area = id.split('.')[0]!;
  const list = area === 'payments' ? await paidBy(input) : (NEEDS[id] ?? NEEDS[area] ?? [area as Module]);
  await Promise.all(list.map((m) => MODULES[m]?.()));
}

const PAGES: [string, Module[]][] = [
  ['/store', ['store']],
  ['/cart', ['store']],
  ['/orders', NEEDS.orders!],
];

/** Starts on the opening page's journey while the page itself is still starting, instead of after it. */
export function warm(path: string) {
  const list = PAGES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1];
  list?.forEach((m) => void MODULES[m]().catch(() => {})); // a failed load is tried again when it is needed
}
