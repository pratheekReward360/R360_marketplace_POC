'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, ShieldCheck, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { home, subscriptions } from '@edge/api';
import { fmtDayMonth, fmtINR } from '@edge/core';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, BrandLogo, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Timeline, toast } from '@/components/ui';
import { SubsTwoCol } from './shared';

const CYCLE = { monthly: 'a month', quarterly: 'every 3 months', yearly: 'a year' } as const;

export function AddDetected() {
  const router = useRouter();
  const invalidate = useInvalidate();
  const { data, error, refetch } = useApi(subscriptions.detected);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const track = useApiMutation(subscriptions.track, {
    onSuccess: async (r) => {
      await invalidate(subscriptions.overview, subscriptions.detected, subscriptions.plans, home.homeFeed);
      toast.success(r.tracked.length === 1 ? `Tracking ${r.tracked[0]!.name}` : `Tracking ${r.tracked.length} subscriptions`);
      router.push('/subscriptions', { transitionTypes: ['nav-back'] } as never);
    },
    onError: (e) => toast.error(e.message),
  });
  const open = (data ?? []).filter((d) => !d.tracked);
  const tracked = (data ?? []).filter((d) => d.tracked);
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const total = open.filter((d) => picked.has(d.id)).reduce((s, d) => s + Math.round(d.amountInr / (d.cycle === 'quarterly' ? 3 : d.cycle === 'yearly' ? 12 : 1)), 0);
  const action = (
    <Button size="lg" full disabled={!picked.size} loading={track.isPending} onClick={() => track.mutate({ body: { ids: [...picked] } })}>
      {picked.size ? `Track ${picked.size} ${picked.size === 1 ? 'subscription' : 'subscriptions'}` : 'Pick what to track'}
    </Button>
  );

  return (
    <>
      <PageHeader back={{ href: '/subscriptions', label: 'Subscriptions' }} eyebrow="Subscriptions" lead="Found on " accent="your card" phoneTitle="Found on your card" sub="Recurring charges we spotted on your Axis cards. Pick the ones to track." />
      <div className="container-edge pb-[calc(110px+env(safe-area-inset-bottom))] lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <SubsTwoCol
            main={
              <>
                {!data ? (
                  <Card className="divide-y divide-line overflow-hidden">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="flex min-h-[76px] items-center gap-3.5 px-4 py-3 lg:px-5">
                        <Skeleton className="size-11 rounded-[10px]" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-3.5 w-1/3" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                        <Skeleton className="size-6 rounded-[7px]" />
                      </div>
                    ))}
                  </Card>
                ) : open.length === 0 ? (
                  <Card>
                    <EmptyState icon={<Sparkles />} title="You're tracking everything we found" body="We check your card spends every day. New ones will show up here." action={<Button href="/subscriptions">Back to subscriptions</Button>} />
                  </Card>
                ) : (
                  <div>
                    <Card className="divide-y divide-line overflow-hidden" role="group" aria-label="Detected subscriptions">
                      <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2 lg:px-5">
                        <p className="t-body-s font-semibold text-ink-2">
                          {open.length} found on your {new Set(open.map((d) => d.card.last4)).size > 1 ? 'cards' : 'card'}
                        </p>
                        {open.length > 1 && (
                          <Button variant="link" className="t-body-s" onClick={() => setPicked(picked.size === open.length ? new Set() : new Set(open.map((d) => d.id)))}>
                            {picked.size === open.length ? 'Clear all' : 'Pick all'}
                          </Button>
                        )}
                      </div>
                      {open.map((d, i) => {
                        const on = picked.has(d.id);
                        return (
                          <motion.button
                            key={d.id}
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            onClick={() => toggle(d.id)}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.04 }}
                            className={cn('flex min-h-[76px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors lg:px-5', on ? 'bg-blush/50' : 'hover:bg-canvas/60')}
                          >
                            <BrandLogo src={d.logo} name={d.name} size={44} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate t-body font-bold text-ink">{d.name}</span>
                              <span className="block truncate t-body-s text-ink-2">
                                <span className="t-num">{fmtINR(d.amountInr)}</span> {CYCLE[d.cycle]}
                              </span>
                              <span className="block truncate t-caption text-ink-3">
                                {d.card.name.replace(' Credit Card', '')} •••• {d.card.last4}
                                <span className="max-sm:hidden"> · charged {d.charges} times</span> · last {fmtDayMonth(d.lastChargedOn)}
                              </span>
                            </span>
                            <span className={cn('grid size-6 shrink-0 place-items-center rounded-[7px] ring-inset transition', on ? 'bg-burgundy text-white' : 'bg-white ring-1 ring-line-strong')}>
                              {on && <Check className="size-4" strokeWidth={3} />}
                            </span>
                          </motion.button>
                        );
                      })}
                    </Card>
                  </div>
                )}
                {tracked.length > 0 && (
                  <div>
                    <h2 className="mb-3 t-h4 text-ink-2">Already tracking</h2>
                    <Card className="divide-y divide-line overflow-hidden">
                      {tracked.map((d) => (
                        <div key={d.id} className="flex min-h-16 items-center gap-3 px-4 py-3 lg:px-5">
                          <BrandLogo src={d.logo} name={d.name} size={36} />
                          <span className="min-w-0 flex-1 truncate t-body-s font-bold text-ink">{d.name}</span>
                          <Badge tone="success">Tracking</Badge>
                        </div>
                      ))}
                    </Card>
                  </div>
                )}
              </>
            }
            rail={
              <>
                {open.length > 0 && (
                  <Card className="max-lg:hidden overflow-hidden">
                    <div className="p-5">
                      <p className="t-eyebrow text-ink-3">Adds to your monthly total</p>
                      <p className="mt-1.5 t-num t-h2 font-bold !leading-none text-ink">{fmtINR(total)}</p>
                      <p className="mt-1.5 t-body-s text-ink-2">{picked.size ? `${picked.size} of ${open.length} picked` : 'Pick the ones you want to see with your other renewals.'}</p>
                    </div>
                    <div className="border-t border-line px-5 py-4">{action}</div>
                  </Card>
                )}
                <Card className="p-5">
                  <p className="mb-4 t-h4 text-ink">How we find these</p>
                  <Timeline
                    items={[
                      { title: 'We look at your card charges', sub: 'Only your Axis Bank cards. Nothing leaves the bank.', state: 'done' },
                      { title: 'Repeats become subscriptions', sub: 'Same merchant, same amount, at a steady rhythm.', state: 'done' },
                      { title: 'You choose what to track', sub: 'See renewals, pay with points, pause or cancel.', state: 'current' },
                    ]}
                  />
                  <p className="mt-4 flex items-start gap-2 t-caption text-ink-3">
                    <ShieldCheck className="mt-px size-4 shrink-0 text-burgundy" /> Tracking doesn’t change your plan or charge anything.
                  </p>
                </Card>
              </>
            }
          />
        )}
      </div>
      {open.length > 0 && <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">{action}</div>}
    </>
  );
}
