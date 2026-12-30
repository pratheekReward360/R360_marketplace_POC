'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowRight, Link2, Plane } from 'lucide-react';
import { use, useEffect, useState } from 'react';
import { isApiError, type Membership } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useWallet } from '@/lib/api';
import { useMounted } from '@/features/deals/kit';
import { cn } from '@/lib/cn';
import { AhaTip, AnimatedNumber, BrandLogo, Button, Card, Chip, ChipRow, Divider, EmptyState, ErrorState, KV, PageHeader, Slider } from '@/components/ui';
import { FlowCard, FlowSkeleton, PartnerHead, PhoneBar, partnerOut, ratioLabel, usePartnerFlow, type Partner } from './kit';
import type { miles } from '@edge/api';

export function AmountPage({ params }: { params: Promise<{ partner: string }> }) {
  const { partner: id } = use(params);
  const f = usePartnerFlow(id);
  const router = useRouter();
  const notLinked = !f.isPending && !f.error && f.partner && !f.membership;
  useEffect(() => {
    if (notLinked) router.replace(`/miles/${id}/link`);
  }, [notLinked, id, router]);

  if (f.error)
    return (
      <>
        <PageHeader back={{ href: '/miles', label: 'Points/Miles Transfer' }} eyebrow="Points/Miles Transfer" lead="Partner " accent="not found" />
        <div className="container-edge pb-12">
          <Card>
            {isApiError(f.error) && f.error.status === 404 ? (
              <EmptyState icon={<Link2 />} title="We don't transfer to that partner" body="Pick one of our seven airline and hotel partners." action={<Button href="/miles">See partners</Button>} />
            ) : (
              <ErrorState error={f.error} onRetry={f.refetch} />
            )}
          </Card>
        </div>
      </>
    );
  if (f.isPending || !f.partner || !f.limits || !f.membership) return <FlowSkeleton />;
  return <AmountView p={f.partner} limits={f.limits} membership={f.membership} />;
}

function AmountView({ p, limits, membership }: { p: Partner; limits: miles.Limits; membership: Membership }) {
  const router = useRouter();
  const sp = useSearchParams();
  const mounted = useMounted();
  const { data: wallet } = useWallet();
  const w = mounted ? wallet : undefined;
  const bal = w?.miles;
  const yearlyLeft = limits.yearlyCap - limits.usedThisYear;
  const max = Math.min(bal ?? 0, yearlyLeft);
  const [typed, setTyped] = useState<number | null>(() => Number(sp.get('miles')) || null);
  const [tried, setTried] = useState(false);
  const val = typed ?? (bal !== undefined ? Math.min(5000, max) : 0);
  const out = partnerOut(p, val);

  if (bal !== undefined && bal < limits.minMiles)
    return (
      <>
        <Header p={p} />
        <div className="container-edge pb-12">
          <Card>
            <EmptyState
              icon={<Plane />}
              title={`You need ${fmtNum(limits.minMiles)} EDGE Miles to transfer`}
              body={`You have ${fmtNum(bal)}. Spend on your Axis Bank Atlas Credit Card to earn 5 EDGE Miles per ₹100, or book on Travel EDGE with points.`}
              action={<Button href="/travel">Use points on Travel EDGE</Button>}
            />
          </Card>
        </div>
      </>
    );

  const error =
    bal === undefined
      ? null
      : val > bal
        ? `You have ${fmtNum(bal)} EDGE Miles.`
        : val > yearlyLeft
          ? `You can transfer ${fmtNum(yearlyLeft)} more EDGE Miles this year.`
          : val < limits.minMiles
            ? `The minimum is ${fmtNum(limits.minMiles)} EDGE Miles.`
            : null;
  const showError = error && (tried || val > max || (typed !== null && val > 0 && val < limits.minMiles));
  const ok = !error && val > 0;
  const chips = [1000, 2500, 5000, 10000].filter((c) => c < max);
  const phoneChips = [...[1000, 2500, 5000].filter((c) => c < max), max];

  const next = () => {
    setTried(true);
    if (!ok) return;
    router.push(`/miles/${p.id}/verify?miles=${val}`, { transitionTypes: ['nav-forward'] } as never);
  };

  return (
    <>
      <Header p={p} />
      <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <FlowCard step={2}>
            <PartnerHead p={p} />
            <div className="mt-7">
              <label htmlFor="miles-amount" className="t-body-s font-semibold text-ink-2">
                You transfer
              </label>
              <div className={cn('mt-1 flex items-baseline gap-3 border-b-2 pb-2 transition-colors', showError ? 'border-danger' : 'border-line focus-within:border-burgundy')}>
                <input
                  id="miles-amount"
                  inputMode="numeric"
                  autoComplete="off"
                  value={val ? fmtNum(val) : ''}
                  placeholder="0"
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/\D/g, '').slice(0, 7));
                    setTyped(n);
                  }}
                  aria-invalid={!!showError || undefined}
                  aria-describedby="miles-help"
                  className={cn('-my-1 w-full min-w-0 bg-transparent py-1 t-stat-xl outline-none placeholder:text-ink-3', showError ? 'text-danger' : 'text-ink')}
                />
                <span className="shrink-0 t-body font-semibold text-ink-3">EDGE Miles</span>
              </div>
              <p id="miles-help" className={cn('mt-2 t-caption', showError ? 'font-semibold text-danger' : 'text-ink-3')} aria-live="polite">
                {showError ? error : `You have ${fmtNum(bal ?? 0)} EDGE Miles · minimum ${fmtNum(limits.minMiles)}`}
              </p>
              {/* Phone: four presets that always fit (the selected one is never under the edge fade). */}
              <div className="mt-4 grid grid-cols-4 gap-2 lg:hidden">
                {phoneChips.map((c) => (
                  <Chip key={c} selected={val === c} onClick={() => setTyped(c)} className="w-full justify-center px-2">
                    {c === max ? 'Max' : fmtNum(c)}
                  </Chip>
                ))}
              </div>
              <ChipRow className="mt-4 max-lg:hidden">
                <Chip selected={val === max} onClick={() => setTyped(max)}>
                  Max · {fmtNum(max)}
                </Chip>
                {chips.map((c) => (
                  <Chip key={c} selected={val === c} onClick={() => setTyped(c)}>
                    {fmtNum(c)}
                  </Chip>
                ))}
              </ChipRow>
              {max > limits.minMiles && (
                <Slider
                  className={cn('mt-5 transition-opacity', (val < limits.minMiles || val > max) && 'opacity-40')}
                  label="EDGE Miles to transfer"
                  min={limits.minMiles}
                  max={max}
                  step={100}
                  value={Math.min(Math.max(val, limits.minMiles), max)}
                  onChange={setTyped}
                />
              )}
            </div>

            <div className="my-6 flex items-center gap-3 lg:hidden" aria-hidden>
              <span className="h-px flex-1 bg-line" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1 t-caption font-bold text-burgundy">
                <ArrowDown className="size-3.5" /> {ratioLabel(p)}
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <p className="t-body-s font-semibold text-ink-2 lg:hidden">{p.programme} gets</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 lg:hidden">
              <span className={cn('t-stat-xl', ok ? 'text-burgundy' : 'text-ink-3')}>{ok ? <AnimatedNumber value={out} /> : '—'}</span>
              <span className="t-body font-semibold text-ink-2">{p.unit}</span>
            </p>

            <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
              <BrandLogo src={p.logo} name={p.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate t-body-s font-bold text-ink">
                  {p.programme} {membership.memberNumber}
                </p>
                <p className="truncate t-caption text-ink-3">{membership.nameOnAccount} · linked</p>
              </div>
              <Link href={`/miles/${p.id}/link`} className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-md px-3 t-body-s font-bold text-burgundy hover:bg-blush/60">
                Change
              </Link>
            </div>
          </FlowCard>

          <aside className="mt-4 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            <Card className="p-6 max-lg:hidden">
              <p className="t-eyebrow text-ink-3">Your transfer</p>
              <p className="mt-3 t-caption text-ink-3">{p.programme} gets</p>
              <p className={cn('t-stat-l', ok ? 'text-burgundy' : 'text-ink-3')}>{ok ? <AnimatedNumber value={out} /> : '—'}</p>
              <p className="t-body-s font-semibold text-ink-2">{p.unit}</p>
              <Divider className="my-4" />
              <KV label="You transfer" value={<span className={cn(showError && 'font-bold text-danger')}>{fmtNum(val)} EDGE Miles</span>} />
              <KV label="Ratio" value={`${ratioLabel(p)} · no fee`} />
              <KV label="EDGE Miles left" value={ok ? fmtNum(Math.max(0, (bal ?? 0) - val)) : '—'} />
              <KV label="Arrives" value={p.eta} />
              <Button size="lg" full className="mt-5" disabled={!ok} onClick={next} trailing={<ArrowRight className="size-4" aria-hidden />}>
                Continue
              </Button>
            </Card>
            <AhaTip>{p.sweetSpot}.</AhaTip>
          </aside>
        </div>
      </div>
      <PhoneBar>
        <div className="min-w-0 flex-1">
          <p className="truncate t-caption text-ink-3">{p.programme} gets</p>
          <p className={cn('truncate t-body font-bold', ok ? 'text-burgundy' : 'text-ink-3')}>{ok ? `${fmtNum(out)} ${p.unit}` : 'Choose an amount'}</p>
        </div>
        <Button size="lg" className="shrink-0" disabled={!ok} onClick={next}>
          Continue
        </Button>
      </PhoneBar>
    </>
  );
}

function Header({ p }: { p: Partner }) {
  return <PageHeader back={{ href: `/miles?partner=${p.id}`, label: 'Points/Miles Transfer' }} eyebrow="Points/Miles Transfer" lead="Transfer to " accent={p.programme} phoneTitle={`Transfer to ${p.programme}`} />;
}
