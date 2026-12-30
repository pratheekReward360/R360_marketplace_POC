'use client';

import { use, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { subscriptions, isApiError } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { Badge, BrandLogo, Button, Card, Coin, EmptyState, ErrorState, PageHeader, RadioCards, Skeleton, Switch } from '@/components/ui';

type Plan = subscriptions.Plan;

export function BuyPlan({ params }: { params: Promise<{ plan: string }> }) {
  const { plan: id } = use(params);
  const { data: p, error, refetch } = useApi(subscriptions.plan, { params: { id } });
  if (error)
    return (
      <>
        <PageHeader back={{ href: '/subscriptions/discover', label: 'Discover plans' }} eyebrow="Subscriptions" lead="Plan " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? <EmptyState icon={<Search />} title="This plan isn't available" action={<Button href="/subscriptions/discover">See all plans</Button>} /> : <ErrorState error={error} onRetry={refetch} />}
        </div>
      </>
    );
  if (!p) return <BuySkeleton />;
  return <Buy p={p} />;
}

function Buy({ p }: { p: Plan }) {
  const [optId, setOptId] = useState(p.options.find((o) => o.badge === 'Most popular')?.id ?? p.options[0]!.id);
  const [auto, setAuto] = useState(true);
  const opt = p.options.find((o) => o.id === optId)!;
  const sameTier = new Set(p.options.map((o) => o.tier)).size === 1;
  const draft = useApiMutation(subscriptions.createDraft);
  const checkout = useCheckout({
    kind: 'subscription',
    title: `${p.name} · ${opt.name}`,
    totalPoints: opt.price.points,
    prepare: async () => (await draft.mutateAsync({ body: { planId: p.id, optionId: opt.id, autoRenewWithPoints: auto } })).id,
  });

  return (
    <>
      <PageHeader back={{ href: '/subscriptions/discover', label: 'Discover plans' }} eyebrow="Subscriptions" lead="Get " accent={p.name} phoneTitle={p.name} sub={p.tagline} />
      <div className="container-edge pb-[calc(120px+env(safe-area-inset-bottom))] lg:pb-16">
        {p.ownedId ? (
          <Card className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center lg:p-6">
            <BrandLogo src={p.logo} name={p.name} size={56} />
            <div className="min-w-0 flex-1">
              <p className="t-h4 text-ink">You already have {p.name}</p>
              <p className="mt-1 t-body-s text-ink-2">Turn on “Renew with points” to pay for it with points from the next renewal.</p>
            </div>
            <Button href={`/subscriptions/${p.ownedId}`}>Manage {p.name}</Button>
          </Card>
        ) : (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-x-8 lg:gap-y-8">
            <Card className="overflow-hidden lg:col-start-1 lg:row-start-1">
              <div className="p-5 lg:p-6">
                <div className="mb-5 flex items-center gap-4">
                  <BrandLogo src={p.logo} name={p.name} size={56} />
                  <div className="min-w-0">
                    <p className="t-h4 text-ink">Choose your plan</p>
                    <p className="t-body-s text-ink-2">Prices include GST. Points at full value.</p>
                  </div>
                </div>
                <RadioCards
                  value={optId}
                  onChange={setOptId}
                  options={p.options.map((o) => ({
                    value: o.id,
                    label: sameTier ? months(o.months) : `${o.tier} · ${months(o.months)}`,
                    badge: o.badge ? <Badge tone="brand">{o.badge}</Badge> : undefined,
                    // 1 month: the right column already shows the price, so say what it is; longer plans show the monthly rate.
                    sub: o.months === 1 ? 'Pay as you go' : `${fmtINR(o.perMonthInr)} a month`,
                    aside: (
                      <span className="block">
                        <span className="flex items-center justify-end gap-1 t-num t-body font-bold text-ink">
                          <Coin size={14} /> {fmtNum(o.price.points)}
                        </span>
                        <span className="block t-caption text-ink-3">{fmtINR(o.priceInr)}</span>
                      </span>
                    ),
                  }))}
                />
                <p className="mb-2 mt-6 t-eyebrow text-ink-3">What you get</p>
                <ul className={cn('grid gap-2', opt.features.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
                  {opt.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 t-body-s text-ink-2">
                      <Check className="size-4 shrink-0 text-burgundy" strokeWidth={2.5} /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-4 border-t border-line px-5 py-4 lg:px-6">
                <div className="min-w-0 flex-1">
                  <p className="t-body font-bold text-ink">Renew with points automatically</p>
                  <p className="t-body-s text-ink-2">When this ends, we renew it with {fmtNum(opt.price.points)} points. Turn it off any time.</p>
                </div>
                <Switch checked={auto} onChange={setAuto} label="Renew with points" />
              </div>
            </Card>
            <aside className="lg:sticky lg:top-[136px] lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <CheckoutPanel checkout={checkout} verb="Slide to subscribe" summary={{ label: 'Total', sub: `${p.name} · ${sameTier ? months(opt.months) : `${opt.tier} · ${months(opt.months)}`}` }} />
            </aside>
            <Card className="p-5 lg:col-start-1 lg:row-start-2 lg:p-6">
              <p className="mb-3 t-h4 text-ink">How it works</p>
              <ol className="space-y-3">
                {p.howItWorks.map((h, i) => (
                  <li key={h} className="flex gap-3 t-body-s text-ink-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-burgundy t-micro font-bold text-white">{i + 1}</span>
                    <span className="pt-0.5">{h}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-line pt-4 t-caption text-ink-3">
                Bought with points, the plan can’t be refunded once it’s active. If activation fails, your points come back within 24 hours.
              </p>
            </Card>
          </div>
        )}
      </div>
      {!p.ownedId && <CheckoutBar checkout={checkout} verb="Slide to subscribe" />}
    </>
  );
}

const months = (n: number) => (n === 1 ? '1 month' : `${n} months`);

export function BuySkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="mt-3 h-10 w-64" />
      <div className="mt-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <Card className="space-y-3 p-6">
          <Skeleton className="size-14 rounded-[12px]" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </Card>
        <Card className="mt-6 p-5 lg:mt-0">
          <Skeleton className="h-36 w-full" />
        </Card>
      </div>
    </div>
  );
}
