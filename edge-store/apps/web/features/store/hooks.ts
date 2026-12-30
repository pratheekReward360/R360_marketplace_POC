'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { store } from '@edge/api';
import { DEFAULT_POINTS_PER_ITEM, startPoints } from '@edge/core';
import { apiKey, useApi, useApiMutation, useWallet } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { createLocalStore } from '@/lib/local-store';
import { toast } from '@/components/ui';

type Cart = store.Cart;
type Wishlist = store.Wishlist;

/** Keep the header badge and every cart view in step with a mutation's response. */
export function useSetCart() {
  const qc = useQueryClient();
  return (cart: Cart) => {
    qc.setQueryData(apiKey(store.getCart), cart);
    // A checkout opened earlier must never show the old cart.
    void qc.invalidateQueries({ queryKey: [store.getQuote.id] });
  };
}

/** Points the member picked for the whole cart with the slider; null = the usual points for each item. */
const cartPoints = createLocalStore<number | null>('edgestore.cart-points', null, (v): v is number | null => v === null || (typeof v === 'number' && v >= 0));

// Named like a hook, so the React compiler never caches the call.
const usePickedCartPoints = cartPoints.use;

/**
 * Points in use on the cart. Starts at the usual points for every item, so a new item only ever adds
 * points. An amount picked with the slider stays until the cart is empty again.
 */
export function useCartPoints() {
  const picked = usePickedCartPoints();
  const { data: cart } = useLiveCart();
  const balance = useLiveWallet().data?.points ?? 0;
  const lines = cart?.lines.filter((l) => l.inStock) ?? [];
  const total = cart?.total.points ?? 0;
  const wanted = picked ?? startPoints(DEFAULT_POINTS_PER_ITEM, lines.map((l) => ({ points: l.unitPrice.points, qty: l.qty })), balance);
  return { points: lines.length ? Math.min(wanted, total, balance) : 0, set: cartPoints.set };
}

/** Add to cart with the standard toast ("View cart"). */
export function useAddToCart() {
  const router = useRouter();
  const setCart = useSetCart();
  const m = useApiMutation(store.addToCart, {
    onSuccess: (cart) => setCart(cart),
  });
  const [pendingId, setPendingId] = useState<string | undefined>();
  const add = async (input: { productId: string; variantId?: string | null; qty?: number; name?: string }, opts: { toast?: boolean } = {}) => {
    setPendingId(input.productId);
    try {
      const cart = await m.mutateAsync({ body: { productId: input.productId, variantId: input.variantId ?? null, qty: input.qty ?? 1 } });
      if (cart.count <= (input.qty ?? 1)) cartPoints.set(null); // first item of a new cart
      if (opts.toast !== false) {
        toast.success('Added to cart', {
          description: input.name,
          action: { label: 'View cart', onClick: () => router.push('/cart', { transitionTypes: ['nav-forward'] } as never) },
        });
      }
      return cart;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add to cart');
      return null;
    } finally {
      setPendingId(undefined);
    }
  };
  return { add, pending: m.isPending, pendingId };
}

/** Wishlist ids + an optimistic toggle. */
export function useWishlist() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data } = useApi(store.getWishlist, undefined, { staleTime: 60_000 });
  const key = apiKey(store.getWishlist);
  const add = useApiMutation(store.addToWishlist);
  const remove = useApiMutation(store.removeFromWishlist);
  const ids = new Set(data?.ids ?? []);

  const toggle = async (p: { id: string; name: string }) => {
    const saved = ids.has(p.id);
    const prev = qc.getQueryData<Wishlist>(key);
    qc.setQueryData<Wishlist>(key, (old) => {
      const list = old ?? { ids: [], items: [] };
      return saved ? { ids: list.ids.filter((x) => x !== p.id), items: list.items.filter((x) => x.id !== p.id) } : { ids: [p.id, ...list.ids], items: list.items };
    });
    try {
      const next = await (saved ? remove : add).mutateAsync({ params: { productId: p.id } });
      qc.setQueryData(key, next);
      if (saved)
        toast('Removed from wishlist', {
          description: p.name,
          action: {
            label: 'Undo',
            onClick: async () => qc.setQueryData(key, await add.mutateAsync({ params: { productId: p.id } })),
          },
        });
      else toast.success('Saved to wishlist', { description: p.name, action: { label: 'View', onClick: () => router.push('/store/wishlist') } });
    } catch (e) {
      qc.setQueryData(key, prev);
      toast.error(e instanceof Error ? e.message : 'Could not update your wishlist');
    }
  };
  return { ids, items: data?.items, loaded: !!data, toggle };
}

/**
 * Wallet and cart are shared with the site header, so they can already be in the cache when a store page
 * hydrates. Read them only after mount so the first client render matches the server HTML (no hydration mismatch).
 */
export function useMounted() {
  return useClientValue(() => true) === true;
}
export function useLiveWallet() {
  const q = useWallet();
  const mounted = useMounted();
  return { ...q, data: mounted ? q.data : undefined };
}
export function useLiveCart() {
  const q = useApi(store.getCart, undefined, { retry: false });
  const mounted = useMounted();
  return { ...q, data: mounted ? q.data : undefined };
}
