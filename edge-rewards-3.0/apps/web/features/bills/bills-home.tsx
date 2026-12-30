'use client';

import Link from 'next/link';
import { ChevronRight, History, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { bills } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Coin, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { DueRail, DueTimeline } from './due-timeline';
import { BbpsNote, BillerMark, BillIcon, billerSub, billerSubParts, CardTitle, MoreLink, PaidWith, rowAmount, RowsSkeleton, StatusText, TwoCol } from './shared';

export function BillsHome() {
  const { data, error, refetch } = useApi(bills.overview);
  const { data: cats } = useApi(bills.categories, undefined, { staleTime: 5 * 60_000 });

  return (
    <>
      <PageHeader
        back={{ href: '/', label: 'Home' }}
        eyebrow="EDGE REWARDS"
        lead="Bill "
        accent="Pay"
        sub={
          <>
            <span className="lg:hidden">Pay bills with points, card or both.</span>
            <span className="max-lg:hidden">Pay utilities on Bharat BillPay, and your Axis card bill with points.</span>
          </>
        }
        phoneActions={[{ icon: <History />, label: 'Payment history', href: '/bills/history' }]}
        actions={
          <>
            <Button href="/bills/history" variant="secondary" leading={<History className="size-4" />}>
              Payment history
            </Button>
            <Button href="#categories" variant="secondary" leading={<Plus className="size-4" />}>
              Add a biller
            </Button>
          </>
        }
      />
      <div className="container-edge pb-tabbar lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data ? (
          <HomeSkeleton />
        ) : (
          <TwoCol
            main={
              <>
                <DueCard data={data} />
                <PayByRewardsRow pbr={data.payByRewards} className="lg:hidden" />
                <Billers accounts={data.accounts} />
                <Categories cats={cats} />
                <div className="lg:hidden">
                  <Recent recent={data.recent} />
                </div>
                <BbpsNote className="lg:hidden" />
              </>
            }
            rail={
              <div className="max-lg:hidden space-y-5">
                <PayByRewardsCard pbr={data.payByRewards} />
                <AutopayCard accounts={data.accounts} />
                <Recent recent={data.recent} />
                <BbpsNote className="px-1" />
              </div>
            }
          />
        )}
      </div>
    </>
  );
}

/* ---------------- Due this month ---------------- */
function DueCard({ data }: { data: bills.BillsOverview }) {
  const n = data.due.next;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-5 pt-5 lg:px-6 lg:pt-6">
        <div className="min-w-0">
          <p className="t-eyebrow text-ink-3">Due this month</p>
          <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(data.due.totalInr)}</p>
          <p className="mt-2 t-body-s text-ink-2">
            {data.due.count === 0 ? (
              'Nothing due. You are all caught up.'
            ) : (
              <>
                {data.due.count} {data.due.count === 1 ? 'bill' : 'bills'}
                {n && (
                  <>
                    {' · Next: '}
                    <b className="font-bold text-ink">{n.name}</b> on {fmtDayMonth(n.on)}
                  </>
                )}
                {data.due.paidCount > 0 && (
                  <span className="max-sm:hidden">
                    {' · '}
                    <span className="t-num">{fmtINR(data.due.paidThisMonthInr)}</span> paid
                  </span>
                )}
              </>
            )}
          </p>
        </div>
        {n && (
          <Button href={n.href} size="lg" className="max-sm:w-full" transitionTypes={['nav-forward']}>
            Pay next · {fmtINR(n.amountInr)}
          </Button>
        )}
      </div>
      <div className="px-5 pb-4 pt-5 lg:px-6 lg:pb-5">
        <div className="max-lg:hidden">
          <DueTimeline items={data.timeline} />
        </div>
        <div className="lg:hidden">
          <DueRail items={data.timeline} />
        </div>
      </div>
    </Card>
  );
}

/* ---------------- Your billers: one 72px row each ---------------- */
function Billers({ accounts }: { accounts: bills.BillAccount[] }) {
  return (
    <section aria-labelledby="your-billers">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 id="your-billers" className="t-h3 text-ink">
          Your billers{' '}
          <Badge tone="brand" className="ml-1 align-middle">
            {accounts.length}
          </Badge>
        </h2>
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        {accounts.map((a, i) => (
          <motion.div key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035 }}>
            <BillerRow a={a} />
          </motion.div>
        ))}
      </Card>
    </section>
  );
}

function BillerRow({ a }: { a: bills.BillAccount }) {
  const action =
    a.status === 'due' || a.status === 'overdue'
      ? { label: 'Pay', href: a.category === 'credit-card' ? a.href : `/bills/${a.id}/pay` }
      : a.status === 'low'
        ? { label: 'Recharge', href: `/bills/${a.id}` }
        : null;
  const sub = billerSubParts(a);
  return (
    <div className="relative flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/60 lg:px-5">
      <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} />
      <Link href={a.href} transitionTypes={['nav-forward']} className="min-w-0 flex-1 after:absolute after:inset-0">
        <span className="line-clamp-2 t-body font-bold text-ink sm:line-clamp-1">{a.billerName}</span>
        <span className="block t-body-s text-ink-2">
          {/* Phone: the nickname truncates, the last digits never do. */}
          <span className="flex min-w-0 lg:hidden">
            <span className="truncate">
              {sub.lead}
              {sub.sep === ' · ' ? ' ·' : ''}
            </span>
            <span className="shrink-0 whitespace-nowrap">{`\u00a0${sub.tail}`}</span>
          </span>
          <span className="block truncate max-lg:hidden">{billerSub(a)}</span>
        </span>
      </Link>
      <div className="shrink-0 text-right">
        <p className={cn('t-num t-body font-bold', a.status === 'paid' || a.status === 'no_bill' ? 'text-ink-3' : 'text-ink')}>{fmtINR(rowAmount(a))}</p>
        <StatusText account={a} />
      </div>
      <div className="relative z-10 hidden w-[104px] shrink-0 justify-end lg:flex">
        {action ? (
          <Button href={action.href} size="md" variant="secondary" className="w-[104px] px-0" transitionTypes={['nav-forward']}>
            {action.label}
          </Button>
        ) : (
          <ChevronRight className="mr-2 size-5 text-ink-3" aria-hidden />
        )}
      </div>
    </div>
  );
}

/* ---------------- Categories ---------------- */
/** Short tile labels so every tile is one line and the icons sit on one row (4 across on phone). */
const GRID_LABEL: Partial<Record<bills.BillCategoryId, string>> = { mobile: 'Postpaid', 'credit-card': 'Card bill', education: 'Education', lpg: 'LPG', gas: 'Piped gas', municipal: 'Property tax' };
function Categories({ cats }: { cats?: bills.BillCategory[] }) {
  return (
    <section id="categories" className="scroll-mt-[150px]" aria-labelledby="cat-title">
      <div className="mb-3 flex items-end justify-between">
        <h2 id="cat-title" className="t-h3 text-ink">
          Add a biller
        </h2>
        <span className="t-caption text-ink-3">Bharat BillPay · 20,000+ billers</span>
      </div>
      <Card className="p-2 lg:p-3">
        <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-6">
          {(cats ?? Array.from({ length: 11 }, () => null)).map((c, i) =>
            c ? (
              <Link
                key={c.id}
                href={c.id === 'credit-card' ? '/bills/card' : `/bills/c/${c.id}`}
                transitionTypes={['nav-forward']}
                className="group flex flex-col items-center rounded-lg px-1 py-3 text-center transition hover:bg-blush/50 active:scale-[.97]"
              >
                <BillIcon name={c.icon} className="transition group-hover:-translate-y-0.5" />
                <span className="mt-2 line-clamp-2 t-caption font-semibold text-ink lg:t-body-s">{GRID_LABEL[c.id] ?? c.name}</span>
              </Link>
            ) : (
              <div key={i} className="flex flex-col items-center py-3">
                <Skeleton className="size-11 rounded-[14px]" />
                <Skeleton className="mt-2 h-3 w-14" />
              </div>
            ),
          )}
        </div>
      </Card>
    </section>
  );
}

/* ---------------- Pay by Rewards: quieter than the due number ---------------- */
function PayByRewardsCard({ pbr }: { pbr: bills.BillsOverview['payByRewards'] }) {
  const { data: w } = useWallet();
  if (!pbr) return null;
  return (
    <Card className="p-5">
      <p className="t-eyebrow text-burgundy">Pay by Rewards</p>
      <p className="mt-2 t-h4 text-ink">
        Pay your card bill <span className="font-black italic text-burgundy">with points</span>
      </p>
      <p className="mt-2 t-body-s text-ink-2">
        {pbr.coverInr > 0 ? (
          <>
            Your <Coin size={14} className="-mt-0.5 mx-0.5" />
            <b className="t-num text-ink">{w ? fmtNum(w.points) : '—'}</b> points can pay <b className="t-num text-ink">{fmtINR(pbr.coverInr)}</b> of the {fmtINR(pbr.dueInr)} due on {pbr.name} •••• {pbr.last4}.
          </>
        ) : (
          <>
            {fmtINR(pbr.dueInr)} is due on {pbr.name} •••• {pbr.last4}. Points you earn on card spends can pay it.
          </>
        )}
      </p>
      <Button href={`/bills/card?card=${pbr.cardId}`} variant="secondary" full className="mt-4" transitionTypes={['nav-forward']}>
        Pay card bill
      </Button>
    </Card>
  );
}

function PayByRewardsRow({ pbr, className }: { pbr: bills.BillsOverview['payByRewards']; className?: string }) {
  if (!pbr) return null;
  return (
    <Link href={`/bills/card?card=${pbr.cardId}`} className={cn('flex min-h-[72px] items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-card active:scale-[.99]', className)}>
      <Coin size={32} />
      <span className="min-w-0 flex-1">
        <span className="block t-body-s font-bold text-ink">
          Pay your card bill <span className="font-black italic text-burgundy">with points</span>
        </span>
        <span className="block truncate t-caption text-ink-2">{pbr.coverInr > 0 ? `Your points can pay ${fmtINR(pbr.coverInr)} of ${fmtINR(pbr.dueInr)}` : `${fmtINR(pbr.dueInr)} due · pay with points you earn`}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" />
    </Link>
  );
}

/* ---------------- Autopay summary ---------------- */
function AutopayCard({ accounts }: { accounts: bills.BillAccount[] }) {
  const on = accounts.filter((a) => a.autopay?.enabled);
  const candidates = accounts.filter((a) => !a.autopay?.enabled && a.mode === 'fetch' && a.category !== 'credit-card').slice(0, 2);
  return (
    <Card className="overflow-hidden">
      <CardTitle action={<Badge tone={on.length ? 'brand' : 'neutral'}>{on.length ? `${on.length} on` : 'Off'}</Badge>}>Autopay</CardTitle>
      <div className="divide-y divide-line border-t border-line">
        {on.map((a) => (
          <Link key={a.id} href={`/bills/${a.id}/autopay`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 lg:px-5">
            <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate t-body-s font-bold text-ink">{a.billerName}</span>
              <span className="block t-caption text-ink-2">
                Up to {fmtINR(a.autopay!.maxInr)} · {a.autopay!.nextRunOn ? `next ${fmtDayMonth(a.autopay!.nextRunOn)}` : 'waiting for bill'}
              </span>
            </span>
            <ChevronRight className="size-4 text-ink-3" />
          </Link>
        ))}
        {candidates.map((a) => (
          <Link key={a.id} href={`/bills/${a.id}/autopay`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 lg:px-5">
            <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate t-body-s font-semibold text-ink-2">{a.billerName}</span>
              <span className="block t-caption text-ink-3">Never miss a due date</span>
            </span>
            <span className="t-caption font-bold text-burgundy">Set up</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- Recent payments ---------------- */
function Recent({ recent }: { recent: bills.BillReceipt[] }) {
  if (!recent.length) return null;
  return (
    <Card className="overflow-hidden">
      <CardTitle action={<MoreLink href="/bills/history">All payments</MoreLink>}>Recent payments</CardTitle>
      <div className="divide-y divide-line border-t border-line">
        {recent.map((r) => (
          <Link key={r.id} href={`/bills/receipts/${r.id}`} transitionTypes={['nav-forward']} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 lg:px-5">
            <BillerMark logo={r.logo} icon={r.icon} name={r.billerName} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate t-body-s font-bold text-ink">{r.billerName}</span>
              <span className="flex items-center gap-1 truncate t-caption text-ink-2">
                {fmtDayMonth(r.paidAt)} · <PaidWith r={r} />
              </span>
            </span>
            <span className="t-num t-body-s font-bold text-ink">{fmtINR(r.amountInr)}</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

function HomeSkeleton() {
  return (
    <TwoCol
      main={
        <>
          <Card className="p-6">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-11 w-48" />
            <Skeleton className="mt-3 h-3.5 w-64" />
            <Skeleton className="mt-8 h-24 w-full" />
          </Card>
          <RowsSkeleton rows={6} />
        </>
      }
      rail={
        <div className="max-lg:hidden space-y-5">
          <Card className="p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-5 w-56" />
            <Skeleton className="mt-3 h-3.5 w-full" />
            <Skeleton className="mt-5 h-11 w-full" />
          </Card>
          <RowsSkeleton rows={3} />
        </div>
      }
    />
  );
}

