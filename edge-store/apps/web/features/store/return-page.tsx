'use client';

import { focusStep } from '@/lib/focus-step';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarClock, Headset, PackageX } from 'lucide-react';
import { use, useState } from 'react';
import { notifications, orders, store, wallet } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, fmtSplit, refundPart } from '@edge/core';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useLiveWallet } from './hooks';
import { AnimatedNumber, Button, Card, Checkbox, Coin, EmptyState, ErrorState, KV, PageHeader, RadioCards, RadioList, Skeleton, SuccessTick, TextArea, Timeline, toast } from '@/components/ui';
import { Thumb } from './media';
import { nbName } from './text';
import { WhatsNext } from './whats-next';

export function ReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const doneId = useSearchParams().get('done');
  const invalidate = useInvalidate();
  const order = useApi(store.getOrder, { params: { id } });
  // ?done= names a return that was made; anything else opens the form.
  const isDone = !!doneId && (!order.data || order.data.returns.some((r) => r.id === doneId));
  const opts = useApi(store.getReturnOptions, { params: { id } }, { enabled: !isDone });
  const req = useApiMutation(store.requestReturn);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [reasonId, setReasonId] = useState<string>('');
  const [comment, setComment] = useState('');
  const [slotId, setSlotId] = useState<string>('');
  const [tried, setTried] = useState(false);

  const back = { href: `/orders/${id}`, label: 'Order' };
  const o = order.data;

  // Done state (after submit, or on refresh with ?done=)
  const done = doneId && o ? o.returns.find((r) => r.id === doneId) : null;
  if (doneId) {
    if (order.error) return <ErrorState error={order.error} onRetry={() => order.refetch()} />;
    if (!o) return <ReturnSkeleton />;
    if (done) return <Done o={o} r={done} />;
  }

  const err = opts.error ?? order.error;
  if (err)
    return (
      <>
        <PageHeader back={back} lead="Cancel or " accent="return" />
        <ErrorState error={err} onRetry={() => (opts.refetch(), order.refetch())} />
      </>
    );
  if (!opts.data || !o) return <ReturnSkeleton />;

  const d = opts.data;
  const isCancel = d.mode === 'cancel';
  if (d.mode === 'closed')
    return (
      <>
        <PageHeader back={back} lead="Returns " accent="closed" />
        <div className="container-edge pb-16">
          <Card className="mx-auto max-w-[640px]">
            <EmptyState
              icon={<PackageX />}
              title={d.note ?? 'This order can’t be returned now'}
              body="If something is wrong with your product, our team can still help. Brand warranty may cover it."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button href={`/help/contact?order=${id}`} leading={<Headset className="size-4" />}>
                    Contact us
                  </Button>
                  <Button href={back.href} variant="secondary" transitionTypes={['nav-back']}>
                    Back to order
                  </Button>
                </div>
              }
            />
          </Card>
        </div>
      </>
    );

  const eligible = d.lines.filter((l) => l.eligible);
  const sel = picked ?? eligible.map((l) => l.id);
  const orderPts = o.lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const keptPts = o.lines.filter((l) => l.state === 'active' && !sel.includes(l.id)).reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const refund = sel.length ? refundPart(o.payment.paid, o.payment.refunded, 1 - keptPts / (orderPts || 1)) : { points: 0, inr: 0 };
  const missing = !sel.length ? 'items' : !reasonId ? 'reason' : !isCancel && !slotId ? 'slot' : null;

  const submit = async () => {
    setTried(true);
    if (missing) {
      toast.error(missing === 'items' ? 'Pick at least one item' : missing === 'reason' ? 'Tell us why' : 'Pick a pickup slot');
      focusStep(`ret-${missing}`);
      return;
    }
    try {
      const res = await req.mutateAsync({ params: { id }, body: { lineIds: sel, reasonId, comment: comment.trim() || undefined, slotId: isCancel ? undefined : slotId } });
      await invalidate(store.getOrder, store.getReturnOptions, wallet.getWallet, wallet.history, orders.listOrders, notifications.listNotifications);
      router.replace(`/orders/${id}/return?done=${res.ret.id}`, { transitionTypes: ['nav-up'] } as never);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not submit. Please try again.');
    }
  };

  const verb = isCancel ? 'Cancel' : 'Return';
  const slotsByDay = d.slots.reduce<Record<string, typeof d.slots>>((m, s) => ((m[s.date] ??= []).push(s), m), {});

  return (
    <>
      <PageHeader back={back} lead={`${verb} `} accent="items" phoneTitle={`${verb} items`} />

      <div className="container-edge pb-36 lg:pb-12">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="min-w-0 space-y-5 lg:space-y-6">
            {/* 1. Items */}
            <Card id="ret-items" className="scroll-mt-40 p-5 lg:p-6">
              <StepTitle n={1} title={`Which items do you want to ${verb.toLowerCase()}?`} error={tried && missing === 'items' && 'Pick an item'} />
              <ul className="mt-3 divide-y divide-line">
                {d.lines.map((l) => (
                  <li key={l.id} className={cn('flex items-center gap-3.5 py-3', !l.eligible && 'opacity-55')}>
                    <div className="shrink-0 [&>label]:relative max-lg:[&>label]:tap">
                      <Checkbox checked={sel.includes(l.id)} onChange={(on) => l.eligible && setPicked(on ? [...sel, l.id] : sel.filter((x) => x !== l.id))} label={<span className="sr-only">{l.name}</span>} />
                    </div>
                    <Thumb src={l.image} alt={l.name} fit={l.imageFit} size={64} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 t-body-s font-semibold text-ink">{nbName(l.name)}</p>
                      <p className="t-caption text-ink-3">
                        {l.variantLabel ? `${l.variantLabel} · ` : ''}Qty {l.qty} · {fmtNum(l.unitPrice.points * l.qty)} pts
                        {!l.eligible && (l.state !== 'active' ? ' · Already handled' : ' · Not returnable')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            {/* 2. Reason */}
            <Card id="ret-reason" className="scroll-mt-40 p-5 lg:p-6">
              <StepTitle n={2} title="Why?" error={tried && missing === 'reason' && 'Pick a reason'} />
              <RadioCards label="Reason" className="mt-4" cols={2} value={reasonId} onChange={setReasonId} options={d.reasons.map((r) => ({ value: r.id, label: r.label }))} />
              <TextArea className="mt-4" label="Anything else? (optional)" placeholder={isCancel ? 'Tell us more' : 'For example, the box was dented'} value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} />
            </Card>

            {/* 3. Pickup slot */}
            {!isCancel && (
              <Card id="ret-slot" className="scroll-mt-40 p-5 lg:p-6">
                <StepTitle n={3} title="When should we pick it up?" error={tried && missing === 'slot' && 'Pick a day and time'} />
                <p className="mt-1 t-body-s text-ink-2">
                  From {o.address.label.toLowerCase()} · {o.address.line1}, {o.address.city}
                </p>
                <RadioList aria-label="Pickup slot" className="mt-4 space-y-4">
                  {Object.entries(slotsByDay).map(([date, slots]) => (
                    <div key={date}>
                      <p className="mb-2 t-body-s font-bold text-ink">{fmtDay(date)}</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {slots.map((s) => {
                          const on = slotId === s.id;
                          return (
                            <button key={s.id} type="button" role="radio" aria-checked={on} aria-label={`${fmtDay(date)}, ${s.window}`} onClick={() => setSlotId(s.id)} className={cn('flex h-12 items-center justify-center gap-2 rounded-md text-[14px] font-bold transition', on ? 'bg-burgundy text-white shadow-cta' : 'bg-white text-ink ring-1 ring-inset ring-line-strong hover:ring-ink-3')}>
                              <CalendarClock className="size-4" /> {s.window}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </RadioList>
              </Card>
            )}
          </div>

          {/* Refund summary */}
          <aside className="mt-5 lg:mt-0">
            <div className="lg:sticky lg:top-[96px]">
              <Card className="p-5 lg:p-6">
                <p className="mb-2 t-eyebrow text-ink-3">Your refund</p>
                {refund.inr > 0 && (
                  <>
                    {refund.points > 0 && <KV label={<RefundLabel title="To your points" when={isCancel ? 'As soon as you cancel' : 'When you book the pickup'} />} value={`${fmtNum(refund.points)} pts`} />}
                    <KV label={<RefundLabel title={o.payment.card ? `To ${o.payment.card.name} ••••\u00a0${o.payment.card.last4}` : 'To your card'} when={isCancel ? 'In 5–7 working days' : '5–7 working days after pickup'} />} value={fmtINR(refund.inr)} />
                  </>
                )}
                <KV
                  strong
                  className={cn(refund.inr === 0 && 'mt-0 border-t-0 pt-1')}
                  label="Total refund"
                  value={
                    refund.points === 0 && refund.inr > 0 ? (
                      <span className="t-stat-s">{fmtINR(refund.inr)}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 t-stat-s">
                        <Coin size={18} className="self-center" />
                        {fmtNum(refund.points)}
                        <span className="t-caption font-semibold text-ink-3">pts</span>
                        {refund.inr > 0 && <span>+ {fmtINR(refund.inr)}</span>}
                      </span>
                    )
                  }
                />
                {refund.inr === 0 && <p className="t-caption text-ink-3">Back to your EDGE REWARD Points {isCancel ? 'as soon as you cancel' : 'when you book the pickup'}.</p>}
                <Button size="lg" variant={isCancel ? 'destructive' : 'primary'} full className="mt-5 max-lg:hidden" loading={req.isPending} onClick={submit}>
                  {isCancel ? `Cancel ${sel.length || ''} item${sel.length === 1 ? '' : 's'}` : 'Book pickup and refund'}
                </Button>
              </Card>
            </div>
          </aside>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-(--floor) z-40 border-t border-line bg-white px-4 pb-[calc(12px+var(--safe-b))] pt-3 shadow-[0_-8px_24px_-12px_rgb(74_10_38/.18)] lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="t-caption text-ink-3">Refund</p>
            <p className="truncate t-body font-bold text-ink">
              {fmtSplit(refund.points, refund.inr)}
            </p>
          </div>
          <Button size="lg" variant={isCancel ? 'destructive' : 'primary'} loading={req.isPending} onClick={submit}>
            {isCancel ? 'Cancel items' : 'Book pickup'}
          </Button>
        </div>
      </div>
    </>
  );
}

function StepTitle({ n, title, error }: { n: number; title: string; error?: string | false }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold', error ? 'bg-danger text-white' : 'bg-burgundy text-white')}>{n}</span>
      <h2 className="t-h4 text-ink">{title}</h2>
      {error && <span className="ml-auto t-caption font-bold text-danger">{error}</span>}
    </div>
  );
}

function Done({ o, r }: { o: store.StoreOrder; r: store.StoreReturn }) {
  const { data: w } = useLiveWallet();
  const cancel = r.kind === 'cancel';
  const items = o.lines.filter((l) => r.lineIds.includes(l.id));
  const pts = r.refund.points > 0;
  const pointsStep = pts ? [{ title: `${fmtNum(r.refund.points)} points refunded`, sub: 'Back in your balance now', state: 'done' as const }] : [];
  const steps = cancel
    ? [
        { title: 'Cancelled', sub: `${items.length} item${items.length === 1 ? '' : 's'} · ${r.reason}`, state: 'done' as const },
        ...pointsStep,
        ...(r.refund.inr > 0 ? [{ title: `${fmtINR(r.refund.inr)} back to your card`, sub: 'In 5–7 working days', state: 'current' as const }] : []),
      ]
    : [
        { title: 'Return booked', sub: r.reason, state: 'done' as const },
        ...pointsStep,
        { title: `Pickup ${fmtDay(r.pickup!.date)}`, sub: r.pickup!.window, state: 'current' as const },
        ...(r.refund.inr > 0 ? [{ title: `${fmtINR(r.refund.inr)} back to your card`, sub: '5–7 working days after pickup', state: 'todo' as const }] : []),
      ];
  return (
    <>
      <PageHeader back={{ href: `/orders/${o.id}`, label: 'Order' }} lead={cancel ? 'Items ' : 'Return '} accent={cancel ? 'cancelled' : 'booked'} announce={cancel ? 'Items cancelled' : 'Return booked'} phoneTitle={cancel ? 'Items cancelled' : 'Return booked'} />
      <div className="container-edge pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <Card className="overflow-hidden">
            <div className="flex flex-col items-center px-5 pb-6 pt-8 text-center lg:flex-row lg:items-center lg:gap-6 lg:px-7 lg:text-left">
              <SuccessTick size={72} className="shrink-0" />
              <div className="mt-4 lg:mt-0">
                <p className="t-h3 text-ink">{cancel ? 'Done.' : 'Pickup booked.'} {pts ? 'Your points are back.' : 'Your money is on its way.'}</p>
                <p className="mt-1 t-body text-ink-2">
                  {cancel ? o.lines.every((l) => l.state === 'cancelled' || r.lineIds.includes(l.id)) ? 'We’ve stopped the shipment.' : 'The rest of your order is on its way.' : `Our partner will collect it on ${fmtDay(r.pickup!.date)}, ${r.pickup!.window}.`} {r.refund.inr > 0 ? (pts ? `The card part follows in 5–7 working days${cancel ? '' : ' after pickup'}.` : `It reaches your card in 5–7 working days${cancel ? '' : ' after pickup'}.`) : ''}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 border-y border-line">
              <div className="px-5 py-4 lg:px-7">
                <p className="t-caption text-ink-3">Refunded</p>
                {pts ? (
                  <p className="mt-0.5 flex items-center gap-1.5 t-stat-s text-success">
                    <Coin size={18} /> <span className="t-num">{fmtNum(r.refund.points)}</span> <span className="t-caption font-semibold text-ink-3">pts</span>
                  </p>
                ) : (
                  <p className="mt-0.5 t-num t-stat-s text-success">{fmtINR(r.refund.inr)}</p>
                )}
                {!pts && <p className="t-body-s text-ink-2">to card</p>}
                {pts && r.refund.inr > 0 && <p className="whitespace-nowrap t-num t-body-s text-ink-2">+ {fmtINR(r.refund.inr)} to card</p>}
              </div>
              <div className="border-l border-line px-5 py-4 lg:px-7">
                <p className="t-caption text-ink-3">{pts ? 'New balance' : 'Your balance'}</p>
                <p className="mt-0.5 flex items-center gap-1.5 t-stat-s text-burgundy">
                  <Coin size={18} /> {w ? <AnimatedNumber value={w.points} /> : '—'} <span className="t-caption font-semibold text-ink-3">pts</span>
                </p>
                {pts && r.refund.inr > 0 && <p className="t-body-s text-ink-3">after the refund</p>}
              </div>
            </div>
            <div className="px-5 py-6 lg:px-7">
              <Timeline items={steps} />
            </div>
          </Card>
          <aside className="mt-5 lg:sticky lg:top-[96px] lg:mt-0">
            <WhatsNext note={cancel ? undefined : 'Keep it in its original box with the tags on. The partner will check it at your door.'} />
          </aside>
        </div>
      </div>
    </>
  );
}

export function ReturnSkeleton() {
  return (
    <div className="container-edge pt-6 lg:pt-10">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-10 w-64" />
      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-5">
          <Skeleton className="h-[180px] w-full rounded-lg" />
          <Skeleton className="h-[220px] w-full rounded-lg" />
        </div>
        <Skeleton className="mt-5 h-[220px] w-full rounded-lg lg:mt-0" />
      </div>
    </div>
  );
}

function RefundLabel({ title, when }: { title: string; when: string }) {
  return (
    <span className="block">
      <span className="block">{title}</span>
      <span className="block t-caption text-ink-3">{when}</span>
    </span>
  );
}
