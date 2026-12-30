'use client';

import { useSyncExternalStore } from 'react';

/**
 * A small preference kept in this browser (localStorage). The server and the first client render always use
 * `initial`, so there is no hydration mismatch.
 */
export function createLocalStore<T>(key: string, initial: T, valid: (v: unknown) => v is T) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const get = (): T => {
    if (value !== undefined) return value;
    value = initial;
    try {
      const raw = window.localStorage.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : undefined;
      if (valid(parsed)) value = parsed;
    } catch {}
    return value;
  };
  const set = (next: T) => {
    value = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  const use = () => useSyncExternalStore(subscribe, get, () => initial);
  return { get, set, use };
}
