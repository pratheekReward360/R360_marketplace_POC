'use client';

import { useSearchParams } from 'next/navigation';
import { Truck } from 'lucide-react';
import type { Price, store } from '@edge/api';
import { fmtDay, fmtINR, fmtNum } from '@edge/core';
import { Card, Coin, KV, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { Thumb } from './media';
import { nbName } from './text';

/**
 * Checkout context carried in the URL: chosen address, the points the customer chose to use
 * (exact points, so the split never drifts between steps), and a "Redeem now" item.
 */
export function useCheckoutParams() {
  const sp = useSearchParams();
  const buy = sp.get('buy');
  const qty = Number(sp.get('qty') ?? '1') || 1;
  const v = sp.get('v');
  const pointsRaw = sp.get('points');
  const points = pointsRaw !== null && /^\d+$/.test(pointsRaw) ? Number(pointsRaw) : undefined;
  const carry = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    if (buy) {
      q.set('buy', buy);
      q.set('qty', String(qty));
      if (v) q.set('v', v);
    }
    if (pointsRaw) q.set('points', pointsRaw);
    for (const [k, val] of Object.entries(extra)) if (val) q.set(k, val);
    return q.toString();
  };
  return {
    addressId: sp.get('address'),
    buyNow: buy ? { productId: buy, variantId: v, qty } : undefined,
    quoteQuery: buy ? { productId: buy, variantId: v ?? undefined, qty } : {},
    points,
    carry,
  };
}

/** Items with their delivery dates */
export function QuoteItems({ quote, dense }: { quote: store.CheckoutQuote; dense?: boolean }) {
  // One arrival date for the whole order is shown in the card header; repeat it per line only when they differ.
  const mixed = new Set(quote.lines.map((l) => l.deliveryBy)).size > 1;
  return (
    <ul className="divide-y divide-line">
      {quote.lines.map((l) => (
        <li key={l.id} className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
          <Thumb src={l.image} alt={l.name} fit={l.imageFit} size={dense ? 56 : 72} />
          <div className="min-w-0 flex-1">
            <div className="flex gap-4">
              <p className="line-clamp-3 min-w-0 flex-1 t-body-s font-semibold text-ink">{nbName(l.name)}</p>
              {/* Wide layout: price in its own right column. Narrow (phone, and the 380px address rail): in the meta line. */}
              {!dense && <p className="shrink-0 t-num t-body-s font-bold text-ink max-lg:hidden">{fmtNum(l.unitPrice.points * l.qty)} pts</p>}
            </div>
            <p className="mt-0.5 t-caption text-ink-3">
              {l.variantLabel ? `${l.variantLabel} · ` : ''}Qty {l.qty}
              <span className={cn(!dense && 'lg:hidden')}>
                {' · '}
                <span className="t-num font-semibold text-ink-2">{fmtNum(l.unitPrice.points * l.qty)} pts</span>
              </span>
            </p>
            {!dense && mixed && (
              <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap t-caption text-ink-2">
                <Truck className="size-3.5 shrink-0 text-burgundy" /> Arrives by {fmtDay(l.deliveryBy)}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Points total with the coin, for a KV `strong` row (the one total in a summary). */
export function PointsTotal({ points }: { points: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 t-stat-s">
      <Coin size={18} className="self-center" />
      {fmtNum(points)}
      <span className="t-caption font-semibold text-ink-3">pts</span>
    </span>
  );
}

/** Items / Delivery / Total — one hairline, above the total. */
export function OrderTotals({ count, subtotal, coupon, total }: { count: number; subtotal: Price; coupon: store.AppliedCoupon | null; total: Price }) {
  return (
    <>
      <KV label={`Items (${count})`} value={`${fmtNum(subtotal.points)} pts`} />
      {!!coupon?.discount.points && <KV label={`Coupon ${coupon.code}`} value={`− ${fmtNum(coupon.discount.points)} pts`} />}
      <KV label="Delivery" value="Free" />
      <KV strong label="Total" value={<PointsTotal points={total.points} />} />
      <p className="text-right t-caption text-ink-3">or {fmtINR(total.inr)}</p>
    </>
  );
}

export function SummarySkeleton() {
  return (
    <Card className="space-y-3 p-5 lg:p-6">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-8 w-full" />
    </Card>
  );
}
