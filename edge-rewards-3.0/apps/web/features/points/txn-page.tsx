'use client';

import Link from 'next/link';
import { use } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, FileQuestion, Headset } from 'lucide-react';
import { isApiError, wallet } from '@edge/api';
import { fmtDayAuto, fmtINR, fmtNum, fmtTime, pointsToInr } from '@edge/core';
import { useApi } from '@/lib/api';
import { Badge, Button, Card, Divider, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { CATEGORY_LABEL, KIND_LABEL, TxnLeading, milesOf, nbh, signedPts, tidy, useOrderArt } from './visuals';

const REF_LABEL: Record<string, string> = { trip: 'View trip', voucher: 'View voucher', store: 'View order', transfer: 'View transfer', bill: 'View receipt', subscription: 'View subscription', deal: 'View in deal tracker' };

const ACCENT: Record<string, string> = { earned: 'earned', redeemed: 'redeemed', transferred: 'moved', expired: 'expired', refunded: 'refunded', bonus: 'bonus' };

export function TxnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: t, isPending, error, refetch } = useApi(wallet.txn, { params: { id } });
  const art = useOrderArt();

  if (error && isApiError(error) && error.status === 404)
    return (
      <>
        <PageHeader back={{ href: '/points/history', label: 'Points history' }} eyebrow="Points history" lead="Entry " accent="not found" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState icon={<FileQuestion />} title="We couldn’t find that entry" body="It may be from an older statement. Your full history is one tap away." action={<Button href="/points/history">Points history</Button>} />
          </Card>
        </div>
      </>
    );

  const credit = (t?.points ?? 0) > 0;
  const miles = t && t.kind === 'transferred' && t.points === 0 ? milesOf(t.subtitle) : null;
  const when = t ? fmtDayAuto(t.at) : '';

  return (
    <>
      <PageHeader back={{ href: '/points/history', label: 'Points history' }} eyebrow="Points history" lead="Points " accent={t ? ACCENT[t.kind] : ''} phoneTitle={t?.title ?? 'Points'} />
      <div className="container-edge pb-tabbar lg:pb-16">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <Card className="overflow-hidden">
              <div className="flex flex-col items-center bg-[radial-gradient(120%_100%_at_50%_0%,#FCEFF4_0%,#ffffff_70%)] px-5 pb-7 pt-8 text-center lg:pt-10">
                {isPending || !t ? (
                  <>
                    <Skeleton className="size-14 rounded-[14px]" />
                    <Skeleton className="mt-4 h-5 w-48" />
                    <Skeleton className="mt-4 h-12 w-40" />
                  </>
                ) : (
                  <>
                    <TxnLeading txn={t} size={56} image={art(t.ref?.id)} />
                    <h2 className="mt-4 t-h4 text-ink">{tidy(nbh(t.title))}</h2>
                    <p className="mt-1 t-body-s text-ink-2">{tidy(t.subtitle)}</p>
                    <motion.p initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="mt-5 t-stat-xl leading-none text-ink">
                      {miles !== null ? `−${fmtNum(miles)}` : signedPts(t.points)}
                      <span className="ml-1.5 t-body-l font-semibold text-ink-3">{miles !== null ? 'Miles' : 'pts'}</span>
                    </motion.p>
                    {t.points !== 0 && <p className="mt-2 t-body-s text-ink-2">Worth {fmtINR(Math.abs(pointsToInr(t.points)))}</p>}
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <Badge tone={credit ? 'success' : 'neutral'}>{credit ? 'Credited' : t.kind === 'transferred' ? 'Moved to partner' : t.kind === 'expired' ? 'Expired' : 'Debited'}</Badge>
                                          </div>
                  </>
                )}
              </div>
              <Divider />
              <div className="px-5 py-4 lg:px-7 lg:py-5">
                {isPending || !t ? (
                  <div className="space-y-3 py-2">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Skeleton key={i} className="h-4 w-full" />
                    ))}
                  </div>
                ) : (
                  <>
                    <dl className="grid grid-cols-2 gap-x-8 gap-y-4 py-1 lg:grid-cols-4">
                      {[
                        { label: 'When', value: `${when}\u00a0·\u00a0${fmtTime(t.at)}` },
                        { label: 'Type', value: KIND_LABEL[t.kind] },
                        { label: 'Category', value: CATEGORY_LABEL[t.category] },
                        ...t.details.filter((d) => !['Type', 'Category', 'Rupee value'].includes(d.label)),
                      ].map((d) => (
                        <div key={d.label} className="min-w-0">
                          <dt className="t-caption text-ink-3">{d.label}</dt>
                          <dd className="mt-0.5 t-body-s font-semibold text-ink">
                            {/* The reference opens what it refers to (trip, voucher, order). */}
                            {d.label === 'Reference' && t.ref ? (
                              <Link href={t.ref.href} transitionTypes={['nav-forward']} className="-my-3 inline-flex min-h-11 items-center text-burgundy underline-offset-4 hover:underline">
                                {d.value}
                              </Link>
                            ) : (
                              d.value
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-line pt-4">
                      <span className="t-body-s font-semibold text-ink-2">Balance after</span>
                      <span className="t-num t-h4 text-ink">
                        {fmtNum(t.balanceAfter)} <span className="t-caption font-semibold text-ink-3">pts</span>
                      </span>
                    </div>
                  </>
                )}
              </div>
              {t?.ref && (
                <>
                  <Divider />
                  <Link href={t.ref.href} transitionTypes={['nav-forward']} className="group flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-canvas/70 lg:px-7">
                    <span className="t-body font-bold text-burgundy">{REF_LABEL[t.ref.kind] ?? 'View details'}</span>
                    <ArrowRight className="size-5 text-burgundy transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </>
              )}
            </Card>

            <aside className="mt-6 lg:mt-0">
              <div className="flex flex-col gap-5 lg:sticky lg:top-[136px]">
                <Card className="p-5 lg:p-6">
                  <span className="grid size-11 place-items-center rounded-[14px] bg-blush text-burgundy">
                    <Headset className="size-5" />
                  </span>
                  <p className="mt-3 t-h4 text-ink">Something not right?</p>
                  <p className="mt-1 t-body-s text-ink-2">If points are missing or look wrong, tell us. We reply within 24&nbsp;hours.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button href={t?.ref ? `/help/contact?order=${encodeURIComponent(t.ref.id)}` : '/help/contact'} variant="secondary">
                      Raise a request
                    </Button>
                    <Button href="/help/points" variant="ghost">
                      Points FAQs
                    </Button>
                  </div>
                </Card>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
