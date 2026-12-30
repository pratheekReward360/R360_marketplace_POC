'use client';

import { useEffect } from 'react';
import { createLocalStore } from '@/lib/local-store';

const recent = createLocalStore<string[]>('edgestore.recently-viewed', [], (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string'));

export const useRecent = recent.use;

/** Remember a product page visit (newest first, ten at most). */
export function useRemember(id: string) {
  useEffect(() => {
    recent.set([id, ...recent.get().filter((x) => x !== id)].slice(0, 10));
  }, [id]);
}
