'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Plane, XCircle } from 'lucide-react';
import { use, useEffect, useMemo, useState } from 'react';
import { isApiError, notifications, orders, trips, wallet, type Trip } from '@edge/api';
import { fmtINR, fmtNum, fmtSplit } from '@edge/core';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { AhaTip, Button, Card, Checkbox, Chip, ChipRow, EmptyState, ErrorState, KV, PageHeader, Sheet, Skeleton, SuccessTick, Timeline, toast } from '@/components/ui';
import { dayLabel } from '../flights/lib';
import { PageMotion } from '../flights/page-motion';
import { TripSkeleton } from './trip-page';

const REASONS = ['Plans changed', 'Found a better option', 'Booked by mistake', 'Medical reason', 'Something else'];

/** What can be cancelled on each trip type: travellers, rooms or tickets. */
function parts(t: Trip) {
  const d = t.details;
  if (d.type === 'flight') return { noun: 'travellers', items: d.travellers.map((p) => ({ id: p.id, label: p.name, sub: p.type === 'adult' ? 'Adult' : p.type === 'child' ? 'Child' : 'Infant' })) };
  if (d.type === 'hotel') return { noun: 'rooms', items: d.rooms.map((r) => ({ id: r.id, label: r.name, sub: `${r.board} · ${r.guests}` })) };
  return { noun: 'tickets', items: d.tickets.map((x) => ({ id: x.id, label: x.label, sub: `${x.qty} ${x.qty === 1 ? 'ticket' : 'tickets'}` })) };
}

export function CancelPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = use(params);
  const sp = useSearchParams();
  const q = useApi(trips.getTrip, { params: { ref } }, { refetchOnMount: 'always', staleTime: 0 });
  if (sp.get('done') === '1') return <Done ref_={ref} t={q.data} pts={Number(sp.get('pts') ?? 0)} inr={Number(sp.get('inr') ?? 0)} fee={Number(sp.get('fee') ?? 0)} />;
  if (q.error) return <div className="container-edge py-12"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>;
  if (!q.data) return <TripSkeleton />;
  return <CancelView t={q.data} />;
}

function CancelView({ t }: { t: Trip }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const { noun, items } = parts(t);
  const [picked, setPicked] = useState<string[]>(() => items.map((i) => i.id));
  const [reason, setReason] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const whole = picked.length === items.length;
  const selection = useMemo(() => (whole ? [] : picked), [whole, picked]);
  const quote = useApiMutation(trips.cancelQuote);
  const cancel = useApiMutation(trips.cancelTrip);
  const { mutate } = quote;
  useEffect(() => {
    if (!picked.length || !t.canCancel || t.status.code === 'cancelled') return;
    mutate({ params: { ref: t.ref }, body: { selection } });
  }, [selection, picked.length, mutate, t.ref, t.canCancel, t.status.code]);

  const blocked = !t.canCancel || t.status.code === 'cancelled';
  const back = { href: `/trips/${t.ref}`, label: t.title };
  if (blocked)
    return (
      <PageMotion>
        <PageHeader back={back} eyebrow="My trips" lead="Cancel this " accent="booking" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState icon={<XCircle />} title={t.status.code === 'cancelled' ? 'Already cancelled' : 'This booking can’t be cancelled online'} body={t.status.code === 'cancelled' ? 'Your refund is on its way. Points came back at once.' : 'It may be too close to departure. Our travel desk can still help.'} action={<Button href={`/help/contact?ref=${t.ref}`}>Contact the travel desk</Button>} />
          </Card>
        </div>
      </PageMotion>
    );

  const qd = quote.data;
  const go = async () => {
    try {
      await cancel.mutateAsync({ params: { ref: t.ref }, body: { selection, reason: reason ?? undefined } });
      await invalidate(trips.getTrip, trips.listTrips, wallet.getWallet, wallet.history, orders.listOrders, notifications.listNotifications);
      setConfirm(false);
      router.replace(`/trips/${t.ref}/cancel?done=1&pts=${qd?.refund.points ?? 0}&inr=${qd?.refundCardInr ?? 0}&fee=${qd?.fee.inr ?? 0}`, { transitionTypes: ['nav-up'] } as never);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not cancel. Nothing has changed.');
    }
  };

  const breakdown = (
    <Card className="p-5">
      <p className="mb-2 t-h4 text-ink">Your refund</p>
      {!picked.length ? (
        <p className="t-body-s text-ink-3">Pick at least one of the {noun} to see the refund.</p>
      ) : !qd || quote.isPending ? (
        <div className="space-y-3 py-1">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : (
        <>
          <KV label="You paid" value={fmtSplit(t.paid.points, t.paid.inr)} />
          <KV label="Cancellation fee" value={qd.fee.inr ? <span className="text-danger">− {fmtINR(qd.fee.inr)}</span> : 'None'} />
          <KV strong label="You get back" value={qd.refund.points || qd.refundCardInr ? fmtSplit(qd.refund.points, qd.refundCardInr) : 'Nothing'} />
          <p className="mt-1 text-right t-caption text-ink-3">
            {qd.refund.points > 0 && qd.refundCardInr > 0 ? 'Points back at once · ₹ to your Axis card in 5–7 days' : qd.refundCardInr > 0 ? 'To your Axis card in 5–7 working days' : qd.refund.points > 0 ? 'Back to your points at once' : 'The fee covers what you paid'}
          </p>
        </>
      )}
      {quote.error && <p className="mt-2 t-body-s text-danger">{quote.error.message}</p>}
    </Card>
  );

  return (
    <PageMotion>
      <PageHeader back={back} eyebrow="My trips" lead="Cancel this " accent="booking" phoneTitle="Cancel booking" sub={`${t.title} · ${dayLabel(t.startAt)} · ${t.type === 'flight' ? 'PNR' : 'Ref'} ${t.ref}`} />
      <div className="container-edge pb-[132px] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-5">
            <section>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="t-h3 text-ink">What do you want to cancel?</h2>
                  <p className="t-body-s text-ink-2">{whole ? 'The whole booking' : `${picked.length} of ${items.length} ${noun}`}</p>
                </div>
                <button type="button" onClick={() => setPicked(whole ? [] : items.map((i) => i.id))} className="tap-target shrink-0 t-body-s font-bold text-burgundy">
                  {whole ? 'Clear' : 'Select all'}
                </button>
              </div>
              <Card className="divide-y divide-line">
                {items.map((i) => (
                  <div key={i.id} className="px-4 py-2 lg:px-5">
                    <Checkbox checked={picked.includes(i.id)} onChange={(v) => setPicked(v ? [...picked, i.id] : picked.filter((x) => x !== i.id))} label={i.label} sub={i.sub} />
                  </div>
                ))}
              </Card>
            </section>
            <section>
              <h2 className="mb-3 t-h3 text-ink">Why are you cancelling?</h2>
              <ChipRow>
                {REASONS.map((r) => (
                  <Chip key={r} selected={reason === r} onClick={() => setReason(reason === r ? null : r)}>
                    {r}
                  </Chip>
                ))}
              </ChipRow>
              <p className="mt-2 t-caption text-ink-3">Optional — it helps us improve.</p>
            </section>
            {t.type === 'flight' && t.canChange && (
              <AhaTip action={{ label: 'Change date', href: `/trips/${t.ref}/change` }}>Only the date changed? Moving the flight usually costs less than cancelling — you keep the fare you paid.</AhaTip>
            )}
            <div className="lg:hidden">{breakdown}</div>
          </div>
          <aside className="hidden space-y-4 lg:sticky lg:top-[136px] lg:block">
            {breakdown}
            <Button full size="lg" variant="danger" disabled={!picked.length || !qd} onClick={() => setConfirm(true)}>
              Cancel {whole ? 'booking' : `${picked.length} ${picked.length === 1 ? noun.slice(0, -1) : noun}`}
            </Button>
            <p className="text-center t-caption text-ink-3">Refunds go back the way you paid: points to your balance, rupees to your card.</p>
          </aside>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <Button full size="lg" variant="danger" disabled={!picked.length || !qd} onClick={() => setConfirm(true)}>
          Cancel {whole ? 'booking' : `${picked.length} ${picked.length === 1 ? noun.slice(0, -1) : noun}`}
        </Button>
      </div>
      <Sheet
        open={confirm}
        onOpenChange={setConfirm}
        size="sm"
        title={whole ? 'Cancel the whole booking?' : `Cancel ${picked.length} of ${items.length} ${noun}?`}
        description="This can’t be undone."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" variant="secondary" onClick={() => setConfirm(false)}>
              Keep it
            </Button>
            <Button size="lg" variant="destructive" loading={cancel.isPending} onClick={go}>
              Yes, cancel
            </Button>
          </div>
        }
      >
        {qd && (
          <div>
            {qd.refund.points > 0 && <KV label="Points back now" value={`${fmtNum(qd.refund.points)} pts`} />}
            {qd.refundCardInr > 0 && <KV label="To your card in 5–7 days" value={fmtINR(qd.refundCardInr)} />}
            <KV label="Cancellation fee" value={qd.fee.inr ? `− ${fmtINR(qd.fee.inr)}` : 'None'} />
          </div>
        )}
      </Sheet>
    </PageMotion>
  );
}

function Done({ ref_, t, pts, inr, fee }: { ref_: string; t?: Trip; pts: number; inr: number; fee: number }) {
  return (
    <PageMotion>
      <PageHeader back={{ href: '/trips', label: 'My trips' }} eyebrow="Cancellation done" lead="Booking " accent="cancelled" phoneTitle="Cancelled" sub={t ? `${t.title} · ${t.type === 'flight' ? 'PNR' : 'Ref'} ${ref_}` : `Ref ${ref_}`}>
        <div className="mt-6 flex items-center gap-4">
          <SuccessTick size={56} />
          <p className="max-w-[520px] t-body text-ink-2">
            {pts ? <><b className="text-ink">{fmtNum(pts)} points</b> are back in your balance. </> : null}
            {inr ? <>{fmtINR(inr)} goes back to your card.</> : 'Nothing goes to your card.'}
          </p>
        </div>
      </PageHeader>
      <div className="container-edge pb-16">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <Card className="p-5 lg:p-6">
            <h2 className="mb-5 t-h3 text-ink">Refund timeline</h2>
            <Timeline
              items={[
                { title: 'Cancelled', sub: `Confirmed with the ${t?.type === 'hotel' ? 'hotel' : t?.type === 'experience' ? 'partner' : 'airline'}${fee ? ` · fee ${fmtINR(fee)}` : ''}`, state: 'done' },
                ...(pts ? [{ title: `${fmtNum(pts)} points back`, sub: 'Added to your EDGE REWARD Points just now', state: 'done' as const }] : []),
                ...(inr ? [{ title: `${fmtINR(inr)} to your Axis card`, sub: 'Usually 5–7 working days. Shows as “Travel EDGE refund”.', state: 'current' as const }] : []),
                { title: 'Refund complete', sub: inr ? 'We’ll notify you when it lands' : 'All done', state: inr ? 'todo' : 'done' },
              ]}
            />
          </Card>
          <Card className="space-y-3 self-start p-5">
            <p className="t-h4 text-ink">What now?</p>
            <Button full href="/travel" transitionTypes={['nav-back']} leading={<Plane className="size-4" />}>
              Plan a new trip
            </Button>
            <Button full variant="secondary" href="/trips" transitionTypes={['nav-back']}>
              Back to My trips
            </Button>
            <Button full variant="ghost" href="/points/history">
              See points history
            </Button>
          </Card>
        </div>
      </div>
    </PageMotion>
  );
}

