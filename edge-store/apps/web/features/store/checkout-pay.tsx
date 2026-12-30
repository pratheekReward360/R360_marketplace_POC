'use client';

import { ShoppingBag, MapPin, Truck } from 'lucide-react';
import { useState } from 'react';
import { account, isApiError, store } from '@edge/api';
import { fmtDay } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { CouponRow } from './coupon';
import { useLiveWallet } from './hooks';
import { PayWith, type PayWithValue } from './pay-with';
import { DeliveryChoices } from './checkout-delivery';
import { AddressPicker, CheckoutSkeleton } from './checkout-address';
import { OrderTotals, QuoteItems, SummarySkeleton, useCheckoutParams } from './checkout-common';

/** One page to finish an order: where it goes, the split, the slide. The saved address is already picked. */
export function CheckoutPay() {
  const { addressId: fromUrl, buyNow, quoteQuery, points } = useCheckoutParams();
  const { data: addresses } = useApi(account.listAddresses);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Set once an address is picked in the list: the focus returns to "Change".
  const [chose, setChose] = useState(false);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const addressId = picked ?? (fromUrl && addresses?.some((a) => a.id === fromUrl) ? fromUrl : null) ?? addresses?.find((a) => a.isDefault)?.id ?? addresses?.[0]?.id ?? null;
  const address = addresses?.find((a) => a.id === addressId);

  const quote = useApi(store.getQuote, { query: { addressId: addressId ?? '', ...quoteQuery } }, { enabled: !!addressId, retry: false, staleTime: 0, gcTime: 0, placeholderData: (prev) => prev });
  const q = quote.error ? undefined : quote.data;
  // Another address can change the days on offer: fall back to the earliest.
  const slot = q?.slots.find((s) => s.id === slotId) ?? q?.slots[0];
  const walletReady = !!useLiveWallet().data;

  const back = buyNow ? { href: `/store/p/${buyNow.productId}`, label: 'Product' } : { href: '/cart', label: 'Cart' };
  const qErr = quote.error && isApiError(quote.error) ? quote.error : null;
  const wrongPlace = qErr?.code === 'not_serviceable' || qErr?.code === 'address_not_found';

  if (!addresses) return <CheckoutSkeleton />;

  return (
    <>
      <PageHeader back={back} lead={qErr?.code === 'cart_empty' ? 'Checkout' : 'Review and '} accent={qErr?.code === 'cart_empty' ? undefined : 'pay'} phoneTitle={qErr?.code === 'cart_empty' ? 'Checkout' : 'Review and pay'} band />

      <div className="container-edge pb-40 pt-6 lg:pb-12 lg:pt-7">
        {quote.error && !wrongPlace ? (
          qErr && ['cart_empty', 'out_of_stock'].includes(qErr.code) ? (
            <Card className="mx-auto max-w-[640px]">
              <EmptyState
                icon={<ShoppingBag />}
                title={qErr.code === 'cart_empty' ? 'Your cart is empty' : 'Your order needs another look'}
                body={qErr.code === 'cart_empty' ? undefined : qErr.message}
                action={<Button size="lg" href={qErr.code === 'cart_empty' ? '/store' : '/cart'}>{qErr.code === 'cart_empty' ? 'Explore the store' : 'Back to cart'}</Button>}
              />
            </Card>
          ) : (
            <ErrorState error={quote.error} onRetry={() => quote.refetch()} />
          )
        ) : (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8 lg:gap-y-6">
            <Card className="p-5 lg:col-start-1 lg:row-start-1 lg:p-6">
              {address && !open && !wrongPlace ? (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-burgundy" />
                  <div className="min-w-0 flex-1">
                    <p className="t-body font-bold text-ink">
                      {address.name} · <span className="font-semibold text-ink-2">{address.label}</span>
                    </p>
                    <p className="t-body-s text-ink-2">
                      {[address.line1, address.line2].filter(Boolean).join(', ')}, {address.city} {address.pincode}
                    </p>
                  </div>
                  <button type="button" autoFocus={chose} onClick={() => setOpen(true)} className="relative shrink-0 text-[14px] font-bold text-burgundy after:absolute after:-inset-3 after:content-[''] hover:underline">
                    Change
                  </button>
                </div>
              ) : (
                <AddressPicker
                  addresses={addresses}
                  focusChosen={open || chose}
                  selected={addressId}
                  warning={wrongPlace ? qErr!.message : null}
                  onSelect={(id) => {
                    setPicked(id);
                    setOpen(false);
                    setChose(true);
                  }}
                />
              )}
              {q && slot && !open && <DeliveryChoices quote={q} slotId={slot.id} onSlot={setSlotId} gift={gift} onGift={setGift} />}
            </Card>

            <aside className="lg:sticky lg:top-[96px] lg:col-start-2 lg:row-span-2 lg:row-start-1">
              {q && slot && walletReady && addressId ? <PayCard quote={q} addressId={addressId} slotId={slot.id} gift={q.canGiftWrap ? gift : null} buyNow={buyNow} points={points} fresh={!quote.isFetching} onStale={() => void quote.refetch()} /> : wrongPlace || !addressId ? null : <SummarySkeleton />}
            </aside>

              <Card className="p-5 lg:col-start-1 lg:row-start-2 lg:p-6">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <p className="t-eyebrow text-ink-3">{q ? `${q.count} item${q.count === 1 ? '' : 's'}` : 'Items'}</p>
                  {slot && (
                    <p className="flex items-center gap-1.5 t-body-s font-bold text-ink">
                      <Truck className="size-4 text-burgundy" /> {fmtDay(slot.date)}
                    </p>
                  )}
                </div>
                {q ? <QuoteItems quote={q} /> : <Skeleton className="h-24 w-full" />}
              </Card>
          </div>
        )}
      </div>
    </>
  );
}

/** The pay rail. Mounted once the quote is known, so the chosen points carry over exactly. */
function PayCard({ quote: q, addressId, slotId, gift, buyNow, points, fresh, onStale }: { fresh: boolean; onStale: () => void; quote: store.CheckoutQuote; addressId: string; slotId: string; gift: string | null; buyNow?: { productId: string; variantId: string | null; qty: number }; points?: number }) {
  const draft = useApiMutation(store.createDraft);
  const title = q.lines.length > 1 ? `${q.lines[0]!.brand} and ${q.lines.length - 1} more` : q.lines[0]!.name;
  const [payWith, setPayWith] = useState<PayWithValue>({ cardId: 'card_burgundy', emi: null });
  const checkout = useCheckout({
    kind: 'store_order',
    title,
    totalPoints: q.total.points,
    initialShare: points !== undefined && q.total.points > 0 ? Math.min(1, points / q.total.points) : undefined,
    units: q.count,
    defaultCardId: payWith.cardId,
    lockCard: true,
    ready: fresh,
    onStale,
    emiMonths: payWith.emi ?? undefined, // dropped by useCheckout when the card part is under the EMI minimum
    prepare: async () => (await draft.mutateAsync({ body: { addressId, slotId, gift: gift === null ? null : { message: gift }, buyNow: buyNow ? { productId: buyNow.productId, variantId: buyNow.variantId, qty: buyNow.qty } : undefined } })).id,
  });
  const c = checkout;
  return (
    <>
      <Card className="p-5 lg:p-6">
        <OrderTotals count={q.count} subtotal={q.subtotal} coupon={q.coupon} total={q.total} />
        <CouponRow applied={q.coupon} buyNow={buyNow} />
        <CheckoutPanel checkout={c} className="mt-5 border-t border-line pt-5" bare extra={c.split.inr > 0 ? <PayWith inr={c.split.inr} value={payWith} onChange={setPayWith} /> : null} />
      </Card>
      <CheckoutBar checkout={c} />
    </>
  );
}
