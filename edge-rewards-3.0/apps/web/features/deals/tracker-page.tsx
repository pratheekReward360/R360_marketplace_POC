'use client';

import { useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { Check, CheckCheck, Clock, Eye, ReceiptIndianRupee as Receipt } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deals } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Card, Chip, ChipRow, Coin, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { DealLogo, NumberedSteps } from './kit';

type Filter = 'all' | 'open' | 'done';

export function TrackerPage() {
  const { data, isPending, error, refetch } = useApi(deals.tracker);
  const fresh = useSearchParams().get('new');
  const [filter, setFilter] = useState<Filter>('all');
  const items = (data?.items ?? []).filter((i) => (filter === 'all' ? true : filter === 'done' ? i.stage === 'credited' : i.stage !== 'credited'));
  const open = data?.items.filter((i) => i.stage !== 'credited').length ?? 0;
  const done = (data?.items.length ?? 0) - open;

  useEffect(() => {
    if (!fresh || !data) return;
    const t = setTimeout(() => document.getElementById(`trk-${fresh}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
    return () => clearTimeout(t);
  }, [fresh, data]);

  return (
    <>
      <PageHeader back={{ href: '/deals', label: 'Grab Deals' }} eyebrow="Grab Deals" lead="Deal " accent="tracker" phoneTitle="Deal tracker" sub="Every purchase you make through Grab Deals, from tracked to credited." />
      <div className="container-edge pb-12 lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
            <div className="min-w-0">
              <div className="lg:hidden">
                <Summary data={data} />
              </div>
              <ChipRow className="mt-5 lg:mt-0">
                <Chip selected={filter === 'all'} onClick={() => setFilter('all')} count={data?.items.length}>
                  All
                </Chip>
                <Chip selected={filter === 'open'} onClick={() => setFilter('open')} count={data ? open : undefined}>
                  In progress
                </Chip>
                <Chip selected={filter === 'done'} onClick={() => setFilter('done')} count={data ? done : undefined}>
                  Credited
                </Chip>
              </ChipRow>
              <div className="mt-4 space-y-3 lg:mt-5 lg:space-y-4">
                {isPending ? (
                  Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[196px] rounded-lg" />)
                ) : items.length ? (
                  items.map((t, i) => (
                    <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 6) * 0.04 }}>
                      <Purchase t={t} highlight={t.id === fresh} />
                    </motion.div>
                  ))
                ) : (
                  <Card>
                    <EmptyState
                      icon={<Receipt />}
                      title={filter === 'all' ? 'No tracked purchases yet' : filter === 'open' ? 'Nothing on the way' : 'Nothing credited yet'}
                      body={filter === 'all' ? 'Activate a deal, shop with your Axis Bank card and your order shows up here within 72 hours.' : 'Switch to All to see every purchase.'}
                      action={filter === 'all' ? <Button href="/deals">Find a deal</Button> : <Button variant="secondary" onClick={() => setFilter('all')}>Show all</Button>}
                    />
                  </Card>
                )}
              </div>
            </div>
            <aside className="hidden space-y-4 lg:sticky lg:top-[136px] lg:block">
              <Summary data={data} />
              <Card className="p-6">
                <h2 className="mb-5 t-h4 text-ink">How tracking works</h2>
                <NumberedSteps
                  current={-1}
                  vertical
                  className="gap-4"
                  steps={[
                    { title: 'Tracked', body: 'We see your order within 72 hours.' },
                    { title: 'Pending', body: 'We wait for the return window to close.' },
                    { title: 'Confirmed', body: 'The partner confirms the order.' },
                    { title: 'Credited', body: 'Points or cashback reach you.' },
                  ]}
                />
              </Card>
              <AhaTip action={{ label: 'Get help', href: '/help/contact' }}>Missing a purchase? Raise a request 72 hours after you shop.</AhaTip>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

function Summary({ data }: { data?: { summary: { pending: { inr: number; points: number }; credited: { inr: number; points: number }; inProgress: number } } }) {
  const s = data?.summary;
  return (
    <Card className="grid grid-cols-2 divide-x divide-line">
      <Stat label="On the way" inr={s?.pending.inr} points={s?.pending.points} />
      <Stat label="Credited" inr={s?.credited.inr} points={s?.credited.points} />
    </Card>
  );
}

function Stat({ label, inr, points }: { label: string; inr?: number; points?: number }) {
  return (
    <div className="p-4 lg:p-5">
      <p className="t-eyebrow text-ink-3">{label}</p>
      {inr === undefined ? (
        <>
          <Skeleton className="mt-2 h-6 w-20" />
          <Skeleton className="mt-2 h-4 w-16" />
        </>
      ) : (
        <>
          <p className="mt-1.5 t-stat text-ink">{fmtINR(inr)}</p>
          <p className="mt-1 flex items-center gap-1 t-body-s text-ink-2">
            <span>plus</span> <Coin size={14} /> <span className="t-num font-semibold text-ink">{fmtNum(points ?? 0)}</span> <span>pts</span>
          </p>
        </>
      )}
    </div>
  );
}

/** Each stage has its own mark, so Confirmed (one tick) and Credited (double tick) differ by more than colour. */
function StageIcon({ stage }: { stage: deals.TrackStage }) {
  const I = { tracked: Eye, pending: Clock, confirmed: Check, credited: CheckCheck }[stage];
  return <I className="size-3.5" strokeWidth={2.5} aria-hidden />;
}

function Purchase({ t, highlight }: { t: deals.TrackedPurchase; highlight?: boolean }) {
  const reached = t.steps.filter((s) => s.at).length;
  const current = t.steps.find((s) => s.stage === t.stage)!;
  return (
    <Card id={`trk-${t.id}`} className={cn('scroll-mt-40 overflow-hidden transition-shadow', highlight && 'ring-2 ring-burgundy')}>
      <div className="flex items-start gap-3.5 p-4 lg:p-5">
        <DealLogo src={t.brand.logo} name={t.brand.name} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="min-w-0 truncate t-body font-bold text-ink">{t.brand.name}</p>
            {highlight && (
              <Badge tone="brand" className="max-sm:hidden">
                New
              </Badge>
            )}
          </div>
          <p className="mt-0.5 truncate t-body-s text-ink-2">
            {fmtINR(t.amountInr)} · {fmtDayMonth(t.purchasedAt)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right">
          <p className={cn('flex items-baseline justify-end gap-1 t-h4 t-num [&>img]:self-center', t.stage === 'credited' ? 'text-success' : 'text-burgundy')}>
            {t.reward === 'points' ? (
              <>
                <Coin size={16} className="self-center" />{fmtNum(t.earn.points)}
              </>
            ) : (
              fmtINR(t.earn.inr)
            )}
            <span className="t-micro font-semibold text-ink-3">{t.reward === 'points' ? 'pts' : 'cashback'}</span>
          </p>
          <Badge tone={t.status.tone} icon={<StageIcon stage={t.stage} />}>
            {t.status.label}
          </Badge>
        </div>
      </div>

      <ol className="grid grid-cols-4 px-2 pb-4 lg:px-4" aria-label={`Status: ${t.status.label}`}>
        {t.steps.map((s, i) => {
          const isDone = !!s.at;
          const isNext = !isDone && i === reached;
          return (
            <li key={s.stage} className="relative flex flex-col items-center text-center">
              {i < t.steps.length - 1 && <span aria-hidden className={cn('absolute left-1/2 top-[11px] h-0.5 w-full', t.steps[i + 1]!.at ? 'bg-burgundy' : 'bg-line')} />}
              <span
                className={cn(
                  'relative z-10 grid size-6 place-items-center rounded-full',
                  isDone && 'bg-burgundy text-white',
                  isNext && 'bg-white ring-2 ring-inset ring-burgundy',
                  !isDone && !isNext && 'bg-white ring-1 ring-inset ring-line-strong',
                )}
              >
                {isDone ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : isNext ? <span className="size-2 animate-pulse rounded-full bg-burgundy" /> : null}
              </span>
              <span className={cn('mt-1.5 t-micro font-bold', isDone || isNext ? 'text-ink' : 'text-ink-3')}>{s.label}</span>
              {/* Done: the date. Next: "Next". Credited (future): the expected date. Other future steps: nothing. */}
              <span className="min-h-4 t-micro text-ink-3">{s.at ? fmtDayMonth(s.at) : isNext ? 'Next' : s.stage === 'credited' && t.expectedBy ? `By ${fmtDayMonth(t.expectedBy)}` : ''}</span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col gap-0.5 border-t border-line px-4 py-3 t-caption text-ink-2 sm:flex-row sm:items-center sm:justify-between lg:px-5">
        <span className="truncate">{current.note}</span>
        {!t.expectedBy && t.stage === 'credited' && <span className="shrink-0 t-num text-ink-3">Tracking ID {t.trackingId}</span>}
      </div>
    </Card>
  );
}
