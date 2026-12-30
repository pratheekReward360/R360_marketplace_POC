'use client';

import { hashKey, HydrationBoundary, type DehydratedState, type QueryKey } from '@tanstack/react-query';
import { createContext, useMemo, type ReactNode } from 'react';

/** One answer the server already has: the query key the page will ask with, and when the answer was read. */
export type ServerAnswer = { key: QueryKey; data: unknown; at: number };

/**
 * True while a page shows only what is the same for every member (an answer marked old, `at: 0`). Their own answer is on
 * its way: keep the place of anything about them, and don't show it yet.
 */
export const sharedOnly = (q: { data?: unknown; dataUpdatedAt: number; isPlaceholderData: boolean }) => q.data !== undefined && !q.isPlaceholderData && q.dataUpdatedAt === 0;

/** Query hashes in the server's HTML. `useApi` shows these straight away; everything else waits for hydration. */
export const ServerAnswerKeys = createContext<ReadonlySet<string>>(new Set());

/**
 * Puts answers from a Server Component into the query cache, so the page's first HTML has its content and the browser
 * starts from the same data. Shared data only (products, categories): never the balance, cart, wishlist or anything
 * else that belongs to one member.
 */
export function ServerAnswers({ answers, children }: { answers: ServerAnswer[]; children: ReactNode }) {
  const { state, keys } = useMemo(() => {
    const queries: DehydratedState['queries'] = answers.map(({ key, data, at }) => ({
      queryKey: key,
      queryHash: hashKey(key),
      dehydratedAt: at,
      state: { data, dataUpdateCount: 1, dataUpdatedAt: at, error: null, errorUpdateCount: 0, errorUpdatedAt: 0, fetchFailureCount: 0, fetchFailureReason: null, fetchMeta: null, isInvalidated: false, status: 'success' as const, fetchStatus: 'idle' as const },
    }));
    return { state: { mutations: [], queries } satisfies DehydratedState, keys: new Set(queries.map((q) => q.queryHash)) };
  }, [answers]);
  return (
    <ServerAnswerKeys value={keys}>
      <HydrationBoundary state={state}>{children}</HydrationBoundary>
    </ServerAnswerKeys>
  );
}
