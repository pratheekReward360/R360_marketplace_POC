'use client';

import { TicketPercent } from 'lucide-react';
import { useState } from 'react';
import { store } from '@edge/api';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Sheet, toast } from '@/components/ui';
import { useLiveCart, useSetCart } from './hooks';

/** The one coupon on the next order (cart or "Redeem now"). */
export function useCoupon() {
  const { data: cart } = useLiveCart();
  const setCart = useSetCart();
  const invalidate = useInvalidate();
  const put = useApiMutation(store.applyCoupon);
  const del = useApiMutation(store.removeCoupon);
  const run = async (p: Promise<store.Cart>) => {
    try {
      setCart(await p);
      await invalidate(store.getQuote, store.listCoupons);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not update the coupon');
      return false;
    }
  };
  return { code: cart?.coupon?.code ?? null, apply: (code: string) => run(put.mutateAsync({ body: { code } })), remove: () => run(del.mutateAsync(undefined as never)), pending: put.isPending || del.isPending };
}

type BuyNow = { productId: string; variantId: string | null; qty: number };

/** The best coupon is already in the total. This only shows when the member has another one that works here. */
export function CouponRow({ applied, buyNow, className }: { applied: store.AppliedCoupon | null | undefined; buyNow?: BuyNow; className?: string }) {
  const [open, setOpen] = useState(false);
  const { data } = useApi(store.listCoupons, { query: buyNow ? { productId: buyNow.productId, variantId: buyNow.variantId ?? undefined, qty: buyNow.qty } : {} }, { enabled: !!applied });
  const others = data?.filter((c) => c.code !== applied?.code) ?? [];
  if (!others.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("relative mt-2 flex items-center gap-1.5 text-[14px] font-bold text-burgundy after:absolute after:-inset-3 after:content-[''] hover:underline", className)}>
        <TicketPercent className="size-4" /> Change coupon
      </button>
      <CouponSheet open={open} onClose={() => setOpen(false)} coupons={others} />
    </>
  );
}

function CouponSheet({ open, onClose, coupons }: { open: boolean; onClose: () => void; coupons: store.Coupon[] }) {
  const { apply, pending } = useCoupon();
  const use = async (x: string) => {
    if (await apply(x)) onClose();
  };
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()} title="Coupons">
      <ul className="space-y-3">
        {coupons.map((c) => (
          <li key={c.code} className="flex items-center gap-4 rounded-lg bg-white p-4 ring-1 ring-inset ring-line">
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-sm border border-dashed border-burgundy/50 bg-blush px-2 py-0.5 text-[13px] font-bold tracking-[0.06em] text-burgundy">{c.code}</span>
              <p className="mt-2 t-body-s font-bold text-ink">{c.title}</p>
              <p className="t-caption text-ink-3">{c.terms}</p>
            </div>
            <Button variant="soft" size="sm" disabled={pending} onClick={() => use(c.code)}>
              Apply
            </Button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
