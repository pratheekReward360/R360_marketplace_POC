'use client';

import { useEffect, useState } from 'react';

/**
 * Values that depend on "now" or randomness (dates, countdowns, ids) must not be computed during
 * the prerender (Next.js Cache Components). Compute them after mount:
 *   const today = useClientValue(() => new Date())        // null on the server, Date in the browser
 */
export function useClientValue<T>(compute: () => T): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    setV(compute());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}
