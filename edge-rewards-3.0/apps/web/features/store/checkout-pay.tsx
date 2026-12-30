'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, RotateCcw, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { useEffect } from 'react';
import { isApiError, store } from '@edge/api';
import { fmtDay, fmtINR, fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { AhaTip, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Stepper } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { BUY_NOW_STEPS, CHECKOUT_STEPS } from './cart-page';
import { CheckoutSkeleton } from './checkout-address';
import { QuoteItems, SummarySkeleton, useCheckoutParams } from './checkout-common';

export function CheckoutPay() {
  const router = useRouter();
  const { addressId, buyNow, quoteQuery, points, carry } = useCheckoutParams();
  useEffect(() => {
    if (!addressId) router.replace(`/checkout/address?${carry({})}`);
  }, [addressId, router, carry]);

  const quote = useApi(store.getQuote, { query: { addressId: addressId ?? '', ...quoteQuery } }, { enabled: !!addressId, retry: false });
  const q = quote.data;

  const back = { href: `/checkout/address?${carry({ address: addressId ?? undefined })}`, label: 'Address' };
  const qErr = quote.error && isApiError(quote.error) ? quote.error : null;

  if (!addressId) return <CheckoutSkeleton />;

  return (
    <>
      <PageHeader back={back} eyebrow="Checkout" lead="Review and " accent="pay" phoneTitle="Review and pay" band>
        <Stepper steps={buyNow ? BUY_NOW_STEPS : CHECKOUT_STEPS} current={buyNow ? 1 : 2} className="mt-6 max-w-[560px]" />
      </PageHeader>

      <div className="container-edge pb-40 pt-6 lg:pb-16 lg:pt-8">
        {quote.error ? (
          qErr && ['cart_empty', 'out_of_stock', 'address_not_found', 'not_serviceable'].includes(qErr.code) ? (
            <EmptyState
              icon={<ShoppingBag />}
              title={qErr.code === 'cart_empty' ? 'Your cart is empty' : 'Your order needs another look'}
              body={qErr.message}
              action={<Button href={qErr.code === 'cart_empty' ? '/store' : qErr.code === 'out_of_stock' ? '/cart' : back.href}>{qErr.code === 'cart_empty' ? 'Explore the store' : qErr.code === 'out_of_stock' ? 'Back to cart' : 'Pick an address'}</Button>}
            />
          ) : (
            <ErrorState error={quote.error} onRetry={() => quote.refetch()} />
          )
        ) : (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
            {/* You pay: first on phone, sticky right rail on web */}
            <aside className="max-lg:order-first lg:sticky lg:top-[136px] lg:col-start-2 lg:row-start-1">
              {q ? <PayCard quote={q} addressId={addressId} buyNow={buyNow} points={points} /> : <SummarySkeleton />}
            </aside>

            <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
              <Card className="p-5 lg:p-6">
                <div className="flex items-start justify-between gap-4">
                  <p className="t-eyebrow text-ink-3">Delivering to</p>
                  <Link href={back.href} transitionTypes={['nav-back']} className="tap-target text-[14px] font-bold text-burgundy">
                    Change
                  </Link>
                </div>
                {q ? (
                  <div className="mt-3 flex items-start gap-3">
                    <MapPin className="mt-0.5 size-5 shrink-0 text-burgundy" />
                    <div>
                      <p className="t-body font-bold text-ink">
                        {q.address.name} · <span className="font-semibold text-ink-2">{q.address.label}</span>
                      </p>
                      <p className="t-body-s text-ink-2">
                        {[q.address.line1, q.address.line2].filter(Boolean).join(', ')}, {q.address.city} {q.address.pincode}
                      </p>
                    </div>
                  </div>
                ) : (
                  <Skeleton className="mt-3 h-12 w-full" />
                )}
              </Card>

              <Card className="p-5 lg:p-6">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <p className="t-eyebrow text-ink-3">{q ? `${q.count} item${q.count === 1 ? '' : 's'}` : 'Items'}</p>
                  {q && (
                    <p className="flex items-center gap-1.5 t-body-s font-bold text-ink">
                      <Truck className="size-4 text-burgundy" /> All by {fmtDay(q.deliveryBy)}
                    </p>
                  )}
                </div>
                {q ? <QuoteItems quote={q} /> : <Skeleton className="h-24 w-full" />}
              </Card>

              <ul className="grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Truck, title: 'Free delivery', body: 'Tracked to your door' },
                  { icon: RotateCcw, title: 'Easy returns', body: 'Points back the same day' },
                  { icon: ShieldCheck, title: 'Brand warranty', body: 'Genuine, sealed products' },
                ].map(({ icon: I, title: t, body }) => (
                  <li key={t} className="flex items-center gap-3 px-1">
                    <I className="size-5 shrink-0 text-burgundy" strokeWidth={1.8} />
                    <span>
                      <span className="block t-body-s font-bold text-ink">{t}</span>
                      <span className="block t-caption text-ink-3">{body}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

    </>
  );
}


/** The pay rail. Mounted once the quote is known, so the chosen points carry over exactly. */
function PayCard({ quote: q, addressId, buyNow, points }: { quote: store.CheckoutQuote; addressId: string; buyNow?: { productId: string; variantId: string | null; qty: number }; points?: number }) {
  const draft = useApiMutation(store.createDraft);
  const title = q.lines.length > 1 ? `${q.lines[0]!.brand} and ${q.lines.length - 1} more` : q.lines[0]!.name;
  const checkout = useCheckout({
    kind: 'store_order',
    title,
    totalPoints: q.total.points,
    initialShare: points !== undefined && q.total.points > 0 ? Math.min(1, points / q.total.points) : undefined,
    prepare: async () => (await draft.mutateAsync({ body: { addressId, buyNow: buyNow ? { productId: buyNow.productId, variantId: buyNow.variantId, qty: buyNow.qty } : undefined } })).id,
  });
  const c = checkout;
  const kept = Math.max(0, c.balance - c.split.points);
  return (
    <>
      <Card className="p-5 lg:p-6">
        {c.walletLoaded && q.total.points > c.balance && (
          <AhaTip className="mb-5">
            {kept >= 10
              ? `You have ${fmtNum(c.balance)} points. Pay ${fmtNum(c.split.points)} pts + ${fmtINR(c.split.inr)} on your card — we’ve kept ${fmtNum(kept)} points aside. Slide to change the mix.`
              : c.balance > 0
                ? `You have ${fmtNum(c.balance)} points. Use them all and put ${fmtINR(c.split.inr)} on your card.`
                : `You have no points right now, so the full ${fmtINR(c.split.inr)} goes on your card.`}
          </AhaTip>
        )}
        <CheckoutPanel checkout={c} verb="Slide to redeem" summary={{ label: 'Order total', sub: `${q.count} item${q.count === 1 ? '' : 's'} · free delivery` }} bare />
      </Card>
      <CheckoutBar checkout={c} verb="Slide to redeem" />
    </>
  );
}
