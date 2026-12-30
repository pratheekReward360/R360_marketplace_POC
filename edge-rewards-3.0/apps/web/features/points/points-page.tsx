'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, History, Hourglass } from 'lucide-react';
import { wallet } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtINRCompact, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { AhaOrb, AhaTip, Badge, Button, Card, EmptyState, ErrorState, IconTile, PageHeader, Rail, Skeleton } from '@/components/ui';
import { BurgundyCard } from '@/features/home/burgundy-card';
import { EarnChart } from './earn-chart';
import { useWaysToEarn } from './use-ways';
import { CardHead, TxnRow, WorldIcon, daysUntil, useHydrated } from './visuals';

const ACTIONS = [
  { href: '/store', label: 'Redeem', sub: '500+ items', icon: '/EdgeRewards3.0/assets/icons/edge_store.svg' },
  { href: '/miles', label: 'Transfer', sub: 'Airline miles', icon: '/EdgeRewards3.0/assets/icons/edge3_miles.svg' },
  { href: '/vouchers', label: 'Vouchers', sub: '200+ brands', icon: '/EdgeRewards3.0/assets/icons/edge_voucher.svg' },
  { href: `/aha?q=${encodeURIComponent('Best use of my points')}`, label: 'Ask AHA!', sub: 'Best uses', icon: null },
];

export function PointsPage() {
  return (
    <>
      <PageHeader
        eyebrow="EDGE REWARDS"
        lead="My "
        accent="Points"
        sub="Earn on every Axis relationship. Use points to fly, stay, shop and pay."
        actions={<Button variant="secondary" href="/points/history">Points history</Button>}
        phoneActions={[{ icon: <History />, label: 'Points history', href: '/points/history' }]}
      />
      <div className="container-edge pb-tabbar lg:pb-16">
        <Hero />
        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
            <EarnChart />
            <Recent />
            <div className="lg:hidden">
              <Milestone />
            </div>
            <div className="lg:hidden">
              <WaysRail />
            </div>
          </div>
          <aside className="hidden lg:block">
            <div className="sticky top-[136px] flex flex-col gap-6">
              <Milestone />
              <WaysList />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

/* ---------------- Hero: the card, three numbers, quick actions ---------------- */
function Hero() {
  const hydrated = useHydrated();
  const { data: wd } = useWallet();
  const w = hydrated ? wd : undefined;
  const now = useClientValue(() => new Date());
  const left = w?.expiring && now ? daysUntil(w.expiring.on, now) : null;
  // Every number on this page appears once: the card has the balance, worth and miles; the chart has this month;
  // so the column carries what nothing else shows — savings, expiry (the one place it appears) and the tier.
  // Two numbers, both with their unit: the tier already reads on the card ("BURGUNDY") and links from the milestone card.
  const stats: { label: string; value: string | null; unit?: string; note: string; warn?: boolean; href?: string }[] = [
    { label: 'Saved this year', value: w ? fmtINR(w.savedThisYear.totalInr) : null, note: 'Travel, deals, vouchers' },
    { label: 'Expiring soon', value: w ? (w.expiring ? fmtNum(w.expiring.points) : '0') : null, unit: 'pts', note: left !== null ? `In ${left} days` : 'Nothing soon', warn: left !== null && left <= 90, href: '/points/expiring' },
  ];
  return (
    <Card className="overflow-hidden">
      <div className="grid lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="relative grid min-h-[236px] place-items-center overflow-hidden bg-[radial-gradient(120%_120%_at_20%_0%,#F4EBF9_0%,#FCEFF4_55%,#ffffff_100%)] px-3 pb-6 pt-7 lg:min-h-[316px] lg:px-8 lg:py-10">
          {hydrated ? (
            <>
              <div className="max-lg:hidden [&_a]:pointer-events-none">
                <BurgundyCard tilt={-4} />
              </div>
              <div className="lg:hidden [&_a]:pointer-events-none max-xs:[zoom:.7] min-[360px]:max-[389px]:[zoom:.84] min-[390px]:max-[429px]:[zoom:.88] min-[430px]:max-[479px]:[zoom:.96]">
                <BurgundyCard tilt={-2} />
              </div>
            </>
          ) : (
            <Skeleton className="aspect-[1.586] w-[300px] rounded-[18px] lg:w-[372px]" />
          )}
        </div>

        <div className="grid grid-cols-2 divide-x divide-line border-b border-line lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:border-b-0 xl:border-r">
          {stats.map((s) => {
            const body = (
              <>
                <span className="t-caption text-ink-3 lg:t-body-s">{s.label}</span>
                <span className="mt-1 inline-flex items-baseline justify-center gap-1 lg:justify-start">
                  <span className="t-stat-s leading-tight text-ink lg:t-stat">{s.value ?? <Skeleton className="h-6 w-16" />}</span>
                  {s.unit && s.value && <span className="t-caption font-semibold text-ink-3">{s.unit}</span>}
                </span>
                <span className={cn('mt-0.5 t-caption', s.warn ? 'font-semibold text-warning' : 'text-ink-3')}>{s.note}</span>
              </>
            );
            const cls = 'flex min-h-[88px] flex-col justify-center px-3 py-4 text-center lg:px-7 lg:py-0 lg:text-left';
            return s.href ? (
              <Link key={s.label} href={s.href} transitionTypes={['nav-forward']} className={cn(cls, 'transition-colors hover:bg-canvas/70 active:bg-canvas')}>
                {body}
              </Link>
            ) : (
              <div key={s.label} className={cls}>
                {body}
              </div>
            );
          })}
        </div>

        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2 px-3 py-4 lg:col-span-2 lg:gap-3 lg:border-t lg:border-line lg:p-6 xl:col-span-1 xl:grid-cols-2 xl:border-t-0">
          {ACTIONS.map((a, i) => (
            <motion.div key={a.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.04 }}>
              <Link
                href={a.href}
                transitionTypes={a.icon ? ['nav-forward'] : ['nav-up']}
                className="group flex flex-col items-center gap-1.5 rounded-lg p-1 text-center active:scale-95 lg:h-full lg:flex-row lg:gap-3.5 lg:border lg:border-line lg:p-3.5 lg:text-left lg:transition lg:hover:border-line-strong lg:hover:bg-canvas/60"
              >
                <span className={cn('grid size-[64px] max-xs:size-[56px] shrink-0 place-items-center rounded-[18px] ring-1 ring-line lg:size-14 lg:rounded-[16px]', a.icon ? 'bg-white' : 'bg-lavender ring-lavender-strong')}>
                  {a.icon ? <WorldIcon src={a.icon} className="size-11 transition-transform duration-300 group-hover:-translate-y-0.5 lg:size-10" /> : <AhaOrb size={44} />}
                </span>
                <span className="min-w-0">
                  <span className="block whitespace-nowrap t-caption font-bold text-ink lg:t-body lg:font-bold">{a.label}</span>
                  <span className="hidden whitespace-nowrap t-caption text-ink-3 lg:block">{a.sub}</span>
                </span>
              </Link>
            </motion.div>
          ))}
        </nav>
      </div>
    </Card>
  );
}

/* ---------------- Milestone ---------------- */
function Milestone() {
  const hydrated = useHydrated();
  const { data: w, isPending } = useWallet();
  if (!hydrated || isPending) return <Skeleton className="h-[176px] w-full rounded-lg" />;
  const m = w?.milestone;
  if (!m) return null;
  const pct = Math.min(1, m.spentInr / m.spendTargetInr);
  return (
    <Card className="p-5 lg:p-6">
      <CardHead eyebrow="Milestone bonus" action={{ href: '/points/tier', label: 'Your tier' }}>
        <p className="mt-2 t-stat text-ink">{fmtINRCompact(m.spendTargetInr - m.spentInr)} to go</p>
      </CardHead>
      <div className="mt-4">
        <div className="relative h-2.5 rounded-full bg-blush">
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ type: 'spring', stiffness: 90, damping: 20, delay: 0.2 }} className="relative h-full rounded-full bg-gradient-to-r from-burgundy to-pink">
            <span className="absolute -right-1.5 top-1/2 size-[18px] -translate-y-1/2 rounded-full bg-pink ring-[3px] ring-white" />
          </motion.div>
        </div>
        <div className="mt-2 flex justify-between t-caption text-ink-3">
          <span>
            <b className="text-ink">{fmtINRCompact(m.spentInr)}</b> spent
          </span>
          <span>of {fmtINRCompact(m.spendTargetInr)}</span>
        </div>
      </div>
      <p className="mt-3 t-body-s text-ink-2">
        Spend by {fmtDayMonth(m.endsOn)} to unlock <b className="text-ink">{fmtNum(m.bonusPoints)} bonus points</b>.
      </p>
    </Card>
  );
}

/* ---------------- Recent activity ---------------- */
function Recent() {
  const { data, isPending, error, refetch } = useApi(wallet.history, { query: { limit: 5 } });
  return (
    <Card>
      <div className="px-5 pb-1 pt-5 lg:px-6 lg:pt-6">
        <CardHead eyebrow="Recent activity" action={{ href: '/points/history', label: 'See all' }} />
      </div>
      {error ? (
        <ErrorState error={error} onRetry={refetch} className="py-8" />
      ) : isPending ? (
        <div className="divide-y divide-line">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3.5 px-4 py-4 lg:px-5">
              <Skeleton className="size-11 rounded-[14px]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState icon={<Hourglass />} title="No points activity yet" body="Spend on your Axis card or book on Travel EDGE to start earning." className="py-10" />
      ) : (
        <div className="divide-y divide-line">
          {data.items.map((t) => (
            <TxnRow key={t.id} txn={t} />
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------- Ways to earn ---------------- */
function useWays() {
  return useWaysToEarn();
}

function WaysList() {
  const { data, isPending } = useWays();
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="px-5 pb-1 pt-5 lg:px-6 lg:pt-6">
          <CardHead eyebrow="Ways to earn" action={{ href: '/points/earn', label: 'See all' }} />
        </div>
        <div className="divide-y divide-line">
          {isPending
            ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="mx-5 my-4 h-11" />)
            : data?.slice(0, 3).map((x) => (
                <Link key={x.id} href={x.href} transitionTypes={['nav-forward']} className="flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-canvas/70">
                  <IconTile name={x.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate t-body-s font-bold text-ink">{x.title}</span>
                    <span className="block truncate t-caption text-ink-3">{x.rate}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-ink-3" />
                </Link>
              ))}
        </div>
      </Card>
      <AhaTip action={{ label: 'Ask', href: `/aha?q=${encodeURIComponent('Best use of my points')}` }}>Your points cover a Mumbai → Goa return for two.</AhaTip>
    </div>
  );
}

function WaysRail() {
  const { data } = useWays();
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="t-h3 text-ink">Ways to earn more</h2>
        <Link href="/points/earn" className="tap-target t-body-s font-bold text-burgundy">
          See all
        </Link>
      </div>
      <Rail itemClassName="basis-[70%] sm:basis-[42%]" arrows={false}>
        {(data ?? []).map((x) => (
          <Link key={x.id} href={x.href} className="flex h-full flex-col rounded-lg border border-line bg-white p-4 shadow-card active:scale-[.99]">
            <IconTile name={x.icon} />
            <span className="mt-3 t-body font-bold text-ink">{x.title}</span>
            <span className="mt-1 line-clamp-2 t-body-s text-ink-2">{x.body}</span>
            <Badge className="mt-3 self-start">{x.rate}</Badge>
          </Link>
        ))}
      </Rail>
      <AhaTip className="mt-5" action={{ label: 'Ask', href: `/aha?q=${encodeURIComponent('Best use of my points')}` }}>
        Your points cover a Mumbai → Goa return for two.
      </AhaTip>
    </section>
  );
}
