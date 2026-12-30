'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  useInfiniteQuery,
  keepPreviousData,
  hashKey,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { use, useSyncExternalStore } from 'react';
import { call, wallet, type AnyEndpoint, type ApiError, type EndpointInput, type EndpointOutput } from '@edge/api';
import { ServerAnswerKeys } from './server-answers';

/** React Query key for an endpoint (+ input). Invalidating [endpoint.id] refreshes every input. */
export const apiKey = <E extends AnyEndpoint>(e: E, input?: EndpointInput<E>) => (input && Object.keys(input).length ? [e.id, input] : [e.id]);

const noop = () => () => {};
/** False during server render and hydration, true after — so first client render matches the server HTML. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/**
 * Read data:  const { data, isPending, error } = useApi(store.getProduct, { params: { id } })
 * Hydration-safe: until this component has hydrated it reports "pending" (like the server did), even if
 * another component already put the data in the cache. Answers the page came with (see `ServerAnswers`) are in the
 * HTML already, so they show at once.
 */
export function useApi<E extends AnyEndpoint>(
  e: E,
  input?: EndpointInput<E>,
  opts?: Omit<UseQueryOptions<EndpointOutput<E>, ApiError>, 'queryKey' | 'queryFn'>,
) {
  const hydrated = useHydrated();
  const inHtml = use(ServerAnswerKeys).has(hashKey(apiKey(e, input)));
  const q = useQuery<EndpointOutput<E>, ApiError>({
    queryKey: apiKey(e, input),
    queryFn: ({ signal }) => call(e, (input ?? {}) as EndpointInput<E>, signal),
    ...opts,
  });
  if (!hydrated && inHtml) return { ...q, isFetching: false, fetchStatus: 'idle' } as typeof q;
  if (!hydrated) return { ...q, data: undefined, isPending: true, isSuccess: false, status: 'pending' } as unknown as typeof q;
  return q;
}

/**
 * Cursor-paged lists (endpoints whose query has `cursor` and response has `nextCursor`).
 * When the input changes (a filter, a sort) the last list stays until the new one arrives, so nothing on the page
 * disappears under the reader's focus. `isPlaceholderData` is true meanwhile.
 */
export function useApiPages<E extends AnyEndpoint>(e: E, input?: EndpointInput<E>) {
  type Out = EndpointOutput<E> & { nextCursor: string | null };
  return useInfiniteQuery<Out, ApiError>({
    queryKey: [...apiKey(e, input), 'pages'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      const i = (input ?? {}) as { query?: Record<string, unknown> };
      return call(e, { ...i, query: { ...(i.query ?? {}), cursor: pageParam } } as unknown as EndpointInput<E>, signal) as Promise<Out>;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });
}

/**
 * Change data:  const add = useApiMutation(store.addToCart, { invalidates: [store.getCart] })
 *               add.mutate({ body: { productId, qty: 1 } })
 */
export function useApiMutation<E extends AnyEndpoint>(
  e: E,
  opts: Omit<UseMutationOptions<EndpointOutput<E>, ApiError, EndpointInput<E>>, 'mutationFn'> & { invalidates?: AnyEndpoint[] } = {},
) {
  const qc = useQueryClient();
  const { invalidates, onSuccess, ...rest } = opts;
  return useMutation<EndpointOutput<E>, ApiError, EndpointInput<E>>({
    mutationFn: (input) => call(e, input),
    onSuccess: async (data, vars, ctx, mctx) => {
      await Promise.all((invalidates ?? []).map((x) => qc.invalidateQueries({ queryKey: [x.id] })));
      return onSuccess?.(data, vars, ctx, mctx);
    },
    ...rest,
  });
}

/** Refresh endpoints by id prefix: invalidate(wallet.getWallet, orders.listOrders) */
export function useInvalidate() {
  const qc = useQueryClient();
  return (...endpoints: AnyEndpoint[]) => Promise.all(endpoints.map((x) => qc.invalidateQueries({ queryKey: [x.id] })));
}

/** The live points balance everywhere (header pill, pay panels). */
export const useWallet = () => useApi(wallet.getWallet, undefined, { staleTime: 15_000 });
