'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useSyncExternalStore } from 'react';
import { vouchers } from '@edge/api';
import { useApi, useWallet } from '@/lib/api';

type Brand = vouchers.VoucherBrand;

/** A brand summary already in the cache (grid, similar rail) so the card art can render — and morph — instantly. */
function useCachedBrand(id: string): Brand | undefined {
  const qc = useQueryClient();
  return useMemo(() => {
    for (const [, data] of qc.getQueriesData<{ items?: Brand[] }>({ queryKey: [vouchers.listBrands.id] })) {
      const hit = data?.items?.find((b) => b.id === id);
      if (hit) return hit;
    }
    for (const [, data] of qc.getQueriesData<{ similar?: Brand[] }>({ queryKey: [vouchers.getBrand.id] })) {
      const hit = data?.similar?.find((b) => b.id === id);
      if (hit) return hit;
    }
    return undefined;
  }, [qc, id]);
}

export function useBrand(id: string) {
  const q = useApi(vouchers.getBrand, { params: { id } }, { staleTime: 5 * 60_000 });
  const cached = useCachedBrand(id);
  return { ...q, head: q.data ?? cached };
}

/** Denomination helpers shared by the detail, gift and pay steps. */
export function pickAmount(b: vouchers.VoucherBrandDetail | undefined, amt: number | null | undefined) {
  if (!b) return amt ?? null;
  if (amt && b.denominations.some((d) => d.inr === amt)) return amt;
  return (b.denominations.find((d) => d.popular) ?? b.denominations[0])?.inr ?? null;
}

export const clampQty = (q: number | null | undefined) => Math.max(1, Math.min(5, Math.round(q ?? 1)));

const noop = () => () => {};
/**
 * False while React hydrates server HTML, true after. Shared queries (the wallet is also read by the header)
 * can resolve before a Suspense boundary hydrates, so values from them must wait for this to avoid a mismatch.
 */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** The live wallet, hidden until hydration finishes (see useHydrated). */
export function useWalletAfterHydration() {
  const q = useWallet();
  const hydrated = useHydrated();
  return hydrated ? q : { ...q, data: undefined, isPending: true as const };
}
