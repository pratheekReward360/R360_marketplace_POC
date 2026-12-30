'use client';

import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { BellRing, Search } from 'lucide-react';
import { account, bills, home, isApiError } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, inrToPoints } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Chip, ChipRow, EmptyState, ErrorState, KV, PageHeader, RadioCards, Select, Skeleton, Switch, TextField, Timeline, toast } from '@/components/ui';
import { BillerMark, TwoCol } from './shared';

type Detail = NonNullable<ReturnType<typeof useApi<typeof bills.account>>['data']>;

export function AutopayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: a, error, refetch } = useApi(bills.account, { params: { id } });
  if (error)
    return (
      <>
        <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Bill Pay" lead="Biller " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? <EmptyState icon={<Search />} title="This biller isn't saved" action={<Button href="/bills">Back to Bill Pay</Button>} /> : <ErrorState error={error} onRetry={refetch} />}
        </div>
      </>
    );
  if (!a) return <AutopaySkeleton />;
  if (a.mode === 'recharge' || a.category === 'credit-card')
    return (
      <>
        <PageHeader back={{ href: a.href, label: a.billerName }} eyebrow="Bill Pay" lead="Autopay " accent="not available" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState
              icon={<BellRing />}
              title={a.category === 'credit-card' ? 'Card bills are paid from the Axis app' : 'Recharges are paid as you go'}
              body={a.category === 'credit-card' ? 'Set up a standing instruction for your Axis card in the Axis Mobile app.' : 'We will remind you when the balance runs low, so you can top up with points.'}
              action={<Button href={a.href}>Back to {a.billerName}</Button>}
            />
          </Card>
        </div>
      </>
    );
  return <AutopayForm a={a} />;
}

function AutopayForm({ a }: { a: Detail }) {
  const router = useRouter();
  const { data: cards } = useApi(account.listCards);
  const credit = (cards ?? []).filter((c) => c.kind === 'credit');
  const base = a.bill?.amountInr ?? a.lastPayment?.amountInr ?? 1000;
  const presets = [...new Set([Math.ceil((base * 1.25) / 500) * 500, Math.ceil((base * 2) / 500) * 500, Math.ceil((base * 3) / 1000) * 1000])];
  // A new setup has no on/off state yet: the page itself is "turn it on". Editing an existing autopay gets the switch.
  const existing = !!a.autopay;
  const [enabled, setEnabled] = useState(existing ? a.autopay!.enabled : true);
  const [maxInr, setMaxInr] = useState(a.autopay?.maxInr ?? presets[0]!);
  const [other, setOther] = useState(!!a.autopay && !presets.includes(a.autopay.maxInr));
  const [payFrom, setPayFrom] = useState<bills.AutopayInput['payFrom']>(a.autopay?.payFrom ?? 'points_card');
  const [cardId, setCardId] = useState(a.autopay?.cardId ?? 'card_burgundy');
  const [payOn, setPayOn] = useState<bills.AutopayInput['payOn']>(a.autopay?.payOn ?? 'before_due');
  const save = useApiMutation(bills.updateAutopay, {
    invalidates: [bills.overview, bills.account, home.homeFeed],
    onSuccess: (x) => {
      toast.success(x.autopay?.enabled ? `Autopay is on for ${x.billerName}` : `Autopay is off for ${x.billerName}`);
      router.push(`/bills/${a.id}`, { transitionTypes: ['nav-back'] } as never);
    },
    onError: (e) => toast.error(e.message),
  });
  const validMax = maxInr >= 100 && maxInr <= 100000;
  const changed = enabled !== !!a.autopay?.enabled || (enabled && (maxInr !== a.autopay?.maxInr || payFrom !== a.autopay?.payFrom || cardId !== a.autopay?.cardId || payOn !== a.autopay?.payOn));
  const submit = () => save.mutate({ params: { id: a.id }, body: { enabled, maxInr, payFrom, cardId: payFrom === 'points' ? null : cardId, payOn } });
  const due = a.bill?.dueOn;
  const when = { on_bill: 'When the bill arrives', before_due: '3 days before due', on_due: 'On the due date' } as const;
  const whenSub = { on_bill: 'Pay as soon as we fetch it', before_due: 'Time to check it, never late', on_due: 'Keep your money longest' } as const;
  const from = { points_card: 'Points first, then card', points: 'Points only', card: 'Card only' } as const;
  const runOn = due ? (payOn === 'on_due' ? fmtDay(due) : payOn === 'before_due' ? fmtDay(shift(due, -3)) : 'Today') : null;

  const action = (
    <Button size="lg" full loading={save.isPending} disabled={!changed || (enabled && !validMax)} onClick={submit}>
      {enabled ? (a.autopay?.enabled ? 'Save changes' : 'Turn on autopay') : a.autopay?.enabled ? 'Turn off autopay' : 'Save'}
    </Button>
  );

  return (
    <>
      <PageHeader back={{ href: `/bills/${a.id}`, label: a.billerName }} eyebrow="Bill Pay" lead={existing ? 'Change ' : 'Set up '} accent="autopay" phoneTitle="Autopay" sub={`${a.billerName} · ${a.consumer}`} />
      <div className="container-edge pb-[calc(110px+env(safe-area-inset-bottom))] lg:pb-16">
        <TwoCol
          main={
            <>
              <Card className="flex items-center gap-4 p-5 lg:p-6">
                <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} className="max-sm:hidden" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="t-body font-bold text-ink">{existing ? 'Autopay' : 'Pay automatically every month'}</p>
                    {existing && (
                      <span className="sm:hidden">
                        <Switch checked={enabled} onChange={setEnabled} label="Autopay" />
                      </span>
                    )}
                  </div>
                  <p className="mt-1 t-body-s text-ink-2">
                    {existing ? (enabled ? 'On. We fetch each bill and pay it on time, with a reminder 2 days before.' : 'Off. We’ll remind you before each due date instead.') : 'We fetch each bill and pay it on time. You get a reminder 2 days before.'}
                  </p>
                </div>
                {existing && (
                  <span className="max-sm:hidden">
                    <Switch checked={enabled} onChange={setEnabled} label="Autopay" />
                  </span>
                )}
              </Card>

              <div className={cn('space-y-6 transition-opacity', !enabled && 'pointer-events-none opacity-40')} aria-disabled={!enabled}>
                <Card className="p-5 lg:p-6">
                  <p className="t-h4 text-ink">Pay bills up to</p>
                  <p className="mt-1 t-body-s text-ink-2">If a bill is higher, we won’t pay it. We’ll remind you so you can check it first.</p>
                  <ChipRow className="mt-4">
                    {presets.map((p) => (
                      <Chip
                        key={p}
                        selected={!other && maxInr === p}
                        onClick={() => {
                          setOther(false);
                          setMaxInr(p);
                        }}
                      >
                        {fmtINR(p)}
                      </Chip>
                    ))}
                    <Chip selected={other} onClick={() => setOther(true)}>
                      Other
                    </Chip>
                  </ChipRow>
                  {other ? (
                    <TextField
                      autoFocus
                      aria-label="Maximum amount"
                      inputMode="numeric"
                      leading={<span className="font-semibold">₹</span>}
                      value={maxInr ? fmtNum(maxInr) : ''}
                      onChange={(e) => setMaxInr(Number(e.target.value.replace(/\D/g, '').slice(0, 6)) || 0)}
                      error={!validMax ? 'Pick an amount between ₹100 and ₹1,00,000' : undefined}
                      hint={a.bill ? `This month's bill is ${fmtINR(a.bill.amountInr)}.` : undefined}
                      className="mt-3 sm:max-w-[260px]"
                    />
                  ) : (
                    a.bill && <p className="mt-3 t-caption text-ink-3">This month’s bill is {fmtINR(a.bill.amountInr)}.</p>
                  )}
                </Card>

                <Card className="p-5 lg:p-6">
                  <p className="mb-4 t-h4 text-ink">Pay from</p>
                  <RadioCards
                    value={payFrom}
                    onChange={setPayFrom}
                    options={[
                      { value: 'points_card', label: 'Points first, then card', sub: `Uses about ${fmtNum(inrToPoints(base))} points a month. If points run short, the rest goes on your card.` },
                      { value: 'points', label: 'EDGE REWARD Points only', sub: 'If points run short, we skip and remind you.' },
                      { value: 'card', label: 'Card only', sub: 'Keep your points. Earn points on every payment.' },
                    ]}
                  />
                  {payFrom !== 'points' && (
                    <Select
                      label="Card"
                      className="mt-4 sm:max-w-[360px]"
                      value={cardId}
                      onChange={(e) => setCardId(e.target.value)}
                      options={(credit.length ? credit : [{ id: 'card_burgundy', name: 'Axis Bank Burgundy Credit Card', last4: '4521' }]).map((c) => ({ value: c.id, label: `${c.name.replace('Axis Bank ', '')} •••• ${c.last4}` }))}
                    />
                  )}
                </Card>

                <Card className="p-5 lg:p-6">
                  <p className="mb-4 t-h4 text-ink">When to pay</p>
                  <RadioCards
                    value={payOn}
                    onChange={setPayOn}
                    options={(['before_due', 'on_due', 'on_bill'] as const).map((k) => ({ value: k, label: when[k], sub: whenSub[k], badge: k === 'before_due' ? <Badge tone="brand">Recommended</Badge> : undefined }))}
                  />
                  {due && enabled && (
                    <p className="mt-4 t-body-s text-ink-2 lg:hidden">
                      {payOn === 'on_bill' ? (
                        'This month’s bill is already here, so we would pay it today.'
                      ) : (
                        <>
                          This month: we would pay on <b className="text-ink">{fmtDay(payOn === 'on_due' ? due : shift(due, -3))}</b>.
                        </>
                      )}
                    </p>
                  )}
                </Card>
              </div>
            </>
          }
          rail={
            <>
              <Card className="max-lg:hidden overflow-hidden">
                <div className="p-5">
                  <p className="t-eyebrow text-ink-3">{!existing ? 'Autopay you’re setting up' : enabled ? 'Your autopay' : 'Autopay is off'}</p>
                  {enabled ? (
                    <div className="mt-2">
                      <KV label="Pays up to" value={validMax ? fmtINR(maxInr) : '—'} />
                      <KV label="From" value={from[payFrom]} />
                      {runOn && <KV label="This month" value={runOn} />}
                    </div>
                  ) : (
                    <p className="mt-2 t-body-s text-ink-2">We’ll remind you before each due date instead.</p>
                  )}
                </div>
                <div className="border-t border-line px-5 py-4">{action}</div>
              </Card>
              <Card className="p-5">
                <p className="mb-4 t-h4 text-ink">How autopay works</p>
                <Timeline
                  items={[
                    { title: 'The bill arrives', sub: 'We fetch it from the biller on Bharat BillPay.', state: 'done' },
                    { title: 'We remind you', sub: 'A notification 2 days before we pay.', state: 'current' },
                    { title: 'We pay it', sub: 'Within your limit, from points or card. Receipt in Bill Pay.', state: 'todo' },
                  ]}
                />
                <p className="mt-4 t-caption text-ink-3">Turn it off any time. Changes apply from the next bill.</p>
              </Card>
            </>
          }
        />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">{action}</div>
    </>
  );
}

function shift(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString();
}
export function AutopaySkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-10 w-64" />
      <div className="mt-8 max-w-[860px] space-y-6">
        <Card className="h-24 p-6">
          <Skeleton className="h-4 w-1/2" />
        </Card>
        <Card className="h-44 p-6">
          <Skeleton className="h-4 w-1/3" />
        </Card>
      </div>
    </div>
  );
}
