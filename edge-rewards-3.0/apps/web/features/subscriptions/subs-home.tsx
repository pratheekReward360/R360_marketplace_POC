'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight, Compass, Plus, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { subscriptions } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, BrandLogo, Button, Card, Coin, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { CardHead, MoreLink, SubCard, SubCardSkeleton, SubsTwoCol } from './shared';

type Overview = subscriptions.SubsOverview;

export function SubsHome() {
  const { data, error, refetch } = useApi(subscriptions.overview);
  return (
    <>
      <PageHeader
        back={{ href: '/', label: 'Home' }}
        eyebrow="EDGE REWARDS"
        lead="Your "
        accent="subscriptions"
        phoneTitle="Subscriptions"
        sub={
          <>
            <span className="lg:hidden">All your renewals in one place.</span>
            <span className="max-lg:hidden">Every renewal in one place. Renew with points, pause what you don’t use.</span>
          </>
        }
        phoneActions={[{ icon: <Compass />, label: 'Discover plans', href: '/subscriptions/discover' }]}
        actions={
          <>
            <Button href="/subscriptions/add" variant="secondary" leading={<Plus className="size-4" />}>
              Add from card spends
            </Button>
            <Button href="/subscriptions/discover" leading={<Compass className="size-4" />}>
              Discover plans
            </Button>
          </>
        }
      />
      <div className="container-edge pb-tabbar lg:pb-16">
        {error ? <ErrorState error={error} onRetry={refetch} /> : !data ? <HubSkeleton /> : data.items.length === 0 ? <Empty /> : <Hub d={data} />}
      </div>
    </>
  );
}

function Hub({ d }: { d: Overview }) {
  const active = d.items.filter((s) => s.status === 'active');
  const inactive = d.items.filter((s) => s.status !== 'active');
  const oddGrid = active.length % 2 === 1;
  return (
    <SubsTwoCol
      main={
        <div className="flex flex-col gap-6 lg:gap-8">
          {d.insight && <Insight i={d.insight} />}
          {/* phone: a compact strip first, the chart after the list (critique: list before charts) */}
          <SummaryStrip d={d} className="lg:hidden" />
          <SpendChart d={d} className="max-lg:order-3" />
          <section aria-labelledby="active-title" className="max-lg:order-2">
            <div className="mb-3 flex items-end justify-between gap-4">
              <h2 id="active-title" className="t-h3 text-ink">
                Active{' '}
                <Badge tone="brand" className="ml-1 align-middle">
                  {active.length}
                </Badge>
              </h2>
              {d.pausedSavingInr > 0 && <span className="t-caption font-semibold text-success">Saving {fmtINR(d.pausedSavingInr)} a month on paused plans</span>}
            </div>
            {active.length ? (
              <>
              {/* Phone: one card with divided rows, the same list language as "Next 30 days". */}
              <Card className="divide-y divide-line overflow-hidden sm:hidden">
                {active.map((s) => (
                  <SubCard key={s.id} s={s} variant="row" />
                ))}
              </Card>
              <div className="grid gap-3 max-sm:hidden sm:grid-cols-2 lg:gap-4">
                {active.map((s, i) => (
                  <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035 }}>
                    <SubCard s={s} className="h-full" />
                  </motion.div>
                ))}
                {/* An odd count closes the 2-column grid with the "found on your card" card (instead of a stretched row). */}
                {oddGrid && <FoundOnCard n={d.detectedCount} className="h-full max-sm:hidden" />}
              </div>
              </>
            ) : (
              <Card className="p-6 t-body-s text-ink-2">Nothing active right now. Resume a paused plan or discover a new one.</Card>
            )}
            {inactive.length > 0 && (
              <>
                <h3 className="mb-3 mt-7 t-h4 text-ink-2">Paused and cancelled</h3>
                <Card className="divide-y divide-line overflow-hidden">
                  {inactive.map((s) => (
                    <SubCard key={s.id} s={s} variant="row" />
                  ))}
                </Card>
              </>
            )}
          </section>
          <div className="space-y-5 max-lg:order-4 lg:hidden">
            <Next30 d={d} />
            <FoundOnCard n={d.detectedCount} className={cn(oddGrid && 'sm:hidden')} />
            <DiscoverTeaser />
          </div>
        </div>
      }
      rail={
        <div className="max-lg:hidden space-y-5">
          <Next30 d={d} />
          {!oddGrid && <FoundOnCard n={d.detectedCount} />}
          <DiscoverTeaser />
        </div>
      }
    />
  );
}

/* ---------------- AHA! insight: the saving in bold ---------------- */
function Insight({ i }: { i: NonNullable<Overview['insight']> }) {
  const save = i.saveInr ? `₹${i.saveInr.toLocaleString('en-IN')} a month` : null;
  const parts = save && i.text.includes(save) ? i.text.split(save) : null;
  return (
    <AhaTip action={{ label: i.actionLabel, href: i.href }}>
      {parts ? (
        <>
          {parts[0]}
          <b className="font-bold text-burgundy">{save}</b>
          {parts[1]}
        </>
      ) : (
        i.text
      )}
    </AhaTip>
  );
}

function SummaryStrip({ d, className }: { d: Overview; className?: string }) {
  const next = d.next30.items[0];
  return (
    // Two halves, same shape: label · number · what it is.
    <Card className={cn('grid grid-cols-2 divide-x divide-line', className)}>
      <div className="px-4 py-3.5">
        <p className="t-caption text-ink-3">Every month</p>
        <p className="t-num t-h3 text-ink">{fmtINR(d.monthlyInr)}</p>
        <p className="t-caption text-ink-2">{fmtINR(d.yearlyInr)} a year</p>
      </div>
      <div className="min-w-0 px-4 py-3.5">
        <p className="t-caption text-ink-3">Next renewal</p>
        <p className="t-num t-h3 text-ink">{next ? fmtDayMonth(next.on) : '—'}</p>
        <p className="truncate t-caption text-ink-2">{next ? `${next.name} · ${fmtINR(next.amountInr)}` : 'Nothing in 30 days'}</p>
      </div>
    </Card>
  );
}

/* ---------------- spend by service: sorted bars, real logos, tap to read ---------------- */
function SpendChart({ d, className }: { d: Overview; className?: string }) {
  const [sel, setSel] = useState<string | null>(null);
  const items = d.items.filter((s) => s.status === 'active').sort((a, b) => b.monthlyInr - a.monthlyInr);
  const max = Math.max(1, ...items.map((s) => s.monthlyInr));
  const picked = items.find((s) => s.id === sel);
  if (!items.length) return null;
  return (
    <Card className={cn('p-5 lg:p-6', className)}>
      <p className="t-eyebrow text-ink-3 max-lg:hidden">Monthly total</p>
      <p className="t-eyebrow text-ink-3 lg:hidden">Spend by service</p>
      <p className="mt-1.5 flex items-baseline gap-1.5 leading-none max-lg:hidden">
        <span className="t-num t-h1 font-bold text-ink">{fmtINR(d.monthlyInr)}</span>
        <span className="t-body font-semibold text-ink-3">/ month</span>
      </p>
      <p className="mt-2 min-h-5 t-body-s text-ink-2" aria-live="polite">
        {picked ? (
          <>
            <b className="font-bold text-ink">{picked.name}</b> · {fmtINR(picked.monthlyInr)} a month · {Math.round((picked.monthlyInr / Math.max(1, d.monthlyInr)) * 100)}% of your spend
          </>
        ) : (
          <>
            {fmtINR(d.yearlyInr)} a year across {d.activeCount} {d.activeCount === 1 ? 'subscription' : 'subscriptions'}
          </>
        )}
      </p>
      <div className="mt-5 flex h-[164px] items-end gap-2 border-b border-line sm:gap-4" onMouseLeave={() => setSel(null)} role="list" aria-label="Spend by service">
        {items.map((s, i) => {
          const on = sel === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="listitem"
              aria-label={`${s.name}, ${fmtINR(s.monthlyInr)} a month`}
              aria-pressed={on}
              onMouseEnter={() => setSel(s.id)}
              onFocus={() => setSel(s.id)}
              onClick={() => setSel(on ? null : s.id)}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end outline-none"
            >
              <span className={cn('mb-1.5 t-num t-micro font-bold transition-colors', on ? 'text-burgundy' : 'text-ink-2')}>{fmtINR(s.monthlyInr)}</span>
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: Math.max(8, (s.monthlyInr / max) * 140) }}
                transition={{ type: 'spring', stiffness: 200, damping: 24, delay: i * 0.05 }}
                className={cn('w-full max-w-14 rounded-t-md transition-colors', sel && !on ? 'bg-blush-strong' : 'bg-burgundy')}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex gap-2 sm:gap-4" aria-hidden>
        {items.map((s) => (
          <span key={s.id} className="flex min-w-0 flex-1 justify-center">
            <BrandLogo src={s.logo} name={s.name} size={32} />
          </span>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- next 30 days ---------------- */
function Next30({ d }: { d: Overview }) {
  const n = d.next30;
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-4 pt-5">
        <p className="t-eyebrow text-ink-3">Next 30 days</p>
        <p className="mt-1.5 t-num t-h2 font-bold !leading-none text-ink">{fmtINR(n.totalInr)}</p>
        <p className="mt-1.5 t-body-s text-ink-2">
          {n.items.length} {n.items.length === 1 ? 'renewal' : 'renewals'}
          {n.pointsInr > 0 && (
            <>
              {' · '}
              <b className="t-num font-bold text-burgundy">{fmtINR(n.pointsInr)}</b> with points
            </>
          )}
        </p>
      </div>
      {n.items.length > 0 && (
        <div className="divide-y divide-line border-t border-line">
          {n.items.map((x) => (
            <Link key={x.id} href={x.href} className="flex items-center gap-3 px-5 py-3 hover:bg-canvas/60">
              <BrandLogo src={x.logo} name={x.name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate t-body-s font-bold text-ink">{x.name}</span>
                <span className="block t-caption text-ink-3">
                  {fmtDayMonth(x.on)} · {x.inDays === 0 ? 'today' : x.inDays === 1 ? 'tomorrow' : `in ${x.inDays} days`}
                </span>
              </span>
              <span className="text-right">
                <span className="block t-num t-body-s font-bold text-ink">{fmtINR(x.amountInr)}</span>
                <span className={cn('flex items-center justify-end gap-1 t-micro', x.payWithPoints ? 'font-bold text-burgundy' : 'text-ink-3')}>
                  {x.payWithPoints ? (
                    <>
                      <Coin size={11} /> Points
                    </>
                  ) : (
                    'Card'
                  )}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

function FoundOnCard({ n, className }: { n: number; className?: string }) {
  return (
    <Link href="/subscriptions/add" className={cn('flex items-center gap-3.5 rounded-lg border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised', className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender text-burgundy">
        <Sparkles className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block t-body-s font-bold text-ink">{n > 0 ? `${n} more found on your card` : 'Find subscriptions on your card'}</span>
        <span className="block t-caption text-ink-2">{n > 0 ? 'Recurring charges we spotted.' : 'We look for recurring charges on your Axis cards.'}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" />
    </Link>
  );
}

function DiscoverTeaser() {
  const { data } = useApi(subscriptions.plans);
  const picks = (data?.items ?? []).filter((p) => !p.ownedId).slice(0, 3);
  return (
    <Card className="overflow-hidden">
      <CardHead action={<MoreLink href="/subscriptions/discover">All plans</MoreLink>}>Subscribe with points</CardHead>
      <div className="divide-y divide-line border-t border-line">
        {data
          ? picks.map((p) => (
              <Link key={p.id} href={p.href} className="flex items-center gap-3 px-5 py-3 hover:bg-canvas/60">
                <BrandLogo src={p.logo} name={p.name} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate t-body-s font-bold text-ink">{p.name}</span>
                  <span className="block truncate t-caption text-ink-3">{p.tagline}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 t-caption font-bold text-ink">
                  <Coin size={13} /> {fmtNum(p.from.points)}
                </span>
              </Link>
            ))
          : [0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-5 py-3">
                <Skeleton className="size-9 rounded-[8px]" />
                <Skeleton className="h-3.5 flex-1" />
              </div>
            ))}
      </div>
    </Card>
  );
}

function Empty() {
  return (
    <Card>
      <EmptyState
        icon={<Sparkles />}
        title="No subscriptions yet"
        body="Track the ones you pay by card, or buy a new plan with points."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button href="/subscriptions/add" variant="secondary">
              Find on my card
            </Button>
            <Button href="/subscriptions/discover">Discover plans</Button>
          </div>
        }
      />
    </Card>
  );
}

function HubSkeleton() {
  return (
    <SubsTwoCol
      main={
        <>
          <Skeleton className="h-14 w-full rounded-lg" />
          <Card className="p-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-10 w-40" />
            <Skeleton className="mt-6 h-36 w-full" />
          </Card>
          <div className="grid gap-3 lg:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <SubCardSkeleton key={i} />
            ))}
          </div>
        </>
      }
      rail={
        <Card className="max-lg:hidden p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-8 w-32" />
          <Skeleton className="mt-6 h-40 w-full" />
        </Card>
      }
    />
  );
}
