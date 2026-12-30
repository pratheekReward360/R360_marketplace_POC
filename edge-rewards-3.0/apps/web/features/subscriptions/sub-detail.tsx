'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { Check, CirclePause, CirclePlay, Search, XCircle } from 'lucide-react';
import { home, subscriptions, isApiError } from '@edge/api';
import { fmtDate, fmtDay, fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApi, useApiMutation, useInvalidate, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, BrandLogo, Button, Card, Chip, ChipRow, Coin, Confetti, EmptyState, ErrorState, KV, PageHeader, RadioCards, Segmented, Sheet, Skeleton, SuccessTick, Switch, toast } from '@/components/ui';
import { CardHead, CYCLE, SubsTwoCol } from './shared';

const LENGTH = { monthly: '1 month', quarterly: '3 months', yearly: '12 months' } as const;

type Detail = NonNullable<ReturnType<typeof useApi<typeof subscriptions.get>>['data']>;

export function SubDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sp = useSearchParams();
  const { data: s, error, refetch } = useApi(subscriptions.get, { params: { id } });
  if (error)
    return (
      <>
        <PageHeader back={{ href: '/subscriptions', label: 'Subscriptions' }} eyebrow="Subscriptions" lead="Subscription " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? (
            <EmptyState icon={<Search />} title="We couldn't find this subscription" body="It may not be tracked yet. Look for it in your card spends." action={<Button href="/subscriptions/add">Find on my card</Button>} />
          ) : (
            <ErrorState error={error} onRetry={refetch} />
          )}
        </div>
      </>
    );
  if (!s) return <SubDetailSkeleton />;
  return <Body s={s} isNew={sp.get('new') === '1'} openSheet={sp.get('sheet')} />;
}

function Body({ s, isNew, openSheet }: { s: Detail; isNew: boolean; openSheet: string | null }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const { data: w } = useWallet();
  const [sheet, setSheet] = useState<'pause' | 'cancel' | null>(null);
  useEffect(() => {
    if ((openSheet === 'pause' || openSheet === 'cancel') && s.status === 'active') {
      setSheet(openSheet);
      router.replace(s.href, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const refresh = () => invalidate(subscriptions.get, subscriptions.overview, subscriptions.plans, home.homeFeed);
  useEffect(() => {
    if (isNew) invalidate(subscriptions.overview, subscriptions.plans, subscriptions.detected, home.homeFeed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
  const ppts = useApiMutation(subscriptions.payWithPoints, {
    onSuccess: async (x) => {
      await refresh();
      toast.success(x.payWithPoints ? `${x.name} will renew with points` : `${x.name} will renew on your card`);
    },
    onError: (e) => toast.error(e.message),
  });
  const resume = useApiMutation(subscriptions.resume, {
    onSuccess: async (x) => {
      await refresh();
      toast.success(`${x.name} is active again`, { description: x.renewsOn ? `Next renewal ${fmtDayMonth(x.renewsOn)}` : undefined });
    },
    onError: (e) => toast.error(e.message),
  });
  const last = s.renewals[0];
  const [allRenewals, setAllRenewals] = useState(false);
  // When every renewal went the same way, say it once in the head; rows are then just date + amount.
  const sameVia = s.renewals.length > 1 && s.renewals.every((r) => r.via === s.renewals[0]!.via) ? s.renewals[0]!.via.replace(' Credit Card', '') : null;

  return (
    <>
      <PageHeader back={{ href: '/subscriptions', label: 'Subscriptions' }} eyebrow="Subscriptions" lead={s.plan.name !== s.name ? `${s.name} ` : 'Your '} accent={s.plan.name !== s.name ? s.plan.name : s.name} phoneTitle={s.name} sub={s.source === 'edge' ? 'Bought with EDGE REWARDS' : `Tracked from your ${s.card.name} spends`} />
      <div className="container-edge pb-16">
        <SubsTwoCol
          main={
            <>
              {isNew && last && (
                <Card className="flex flex-col items-center px-6 py-8 text-center lg:py-10">
                  <Confetti />
                  <SuccessTick size={76} />
                  <h2 className="mt-5 t-h2 title-lead text-ink">
                    <span className="title-accent">{s.name}</span> is active
                  </h2>
                  <p className="mt-2 max-w-[460px] t-body text-ink-2">We sent the activation link to your registered email and mobile. Sign in to <span className="whitespace-nowrap">{s.name}</span> with the same email.</p>
                  <div className="mt-6 w-full max-w-[420px] border-t border-line pt-3 text-left">
                    {last.paid.points > 0 && <KV label="Points used" value={`${fmtNum(last.paid.points)} pts`} />}
                    {last.paid.inr > 0 && <KV label="On your card" value={fmtINR(last.paid.inr)} />}
                    {w && <KV label="Points left" value={`${fmtNum(w.points)} pts`} strong />}
                  </div>
                </Card>
              )}
              <PlanCard s={s} onResume={() => resume.mutate({ params: { id: s.id } })} resuming={resume.isPending} />
              {s.status === 'active' && (s.lastUsedDaysAgo ?? 0) >= 30 && (
                <AhaTip action={{ label: 'Pause it', onClick: () => setSheet('pause') }}>
                  You last opened {s.name} {s.lastUsedDaysAgo} days ago. Pause it and save <b className="font-bold text-burgundy">{fmtINR(s.monthlyInr)} a month</b>.
                </AhaTip>
              )}
              {s.status === 'active' && (
                <Card className="flex items-center gap-4 p-5 lg:p-6">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush max-sm:hidden">
                    <Coin size={24} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="t-body font-bold text-ink">Renew with points automatically</p>
                      <span className="sm:hidden">
                        <Switch checked={s.payWithPoints} disabled={ppts.isPending} onChange={(v) => ppts.mutate({ params: { id: s.id }, body: { enabled: v } })} label="Renew with points" />
                      </span>
                    </div>
                    <p className="mt-1 t-body-s text-ink-2 max-sm:mt-2">
                      {s.payWithPoints ? (
                        <>
                          Next renewal uses <b className="t-num text-ink">{fmtNum(s.renewalPoints)} points</b>. If points run short, we charge your {s.card.name} •••• {s.card.last4}.
                        </>
                      ) : (
                        <>
                          Use <b className="t-num text-ink">{fmtNum(s.renewalPoints)} points</b> instead of {fmtINR(s.plan.priceInr)} on your {s.card.name} •••• {s.card.last4}.
                        </>
                      )}
                    </p>
                  </div>
                  <span className="max-sm:hidden">
                    <Switch checked={s.payWithPoints} disabled={ppts.isPending} onChange={(v) => ppts.mutate({ params: { id: s.id }, body: { enabled: v } })} label="Renew with points" />
                  </span>
                </Card>
              )}
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between gap-4 px-4 pb-3 pt-4 lg:px-5 lg:pt-5">
                  <div className="min-w-0">
                    <h2 className="t-h4 text-ink">Renewal history</h2>
                    <p className="truncate t-caption text-ink-3">{sameVia ? `All on ${sameVia}` : `${s.renewals.length} ${s.renewals.length === 1 ? 'payment' : 'payments'}`}</p>
                  </div>
                  {s.renewals.length > 3 && (
                    <Button variant="link" onClick={() => setAllRenewals((v) => !v)} className="min-h-11 shrink-0 t-body-s">
                      {allRenewals ? 'Show fewer' : `Show all ${s.renewals.length}`}
                    </Button>
                  )}
                </div>
                {s.renewals.length === 0 ? (
                  <p className="border-t border-line px-5 py-6 t-body-s text-ink-3">No renewals yet.</p>
                ) : (
                  <div className="divide-y divide-line border-t border-line">
                    {(allRenewals ? s.renewals : s.renewals.slice(0, 3)).map((r) => (
                      <div key={r.id} className={cn('flex items-center gap-3 px-4 py-2.5 lg:px-5', sameVia ? 'min-h-12' : 'min-h-14')}>
                        <span className="min-w-0 flex-1">
                          <span className="block t-body-s text-ink-2">{fmtDate(r.on)}</span>
                          {!sameVia && <span className="block truncate t-caption text-ink-2">{r.via}</span>}
                        </span>
                        <span className="text-right">
                          <span className="block t-num t-body-s font-bold text-ink">{fmtINR(r.amountInr)}</span>
                          {r.paid.points > 0 && <span className="block t-micro font-bold text-burgundy">{fmtNum(r.paid.points)} pts</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          }
          rail={
            <>
              <Manage s={s} onPause={() => setSheet('pause')} onCancel={() => setSheet('cancel')} onResume={() => resume.mutate({ params: { id: s.id } })} resuming={resume.isPending} />
              <Card className="p-5">
                <p className="mb-2 t-h4 text-ink">Details</p>
                <KV label="Plan" value={`${s.plan.name !== s.name ? `${s.plan.name} · ` : `${LENGTH[s.plan.cycle]} · `}${fmtINR(s.plan.priceInr)} ${CYCLE[s.plan.cycle]}`} />
                {s.plan.cycle !== 'yearly' && <KV label="Per year" value={fmtINR(s.yearlyInr)} />}
                <KV label="Member since" value={fmtDate(s.startedOn)} />
                {s.payWithPoints ? (
                  <KV label="Renews with" value={`Points, then ${s.card.name.replace(' Credit Card', '')} •••• ${s.card.last4}`} />
                ) : (
                  <KV label="Charged to" value={`${s.card.name} •••• ${s.card.last4}`} />
                )}
                {s.lastUsedDaysAgo !== null && <KV label="Last opened" value={s.lastUsedDaysAgo === 0 ? 'Today' : s.lastUsedDaysAgo === 1 ? 'Yesterday' : `${s.lastUsedDaysAgo} days ago`} />}
              </Card>
            </>
          }
        />
      </div>
      <PauseSheet s={s} open={sheet === 'pause'} onClose={() => setSheet(null)} onDone={refresh} switchTo={() => setSheet('cancel')} />
      <CancelSheet s={s} open={sheet === 'cancel'} onClose={() => setSheet(null)} onDone={refresh} switchTo={() => setSheet('pause')} />
    </>
  );
}

function PlanCard({ s, onResume, resuming }: { s: Detail; onResume: () => void; resuming: boolean }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-4 px-5 py-5 lg:px-6 lg:py-6">
        <BrandLogo src={s.logo} name={s.name} size={56} className={cn(s.status !== 'active' && 'opacity-60 grayscale-[40%]')} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5 leading-none">
            <span className="t-num t-h1 font-bold text-ink">{fmtINR(s.plan.priceInr)}</span>
            <span className="t-body font-semibold text-ink-3">{CYCLE[s.plan.cycle]}</span>
          </p>
          {s.status === 'active' && s.renewsOn && (
            <p className="mt-1.5 t-body-s text-ink-2">
              Renews{' '}
              <b className="text-ink">
                <span className="sm:hidden">{(s.renewsInDays ?? 0) > 300 ? fmtDate(s.renewsOn) : fmtDayMonth(s.renewsOn)}</span>
                <span className="max-sm:hidden">{(s.renewsInDays ?? 0) > 300 ? fmtDate(s.renewsOn) : fmtDay(s.renewsOn)}</span>
              </b>
              {s.renewsInDays !== null && s.renewsInDays <= 30 ? ` · in ${s.renewsInDays} ${s.renewsInDays === 1 ? 'day' : 'days'}` : ''}
              <span className="max-sm:hidden">{s.payWithPoints ? ' · with points' : ` · on ${s.card.name.replace(' Credit Card', '')} •••• ${s.card.last4}`}</span>
            </p>
          )}
        </div>
        <div className="shrink-0 self-start">{s.status === 'active' ? <Badge tone="success">Active</Badge> : s.status === 'paused' ? <Badge tone="neutral">Paused</Badge> : <Badge tone="danger">Cancelled</Badge>}</div>
      </div>
      {s.status === 'paused' && s.pause && (
        <div className="mx-5 mb-5 flex flex-wrap items-center gap-3 rounded-md bg-lavender px-4 py-3 lg:mx-6">
          <CirclePause className="size-5 shrink-0 text-burgundy" />
          <p className="min-w-0 flex-1 t-body-s text-ink">
            Paused from {fmtDayMonth(s.pause.from)} till {fmtDayMonth(s.pause.until)}. No charges in between.
          </p>
          <Button size="sm" onClick={onResume} loading={resuming} className="lg:hidden">
            Resume now
          </Button>
        </div>
      )}
      {s.status === 'cancelled' && s.cancel && (
        <div className="mx-5 mb-5 flex flex-wrap items-center gap-3 rounded-md bg-danger-soft px-4 py-3 lg:mx-6">
          <XCircle className="size-5 shrink-0 text-danger" />
          <p className="min-w-0 flex-1 t-body-s text-ink">Cancelled. You keep access till {fmtDay(s.cancel.effectiveOn)}. No more charges.</p>
          <Button size="sm" variant="secondary" onClick={onResume} loading={resuming} className="lg:hidden">
            Undo
          </Button>
        </div>
      )}
      <ul className={cn('grid gap-2 border-t border-line px-5 py-4 lg:px-6', s.plan.features.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {s.plan.features.map((f) => (
          <li key={f} className="flex items-center gap-2 t-body-s text-ink-2">
            <Check className="size-4 shrink-0 text-burgundy" strokeWidth={2.5} /> {f}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Manage({ s, onPause, onCancel, onResume, resuming }: { s: Detail; onPause: () => void; onCancel: () => void; onResume: () => void; resuming: boolean }) {
  return (
    <Card className="p-5">
      <p className="t-h4 text-ink">Manage</p>
      {s.status === 'active' && (
        <>
          <p className="mt-1 t-body-s text-ink-2">{(s.lastUsedDaysAgo ?? 0) >= 30 ? 'Not using it much? Pause for up to 3 months and pay nothing.' : 'Pause for up to 3 months and pay nothing.'}</p>
          <div className="mt-4 grid gap-2.5">
            <Button variant="secondary" full leading={<CirclePause className="size-4" />} onClick={onPause}>
              Pause subscription
            </Button>
            <Button variant="ghost" full className="text-danger hover:bg-danger-soft" onClick={onCancel}>
              Cancel subscription
            </Button>
          </div>
        </>
      )}
      {s.status === 'paused' && (
        <div className="mt-4 grid gap-2.5">
          <Button full leading={<CirclePlay className="size-4" />} onClick={onResume} loading={resuming}>
            Resume
          </Button>
          <Button variant="ghost" full className="text-danger hover:bg-danger-soft" onClick={onCancel}>
            Cancel subscription
          </Button>
        </div>
      )}
      {s.status === 'cancelled' && (
        <>
          <p className="mt-1 t-body-s text-ink-2">Changed your mind? Undo before {s.cancel ? fmtDayMonth(s.cancel.effectiveOn) : 'it ends'}, or buy it again with points.</p>
          <div className="mt-4 grid gap-2.5">
            <Button full onClick={onResume} loading={resuming}>
              Undo cancellation
            </Button>
            <Button href={`/subscriptions/buy/${s.id}`} variant="secondary" full>
              Buy with points
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

const REASONS = ['Not using it', 'Too expensive', 'Taking a break', 'Travelling', 'Switching to another service', 'Other'];

function PauseSheet({ s, open, onClose, onDone, switchTo }: { s: Detail; open: boolean; onClose: () => void; onDone: () => Promise<unknown>; switchTo: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [from, setFrom] = useState<'next_renewal' | 'today'>('next_renewal');
  const [months, setMonths] = useState<'1' | '2' | '3'>('1');
  const resume = useApiMutation(subscriptions.resume, { onSuccess: () => onDone() });
  const pause = useApiMutation(subscriptions.pause, {
    onSuccess: async (x) => {
      await onDone();
      onClose();
      toast.success(`${x.name} paused`, {
        description: x.pause ? `Back on ${fmtDayMonth(x.pause.until)}. You save ${fmtINR(Math.round(s.monthlyInr * Number(months)))}.` : undefined,
        action: { label: 'Undo', onClick: () => resume.mutate({ params: { id: x.id } }) },
      });
    },
    onError: (e) => toast.error(e.message),
  });
  const start = from === 'today' ? 'today' : s.renewsOn ? fmtDayMonth(s.renewsOn) : 'today';
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={`Pause ${s.name}`}
      description="No charges while it’s paused. Resume any time."
      footer={
        <Button full size="lg" disabled={!reason} loading={pause.isPending} onClick={() => pause.mutate({ params: { id: s.id }, body: { reason: reason!, from, months: Number(months) } })}>
          Pause for {months} {months === '1' ? 'month' : 'months'}
        </Button>
      }
    >
      <p className="mb-2.5 t-body-s font-semibold text-ink-2">Why are you pausing?</p>
      <ChipRow className="lg:flex-wrap">
        {REASONS.filter((r) => r !== 'Switching to another service').map((r) => (
          <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>
            {r}
          </Chip>
        ))}
      </ChipRow>
      <p className="mb-2.5 mt-6 t-body-s font-semibold text-ink-2">Starting</p>
      <RadioCards
        value={from}
        onChange={setFrom}
        cols={2}
        options={[
          { value: 'next_renewal', label: `On ${start}`, sub: 'Keep access till then' },
          { value: 'today', label: 'Today', sub: 'Stop access now' },
        ]}
      />
      <p className="mb-2.5 mt-6 t-body-s font-semibold text-ink-2">For how long</p>
      <Segmented
        value={months}
        onChange={setMonths}
        options={[
          { value: '1', label: '1 month' },
          { value: '2', label: '2 months' },
          { value: '3', label: '3 months' },
        ]}
        className="w-full"
      />
      <p className="mt-5 text-balance rounded-md bg-lavender px-4 py-3 t-body-s text-ink">
        You save <b className="t-num text-burgundy">{fmtINR(Math.round(s.monthlyInr * Number(months)))}</b>. We’ll remind you before it resumes.
      </p>
      <Button variant="link" onClick={switchTo} className="mt-4 t-body-s">
        Cancel instead
      </Button>
    </Sheet>
  );
}

function CancelSheet({ s, open, onClose, onDone, switchTo }: { s: Detail; open: boolean; onClose: () => void; onDone: () => Promise<unknown>; switchTo: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [effective, setEffective] = useState<'end_of_cycle' | 'today'>('end_of_cycle');
  const resume = useApiMutation(subscriptions.resume, { onSuccess: () => onDone() });
  const cancel = useApiMutation(subscriptions.cancel, {
    onSuccess: async (x) => {
      await onDone();
      onClose();
      toast.success(`${x.name} cancelled`, {
        description: x.cancel ? `Access till ${fmtDayMonth(x.cancel.effectiveOn)}. No more charges.` : undefined,
        action: { label: 'Undo', onClick: () => resume.mutate({ params: { id: x.id } }) },
      });
    },
    onError: (e) => toast.error(e.message),
  });
  const end = s.renewsOn ?? s.pause?.from;
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={`Cancel ${s.name}?`}
      description="You can subscribe again any time, with points or card."
      footer={
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Button variant="secondary" size="lg" onClick={onClose}>
            Keep {s.name}
          </Button>
          <Button variant="destructive" size="lg" disabled={!reason} loading={cancel.isPending} onClick={() => cancel.mutate({ params: { id: s.id }, body: { reason: reason!, effective } })}>
            Cancel subscription
          </Button>
        </div>
      }
    >
      <p className="mb-2.5 t-body-s font-semibold text-ink-2">Why are you cancelling?</p>
      <ChipRow className="lg:flex-wrap">
        {REASONS.map((r) => (
          <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>
            {r}
          </Chip>
        ))}
      </ChipRow>
      <p className="mb-2.5 mt-6 t-body-s font-semibold text-ink-2">When</p>
      <RadioCards
        value={effective}
        onChange={setEffective}
        options={[
          { value: 'end_of_cycle', label: end ? `At the end of this period, ${fmtDayMonth(end)}` : 'At the end of this period', sub: 'Keep using it till then. Recommended.' },
          { value: 'today', label: 'Today', sub: 'Access stops now. No refund for the days left.' },
        ]}
      />
      {s.status === 'active' && (
        <p className="mt-5 rounded-md bg-lavender px-4 py-3 t-body-s text-ink">
          Only need a break?{' '}
          <button type="button" onClick={switchTo} className="tap-target font-bold text-burgundy underline-offset-4 hover:underline">
            Pause instead
          </button>{' '}
          and keep your profile and history.
        </p>
      )}
    </Sheet>
  );
}

export function SubDetailSkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="mt-3 h-10 w-72" />
      <div className="mt-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 rounded-[12px]" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="mt-6 h-9 w-36" />
          <Skeleton className="mt-6 h-16 w-full" />
        </Card>
        <Card className="mt-6 h-40 p-5 lg:mt-0">
          <Skeleton className="h-4 w-24" />
        </Card>
      </div>
    </div>
  );
}

