'use client';

import { useState, useSyncExternalStore } from 'react';

const never = () => () => {};

/** False on the server and while the page hydrates, true from then on. */
export function useHydrated() {
  return useSyncExternalStore(never, () => true, () => false);
}

/**
 * Values that depend on "now" or randomness (dates, countdowns, ids) must not be computed during
 * the prerender (Next.js Cache Components). Compute them once, in the browser:
 *   const today = useClientValue(() => new Date())        // null on the server, Date in the browser
 */
export function useClientValue<T>(compute: () => T): T | null {
  const hydrated = useHydrated();
  const [v, setV] = useState<{ value: T } | null>(null);
  if (hydrated && !v) setV({ value: compute() });
  return v ? v.value : null;
}
