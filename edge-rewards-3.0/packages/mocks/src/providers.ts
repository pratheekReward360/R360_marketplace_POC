/**
 * Cross-domain hooks so one mock domain can feed another without importing its internals.
 * e.g. the bills domain provides 'home.bills' so the home feed shows live bill data.
 */
const map = new Map<string, (...args: any[]) => any>();

export function provide<F extends (...args: any[]) => any>(name: string, fn: F) {
  map.set(name, fn);
}
export function provider<F extends (...args: any[]) => any>(name: string): F | undefined {
  return map.get(name) as F | undefined;
}

/** All providers whose name starts with a prefix — e.g. every 'search.*' provider. */
export function providers<F extends (...args: any[]) => any>(prefix: string): F[] {
  return [...map.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v as F);
}
