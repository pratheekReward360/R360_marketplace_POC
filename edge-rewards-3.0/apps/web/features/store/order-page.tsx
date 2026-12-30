'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Copy, FileText, Headset, MapPin, PackageX, RotateCcw, Truck, XCircle } from 'lucide-react';
import { use, useEffect } from 'react';
import { store } from '@edge/api';
import { fmtDate, fmtDay, fmtDayMonth, fmtINR, fmtNum, fmtTime } from '@edge/core';
import { useApi, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AnimatedNumber, Badge, Button, Card, Coin, Confetti, EmptyState, ErrorState, KV, ListRow, PageHeader, Skeleton, SuccessTick, Timeline, toast } from '@/components/ui';
import { useAddToCart, useLiveWallet } from './hooks';
import { Thumb } from './media';
import { nbName, orderRef } from './text';
import { WhatsNext } from './whats-next';

type Order = store.StoreOrder;

function headline(o: Order) {
  switch (o.status.code) {
    case 'delivered':
      return { lead: 'Delivered ', accent: `on ${fmtDayMonth(o.deliveredAt ?? o.deliveryBy)}` };
    case 'out_for_delivery':
      return { lead: 'Arriving ', accent: 'today' };
    case 'cancelled':
      return { lead: 'Order ', accent: 'cancelled' };
    case 'return_scheduled':
      return { lead: 'Return ', accent: 'booked' };
    case 'returned':
      return { lead: 'Order ', accent: 'returned' };
    default:
      return { lead: 'Arriving ', accent: fmtDay(o.deliveryBy) };
  }
}

const LINE_STATE: Record<store.StoreOrderLine['state'], { label: string; tone: 'neutral' | 'brand' | 'success' | 'danger' } | null> = {
  active: null,
  cancelled: { label: 'Cancelled', tone: 'danger' },
  return_scheduled: { label: 'Return booked', tone: 'brand' },
  returned: { label: 'Returned', tone: 'neutral' },
};

export function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = useSearchParams().get('new') === '1';
  const { data: o, error, refetch } = useApi(store.getOrder, { params: { id } });
  const invalidate = useInvalidate();
  useEffect(() => {
    // The paid lines just left the cart: refresh the header badge.
    if (isNew) invalidate(store.getCart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);

  if (error)
    return (
      <>
        <PageHeader back={{ href: '/orders', label: 'My orders' }} eyebrow="My orders" lead="Order " accent="details" />
        {error.status === 404 ? <EmptyState icon={<PackageX />} title="We couldn’t find this order" body="Check the link, or find it in My orders." action={<Button href="/orders">Go to My orders</Button>} /> : <ErrorState error={error} onRetry={refetch} />}
      </>
    );
  if (!o) return <OrderSkeleton />;

  const h = isNew ? { lead: 'Order ', accent: 'placed' } : headline(o);
  return (
    <>
      <PageHeader
        back={{ href: '/orders', label: 'My orders' }}
        eyebrow="Reward Store order"
        lead={h.lead}
        accent={h.accent}
        phoneTitle={`Order ${orderRef(o.id)}`}
        sub={`Order ${orderRef(o.id)} · placed ${fmtDate(o.placedAt)}, ${fmtTime(o.placedAt)}`}
      />

      <div className="container-edge pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="min-w-0 space-y-5 lg:space-y-6">
            {isNew && <Success o={o} />}
            {o.status.code !== 'cancelled' && <Tracking o={o} />}
            {o.returns.map((r) => (
              <ReturnCard key={r.id} r={r} o={o} />
            ))}
            <Items o={o} />
          </div>
          <aside className="mt-5 space-y-5 lg:mt-0 lg:space-y-6">
            <div className="space-y-5 lg:sticky lg:top-[136px] lg:space-y-6">
              {isNew && <WhatsNext />}
              <Actions o={o} />
              <Payment o={o} />
              <Card className="p-5 lg:p-6">
                <p className="t-eyebrow text-ink-3">Delivery address</p>
                <div className="mt-3 flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-burgundy" />
                  <div>
                    <p className="t-body font-bold text-ink">
                      {o.address.name} · <span className="font-semibold text-ink-2">{o.address.label}</span>
                    </p>
                    <p className="t-body-s text-ink-2">
                      {[o.address.line1, o.address.line2, o.address.landmark].filter(Boolean).join(', ')}
                      <br />
                      {o.address.city}, {o.address.state} {o.address.pincode}
                    </p>
                    <p className="mt-1 t-caption text-ink-3">Mobile +91 {o.address.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}</p>
                  </div>
                </div>
              </Card>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function Success({ o }: { o: Order }) {
  const { data: w } = useLiveWallet();
  return (
    <Card className="overflow-hidden">
      <Confetti />
      <div className="flex flex-col items-center px-5 pb-6 pt-8 text-center lg:flex-row lg:items-center lg:gap-6 lg:px-7 lg:text-left">
        <SuccessTick size={72} className="shrink-0" />
        <div className="mt-4 lg:mt-0">
          <p className="t-h3 text-ink">Thank you, Aarav. Your order is in.</p>
          <p className="mt-1 t-body text-ink-2">
            It arrives by <span className="font-bold text-ink">{fmtDay(o.deliveryBy)}</span>. We’ll send updates by SMS and email.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 border-t border-line">
        <div className="px-5 py-4 lg:px-7">
          <p className="t-caption text-ink-3">Paid</p>
          {o.payment.paid.points > 0 ? (
            <p className="mt-0.5 flex items-center gap-1.5 t-stat-s text-ink">
              <Coin size={18} />
              <span className="t-num">{fmtNum(o.payment.paid.points)}</span>
              <span className="t-caption font-semibold text-ink-3">pts</span>
            </p>
          ) : (
            <p className="mt-0.5 t-stat-s text-ink">{fmtINR(o.payment.paid.inr)}</p>
          )}
          {o.payment.paid.points > 0 && o.payment.paid.inr > 0 && <p className="whitespace-nowrap t-num t-body-s text-ink-2">+ {fmtINR(o.payment.paid.inr)} on card</p>}
        </div>
        <div className="border-l border-line px-5 py-4 lg:px-7">
          <p className="t-caption text-ink-3">Balance left</p>
          <p className="mt-0.5 flex items-center gap-1.5 t-stat-s text-burgundy">
            <Coin size={18} />
            {w ? <AnimatedNumber value={w.points} /> : '—'}
            <span className="t-caption font-semibold text-ink-3">pts</span>
          </p>
          {o.payment.paid.points > 0 && o.payment.paid.inr > 0 && <p className="t-body-s text-ink-3">after this order</p>}
        </div>
      </div>
    </Card>
  );
}

function Tracking({ o }: { o: Order }) {
  const cancelled = o.status.code === 'cancelled';
  return (
    <Card className="p-5 lg:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="t-eyebrow text-ink-3">Tracking</p>
        <Badge tone={o.status.tone === 'warning' ? 'brand' : o.status.tone}>{o.status.label}</Badge>
      </div>
      {cancelled ? (
        <div className="flex items-start gap-3">
          <XCircle className="mt-0.5 size-5 shrink-0 text-ink-3" />
          <p className="t-body-s text-ink-2">This order was cancelled. Your points are back in your balance{o.payment.refunded.inr > 0 ? ' and the card part is on its way back to your card' : ''}.</p>
        </div>
      ) : (
        <Timeline items={o.tracking.map((t) => ({ title: t.title, sub: t.sub ?? undefined, state: t.state }))} />
      )}
      {o.courier && !cancelled && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex items-center gap-2 t-body-s text-ink-2">
            <Truck className="size-4 text-ink-3" />
            {o.courier.name} · AWB <span className="t-num font-bold text-ink">{o.courier.awb}</span>
          </p>
          <button
            type="button"
            className="tap-target inline-flex items-center gap-1.5 text-[14px] font-bold text-burgundy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(o.courier!.awb.replace(/\s/g, ''));
                toast.success('Tracking number copied');
              } catch {
                toast('AWB ' + o.courier!.awb);
              }
            }}
          >
            <Copy className="size-4" /> Copy
          </button>
        </div>
      )}
    </Card>
  );
}

function ReturnCard({ r, o }: { r: store.StoreReturn; o: Order }) {
  const names = o.lines.filter((l) => r.lineIds.includes(l.id)).map((l) => l.name);
  return (
    <Card className="p-5 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <p className="t-eyebrow text-ink-3">{r.kind === 'cancel' ? 'Cancellation' : 'Return'}</p>
        <Badge tone={r.kind === 'cancel' ? 'danger' : 'brand'}>{r.kind === 'cancel' ? 'Cancelled' : r.status.label}</Badge>
      </div>
      <p className="mt-3 t-body-s font-semibold text-ink">
        {names.length === o.lines.length ? (names.length === 1 ? nbName(names[0]!) : `All ${names.length} items`) : names.length <= 2 ? names.map(nbName).join(', ') : `${names.length} of ${o.lines.length} items`}
      </p>
      <p className="mt-0.5 t-caption text-ink-3">Reason: {r.reason}</p>
      {r.pickup && (
        <p className="mt-3 flex items-center gap-2 t-body-s text-ink-2">
          <RotateCcw className="size-4 text-burgundy" /> Pickup {fmtDay(r.pickup.date)}, {r.pickup.window}. Keep it in its box with the tags on.
        </p>
      )}
      <p className="mt-3 flex items-start gap-2 t-body-s text-ink-2">
        <Check className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={2.6} />
        <span>
          <span className="font-bold text-success">Refunded {fmtNum(r.refund.points)} points</span> to your balance on {fmtDayMonth(r.createdAt)}
          {r.refund.inr > 0 && <> · {fmtINR(r.refund.inr)} back to your card in 5–7 working days</>}
        </span>
      </p>
    </Card>
  );
}

function Items({ o }: { o: Order }) {
  const cart = useAddToCart();
  const delivered = o.status.code === 'delivered' || o.status.code === 'returned';
  return (
    <Card className="p-5 lg:p-6">
      <p className="t-eyebrow text-ink-3">
        {o.lines.length} item{o.lines.length === 1 ? '' : 's'}
      </p>
      <ul className="mt-2 divide-y divide-line">
        {o.lines.map((l) => {
          const st = LINE_STATE[l.state];
          return (
            <li key={l.id} className="flex gap-4 py-4 last:pb-0">
              <Link href={l.href} transitionTypes={['nav-forward']} className="shrink-0">
                <Thumb src={l.image} alt={l.name} fit={l.imageFit} size={80} className={cn(l.state === 'cancelled' && 'opacity-60')} />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="t-eyebrow text-ink-3">{l.brand}</p>
                <Link href={l.href} className="mt-0.5 line-clamp-2 t-body-s font-semibold text-ink hover:text-burgundy">
                  {nbName(l.name)}
                </Link>
                <p className="mt-0.5 t-caption text-ink-3">
                  {l.variantLabel ? `${l.variantLabel} · ` : ''}Qty {l.qty} · {fmtNum(l.unitPrice.points * l.qty)} pts
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {st && <Badge tone={st.tone}>{st.label}</Badge>}
                  {delivered && (
                    <Button variant="link" size="sm" onClick={() => cart.add({ productId: l.productId, name: l.name })}>
                      Buy it again
                    </Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Payment({ o }: { o: Order }) {
  const p = o.payment;
  const split = p.paid.points > 0 && p.paid.inr > 0;
  const refunded = p.refunded.points > 0 || p.refunded.inr > 0;
  const card = p.card ? `${p.card.name} •••• ${p.card.last4}` : 'Card';
  return (
    <Card className="overflow-hidden">
      <div className="p-5 lg:p-6">
        <p className="mb-2 t-eyebrow text-ink-3">Payment</p>
        <KV label="Items total" value={`${fmtNum(p.subtotal.points)} pts`} />
        <KV label="Delivery" value="Free" />
        {split && <KV label="Points" value={`${fmtNum(p.paid.points)} pts`} />}
        {split && <KV label={card} value={fmtINR(p.paid.inr)} />}
        <KV
          strong
          label={split ? 'You paid' : p.paid.points > 0 ? 'Paid with points' : `Paid by ${card}`}
          value={
            p.paid.points > 0 ? (
              <span className="inline-flex items-center gap-1.5 t-stat-s">
                <Coin size={18} className="self-center" />
                {fmtNum(p.paid.points)}
                <span className="t-caption font-semibold text-ink-3">pts</span>
                {split && <span>+ {fmtINR(p.paid.inr)}</span>}
              </span>
            ) : (
              <span className="t-stat-s">{fmtINR(p.paid.inr)}</span>
            )
          }
        />
        {refunded && (
          <KV
            label={<span className="text-success">Refunded</span>}
            value={<span className="font-semibold text-success">{[p.refunded.points > 0 && `${fmtNum(p.refunded.points)} pts`, p.refunded.inr > 0 && fmtINR(p.refunded.inr)].filter(Boolean).join(' + ')}</span>}
          />
        )}
      </div>
      <div className="border-t border-line">
        <ListRow
          leading={<FileText className="size-5 shrink-0 text-burgundy" />}
          title="Tax invoice"
          sub={<span className="t-num">{o.invoice.number}</span>}
          trailing={<span className="t-body-s font-bold text-burgundy">Email</span>}
          onClick={() => toast.success('Invoice sent', { description: 'We’ve emailed it to aarav.k•••@gmail.com' })}
        />
      </div>
    </Card>
  );
}

function Actions({ o }: { o: Order }) {
  const a = o.actions;
  return (
    <Card className="p-5 lg:p-6">
      <p className="t-eyebrow text-ink-3">Manage order</p>
      {a.note && <p className="mt-2 t-caption text-ink-2">{a.note}</p>}
      <div className="mt-4 grid gap-2.5">
        {a.canCancel && (
          <Button href={`/orders/${o.id}/return`} transitionTypes={['nav-forward']} variant="danger" full>
            Cancel items
          </Button>
        )}
        {a.canReturn && (
          <Button href={`/orders/${o.id}/return`} transitionTypes={['nav-forward']} variant="secondary" full leading={<RotateCcw className="size-4" />}>
            Return items
          </Button>
        )}
        <Button href={`/help/contact?order=${o.id}`} variant="secondary" full leading={<Headset className="size-4" />}>
          Get help with this order
        </Button>
      </div>
    </Card>
  );
}

export function OrderSkeleton() {
  return (
    <div className="container-edge pt-6 lg:pt-10">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-10 w-72" />
      <Skeleton className="mt-3 h-4 w-60" />
      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-5">
          <Skeleton className="h-[320px] w-full rounded-lg" />
          <Skeleton className="h-[140px] w-full rounded-lg" />
        </div>
        <Skeleton className="mt-5 h-[300px] w-full rounded-lg lg:mt-0" />
      </div>
    </div>
  );
}

