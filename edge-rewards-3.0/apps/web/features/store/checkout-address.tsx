'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, MapPinOff, Plus, ShoppingBag, Truck } from 'lucide-react';
import { useState } from 'react';
import { account, isApiError, store, type Address } from '@edge/api';
import { fmtDay, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, KV, PageHeader, Skeleton, Stepper } from '@/components/ui';
import { AddressSheet } from './address-sheet';
import { BUY_NOW_STEPS, CHECKOUT_STEPS } from './cart-page';
import { PointsTotal, QuoteItems, SummarySkeleton, useCheckoutParams } from './checkout-common';

export function CheckoutAddress() {
  const router = useRouter();
  const { carry, quoteQuery, addressId: fromUrl, buyNow } = useCheckoutParams();
  const { data: addresses, error, refetch } = useApi(account.listAddresses);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; editing: Address | null }>({ open: false, editing: null });
  const selected = sel ?? (fromUrl && addresses?.some((a) => a.id === fromUrl) ? fromUrl : null) ?? addresses?.find((a) => a.isDefault)?.id ?? addresses?.[0]?.id ?? null;
  const quote = useApi(store.getQuote, { query: { addressId: selected ?? '', ...quoteQuery } }, { enabled: !!selected, retry: false, placeholderData: (prev) => prev });
  const qErr = quote.error && isApiError(quote.error) ? quote.error : null;
  const unserviceable = qErr?.code === 'not_serviceable';
  const fatal = qErr && (qErr.code === 'cart_empty' || qErr.code === 'out_of_stock' || qErr.code === 'not_found');
  const canGo = !!selected && !!quote.data && !quote.error && !quote.isPlaceholderData;
  const go = () => canGo && router.push(`/checkout/pay?${carry({ address: selected! })}`, { transitionTypes: ['nav-forward'] } as never);
  const back = buyNow ? { href: `/store/p/${buyNow.productId}`, label: 'Product' } : { href: '/cart', label: 'Cart' };

  return (
    <>
      <PageHeader back={back} eyebrow="Checkout" lead="Where should we " accent="deliver?" phoneTitle="Delivery address" band>
        <Stepper steps={buyNow ? BUY_NOW_STEPS : CHECKOUT_STEPS} current={buyNow ? 0 : 1} className="mt-6 max-w-[560px]" />
      </PageHeader>

      <div className="container-edge pb-36 pt-6 lg:pb-16 lg:pt-8">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : fatal ? (
          <EmptyState
            icon={<ShoppingBag />}
            title={qErr.code === 'cart_empty' ? 'Your cart is empty' : 'Something in your order changed'}
            body={qErr.message}
            action={
              <Button href={qErr.code === 'cart_empty' ? '/store' : '/cart'} transitionTypes={['nav-back']}>
                {qErr.code === 'cart_empty' ? 'Explore the store' : 'Back to cart'}
              </Button>
            }
          />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <section>
              <h2 className="mb-4 t-h4 text-ink">Saved addresses</h2>
              {!addresses ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-[124px] w-full rounded-lg" />
                  ))}
                </div>
              ) : addresses.length === 0 ? (
                <Card>
                  <EmptyState icon={<MapPinOff />} title="No saved addresses yet" body="Add one and we’ll remember it for next time." action={<Button onClick={() => setSheet({ open: true, editing: null })}>Add an address</Button>} />
                </Card>
              ) : (
                <div role="radiogroup" aria-label="Delivery address" className="space-y-3">
                  {addresses.map((a) => (
                    <AddressOption key={a.id} a={a} on={a.id === selected} onSelect={() => setSel(a.id)} onEdit={() => setSheet({ open: true, editing: a })} warning={a.id === selected && unserviceable ? qErr!.message : null} />
                  ))}
                  <button type="button" onClick={() => setSheet({ open: true, editing: null })} className="tap-target flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong py-4 text-[15px] font-bold text-burgundy transition hover:border-burgundy hover:bg-blush/40">
                    <Plus className="size-5" /> Add a new address
                  </button>
                </div>
              )}
            </section>

            <aside className="mt-8 lg:mt-0">
              <div className="space-y-4 lg:sticky lg:top-[136px]">
                {!quote.data && unserviceable ? (
                  <Card className="flex items-start gap-3 p-5 lg:p-6">
                    <MapPinOff className="mt-0.5 size-5 shrink-0 text-danger" />
                    <div>
                      <p className="t-body font-bold text-ink">We can’t deliver here yet</p>
                      <p className="mt-1 t-body-s text-ink-2">{qErr!.message}</p>
                    </div>
                  </Card>
                ) : !quote.data ? (
                  <SummarySkeleton />
                ) : (
                  <Card className="p-5 lg:p-6">
                    <div className={cn('flex items-start gap-3 rounded-md bg-lavender p-3', (unserviceable || quote.isPlaceholderData) && 'opacity-50')}>
                      <Truck className="mt-0.5 size-5 shrink-0 text-burgundy" />
                      <div>
                        <p className="t-body-s font-bold text-ink">{unserviceable ? 'We can’t deliver here yet' : `Arrives by ${fmtDay(quote.data.deliveryBy)}`}</p>
                        <p className="t-caption text-ink-2">Free delivery to {quote.data.address.city} {quote.data.address.pincode}</p>
                      </div>
                    </div>
                    <p className="mt-5 t-eyebrow text-ink-3">{quote.data.source === 'buy_now' ? 'Redeeming now' : 'In your order'}</p>
                    <div className="mt-3">
                      <QuoteItems quote={quote.data} dense />
                    </div>
                    <KV strong className="mt-4" label="Total" value={<PointsTotal points={quote.data.total.points} />} />
                    <Button size="lg" full className="mt-5 max-lg:hidden" disabled={!canGo} onClick={go} trailing={<ArrowRight className="size-5" />}>
                      Deliver here
                    </Button>
                  </Card>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>

      {!fatal && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="t-caption text-ink-3">Delivery</p>
              <p className="truncate t-body-s font-bold text-ink">{unserviceable ? 'Not available here' : quote.data ? `Arrives by ${fmtDay(quote.data.deliveryBy)}` : '—'}</p>
            </div>
            <Button size="lg" disabled={!canGo} onClick={go} trailing={<ArrowRight className="size-5" />}>
              Deliver here
            </Button>
          </div>
        </div>
      )}

      <AddressSheet
        open={sheet.open}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        editing={sheet.editing}
        makeDefault={!addresses?.length}
        onSaved={(a) => setSel(a.id)}
      />
    </>
  );
}

function AddressOption({ a, on, onSelect, onEdit, warning }: { a: Address; on: boolean; onSelect: () => void; onEdit: () => void; warning: string | null }) {
  return (
    <div className={cn('relative rounded-lg bg-white shadow-card ring-inset transition', on ? 'bg-blush/40 ring-2 ring-burgundy' : 'ring-1 ring-line hover:ring-line-strong')}>
      <button type="button" role="radio" aria-checked={on} onClick={onSelect} className="flex w-full items-start gap-3.5 p-4 pr-20 text-left lg:p-5 lg:pr-24">
        <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-inset', on ? 'ring-2 ring-burgundy' : 'ring-2 ring-line-strong')}>{on && <span className="size-2.5 rounded-full bg-burgundy" />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="t-body font-bold text-ink">{a.name}</span>
            <Badge tone="brand">{a.label}</Badge>
          </span>
          <span className="mt-1 block t-body-s text-ink-2">
            {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
            <br />
            {a.city}, {a.state} {a.pincode}
          </span>
          <span className="mt-1 block t-caption text-ink-3">
            Mobile +91 {a.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}
            {a.isDefault && <span className="font-semibold text-ink-2"> · Default</span>}
          </span>
          {warning && <span className="mt-2 block t-body-s font-semibold text-danger">{warning}</span>}
        </span>
      </button>
      <button type="button" onClick={onEdit} aria-label={`Edit ${a.label} address`} className="absolute right-2 top-2 h-11 rounded-md px-3 text-[14px] font-bold text-burgundy transition hover:bg-blush lg:right-3 lg:top-3">
        Edit
      </button>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="container-edge pt-6 lg:pt-10">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-10 w-80" />
      <Skeleton className="mt-6 h-8 w-full max-w-[560px]" />
      <div className="mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-3">
          <Skeleton className="h-[124px] w-full rounded-lg" />
          <Skeleton className="h-[124px] w-full rounded-lg" />
        </div>
        <SummarySkeleton />
      </div>
    </div>
  );
}
