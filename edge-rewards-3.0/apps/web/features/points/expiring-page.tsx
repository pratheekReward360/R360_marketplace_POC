'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, CalendarClock, CreditCard, Plane, ShieldCheck } from 'lucide-react';
import { wallet } from '@edge/api';
import { fmtDate, fmtINR, fmtNum, pointsToInr } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, BrandLogo, Card, Coin, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { CardHead, Thumb, daysUntil, nbh } from './visuals';

export function ExpiringPage() {
  const { data, isPending, error, refetch } = useApi(wallet.expiring);
  const now = useClientValue(() => new Date());
  const first = data?.batches[0];
  const firstLeft = first && now ? daysUntil(first.on, now) : null;

  return (
    <>
      <PageHeader back={{ href: '/points', label: 'My Points' }} eyebrow="My Points" lead="Points " accent="expiring soon" sub="Use them on something you like before they lapse. Oldest points are always used first." phoneTitle="Expiring points" />
      <div className="container-edge pb-tabbar lg:pb-16">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : !isPending && data.total === 0 ? (
          <Card>
            <EmptyState icon={<ShieldCheck />} title="Nothing is expiring" body="All your points are safe for now. We will remind you 90 days before any expire." />
          </Card>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
              {/* Summary + batches */}
              <Card className="overflow-hidden">
                <div className="relative p-5 lg:p-7">
                  <CardHead eyebrow="Expiring in the next 4 months" />
                  {isPending ? (
                    <Skeleton className="mt-3 h-10 w-48" />
                  ) : (
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-ink">
                      <Coin size={32} className="self-center" />
                      <span className="t-stat-xl leading-none">{fmtNum(data.total)}</span>
                      <span className="t-body font-semibold text-ink-3">pts</span>
                      <span className="ml-2 t-body text-ink-2">
                        worth <b className="text-ink">{fmtINR(pointsToInr(data.total))}</b>
                      </span>
                    </p>
                  )}
                  {firstLeft !== null && first && (
                    <p className="mt-3 t-body-s text-ink-2">
                      The first {fmtNum(first.points)} expire in <b className="text-warning">{firstLeft} days</b>, on {fmtDate(first.on)}.
                    </p>
                  )}
                </div>
                <div className="divide-y divide-line border-t border-line">
                  {(isPending ? [null, null] : data.batches).map((b, i) => {
                    const left = b && now ? daysUntil(b.on, now) : null;
                    const d = b ? new Date(b.on) : null;
                    return (
                      <div key={i} className="flex items-center gap-4 px-5 py-4 lg:px-7">
                        {b && d ? (
                          <>
                            <span className={cn('grid w-14 shrink-0 place-items-center rounded-md py-1.5', left !== null && left <= 90 ? 'bg-warning-soft text-warning' : 'bg-canvas text-ink-2')}>
                              <span className="t-micro font-bold uppercase tracking-[0.08em]">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                              <span className="t-stat-s font-black leading-none">{d.getDate()}</span>
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="t-num t-body font-bold text-ink">{fmtNum(b.points)} points</p>
                              <p className="t-body-s text-ink-2">
                                <span className="block sm:inline">Expire {fmtDate(b.on)}</span>
                                <span className="hidden sm:inline"> · </span>
                                <span className="block sm:inline">worth {fmtINR(pointsToInr(b.points))}</span>
                              </p>
                            </div>
                            {left !== null && <Badge tone={left <= 90 ? 'warning' : 'neutral'}>{left} days left</Badge>}
                          </>
                        ) : (
                          <Skeleton className="h-12 w-full" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Suggestions */}
              <section>
                <div className="mb-4 flex items-end justify-between gap-4">
                  <h2 className="t-h3 text-ink">Good ways to use them</h2>
                </div>
                {/* Phone: rows. Web: three equal cards, every artwork centred on the same soft field at one size. */}
                <Card className="divide-y divide-line overflow-hidden lg:hidden">
                  {(isPending ? [null, null, null] : data.suggestions).map((s, i) =>
                    s ? (
                      <Link key={s.id} href={s.href} transitionTypes={['nav-forward']} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 active:bg-canvas">
                        <Thumb src={s.image} alt="" size={44} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate t-body font-bold text-ink">{nbh(s.title)}</span>
                          <span className="block truncate t-body-s text-ink-2">{s.subtitle}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 t-body-s font-bold text-ink">
                          <Coin size={15} />
                          <span className="t-num">{fmtNum(s.price.points)}</span>
                        </span>
                      </Link>
                    ) : (
                      <Skeleton key={i} className="mx-4 my-4 h-11" />
                    ),
                  )}
                </Card>
                <div className="hidden grid-cols-3 gap-5 lg:grid">
                  {(isPending ? [null, null, null] : data.suggestions).map((s, i) =>
                    s ? (
                      <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                        <Link href={s.href} transitionTypes={['nav-forward']} className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised">
                          <div className="grid aspect-[16/10] place-items-center bg-[radial-gradient(120%_90%_at_50%_25%,#ffffff_0%,#F6F2F8_75%)]">
                            <span className="transition-transform duration-500 group-hover:scale-[1.04]">
                              {s.image.includes('/products/') ? (
                                <span className="relative block size-[88px] overflow-hidden rounded-[22%] bg-white shadow-card ring-1 ring-inset ring-line">
                                  <Image src={s.image} alt={s.title} fill sizes="176px" className="object-contain p-[12%]" />
                                </span>
                              ) : (
                                <BrandLogo src={s.image} name={s.title} size={88} className="shadow-card" />
                              )}
                            </span>
                          </div>
                          <div className="flex flex-1 flex-col border-t border-line p-4">
                            <p className="line-clamp-2 t-body font-bold text-ink">{nbh(s.title)}</p>
                            <p className="mt-0.5 t-body-s text-ink-2">{s.subtitle}</p>
                            <p className="mt-auto flex items-center gap-1.5 pt-3 t-body font-bold text-ink">
                              <Coin size={16} />
                              <span className="t-num">{fmtNum(s.price.points)}</span>
                              <span className="t-caption font-semibold text-ink-3">pts</span>
                            </p>
                          </div>
                        </Link>
                      </motion.div>
                    ) : (
                      <Skeleton key={i} className="aspect-[4/5] w-full rounded-lg" />
                    ),
                  )}
                </div>
              </section>

              <section>
                <h2 className="mb-4 t-h3 text-ink">Or put them to work</h2>
                <Card className="divide-y divide-line">
                  {[
                    { href: '/bills/card', icon: CreditCard, title: 'Pay your card bill with points', sub: 'Every point counts, no minimum' },
                    { href: '/miles', icon: Plane, title: 'Transfer to airline miles', sub: 'KrisFlyer, Maharaja Club and more' },
                  ].map((x) => (
                    <Link key={x.href} href={x.href} transitionTypes={['nav-forward']} className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
                        <x.icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate t-body font-bold text-ink">{x.title}</span>
                        <span className="block truncate t-body-s text-ink-2">{x.sub}</span>
                      </span>
                      <ArrowRight className="size-5 shrink-0 text-ink-3" />
                    </Link>
                  ))}
                </Card>
              </section>
            </div>

            <aside className="mt-6 lg:mt-0">
              <div className="flex flex-col gap-5 lg:sticky lg:top-[136px]">
                <AhaTip action={{ label: 'Plan it', href: `/aha?q=${encodeURIComponent('Use my expiring points')}` }}>I can turn these points into something you’ll use this month.</AhaTip>
                <Card className="p-5 lg:p-6">
                  <span className="grid size-11 place-items-center rounded-[14px] bg-blush text-burgundy">
                    <CalendarClock className="size-5" />
                  </span>
                  <p className="mt-3 t-h4 text-ink">How expiry works</p>
                  <ul className="mt-2 space-y-2 t-body-s text-ink-2">
                    <li>Points last 3 years from the month you earn them.</li>
                    <li>When you redeem, the oldest points go first.</li>
                    <li>We remind you 90, 30 and 7 days before.</li>
                  </ul>
                  <Link href="/help/points?faq=points-expiry" className="tap-target mt-3 inline-flex t-body-s font-bold text-burgundy hover:underline">
                    Read more
                  </Link>
                </Card>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
