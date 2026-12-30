'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, CircleCheck, CreditCard, ExternalLink, Heart, MapPin, ReceiptIndianRupee as Receipt, SearchX, Store, TicketPercent } from 'lucide-react';
import { Accordion } from 'radix-ui';
import { use, useState, ViewTransition } from 'react';
import { deals, isApiError } from '@edge/api';
import { fmtINR, fmtNum, pointsToInr } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, AnimatedNumber, Badge, Button, Card, Coin, Divider, EmptyState, ErrorState, KV, PageHeader, RadioCards, Skeleton, Slider, toast } from '@/components/ui';
import { CATEGORY_TITLE, Countdown, DealLogo, DealTile, NumberedSteps, SaveButton, SubHeader, nb, useSaveDeal } from './kit';

type Deal = deals.Deal;
type Kind = deals.RewardKind;

export function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isPending, error, refetch } = useApi(deals.getDeal, { params: { id } });
  if (error)
    return (
      <>
        <PageHeader back={{ href: '/deals', label: 'Grab Deals' }} eyebrow="Grab Deals" lead="Deal " accent="not found" />
        <div className="container-edge pb-12">
          <Card>
            {isApiError(error) && error.status === 404 ? (
              <EmptyState icon={<SearchX />} title="This deal has ended" body="Deals change every week. Here are the ones live right now." action={<Button href="/deals">See live deals</Button>} />
            ) : (
              <ErrorState error={error} onRetry={refetch} />
            )}
          </Card>
        </div>
      </>
    );
  if (isPending) return <DealSkeleton />;
  return <DealView key={data.id} d={data} />;
}

/* ---------------- maths ---------------- */

function earn(d: Deal, reward: Kind, spend: number) {
  const r = d.rewards;
  if (reward === 'points' && r.points) {
    const raw = Math.floor((spend / 100) * r.points.perHundredInr);
    const pts = r.points.capPoints ? Math.min(raw, r.points.capPoints) : raw;
    return { inr: 0, points: pts, capped: pts < raw };
  }
  const src = reward === 'cashback' ? r.cashback : r.discount;
  if (!src) return { inr: 0, points: 0, capped: false };
  const raw = (spend * src.percent) / 100;
  const cap = 'capInr' in src && src.capInr !== null ? src.capInr : Infinity;
  return { inr: Math.round(Math.min(raw, cap)), points: 0, capped: raw > cap };
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

function rewardOptions(d: Deal) {
  const r = d.rewards;
  const out: { value: Kind; label: string; sub: string; short: string; credit?: string | null }[] = [];
  if (r.cashback) out.push({ value: 'cashback', label: `${r.cashback.percent}% cashback`, short: `${r.cashback.percent}% cashback`, sub: `Up to ${fmtINR(r.cashback.capInr)} a month.`, credit: d.credit.cashback });
  if (r.points) out.push({ value: 'points', label: `${r.points.multiplier}X EDGE REWARD Points`, short: `${r.points.multiplier}X points`, sub: `${r.points.perHundredInr} points per ₹100${r.points.capPoints ? `, up to ${fmtNum(r.points.capPoints)} a month` : ''}.`, credit: d.credit.points });
  if (r.discount)
    out.push({
      value: 'discount',
      label: `${r.discount.percent}% instant discount`,
      short: `${r.discount.percent}% off`,
      sub: `${r.discount.capInr ? `Up to ${fmtINR(r.discount.capInr)} off. ` : ''}${r.discount.code ? `Use code ${r.discount.code} at checkout.` : d.mode === 'instore' ? 'Applied at the counter when you pay by card.' : 'Applied at checkout when you pay by card.'}`,
    });
  return out;
}

/* ---------------- page ---------------- */

function DealView({ d }: { d: Deal }) {
  const router = useRouter();
  const options = rewardOptions(d);
  const max = d.minOrderInr >= 5000 ? 100_000 : 50_000;
  const [spend, setSpend] = useState(() => Math.min(max, Math.max(5000, roundTo(d.minOrderInr * 1.5, 500))));
  const [reward, setReward] = useState<Kind>(() => bestValue(d, options, Math.min(max, Math.max(5000, roundTo(d.minOrderInr * 1.5, 500)))) ?? d.defaultReward);
  const best = bestValue(d, options, spend);
  const result = earn(d, reward, spend);
  const below = spend < d.minOrderInr;
  const opt = options.find((o) => o.value === reward) ?? options[0]!;
  const live = d.activation && d.activation.reward === reward ? d.activation : null;
  const online = d.mode === 'online';
  const partner = d.brand.name;

  const activate = useApiMutation(deals.activate, {
    invalidates: [deals.getDeal],
    onSuccess: (a) => {
      if (online) router.push(`/deals/${d.id}/go?a=${a.id}`, { transitionTypes: ['nav-up'] } as never);
      else toast.success(`${partner} offer activated`, { description: 'Pay with your Axis Bank card at any store.' });
    },
    onError: (e) => toast.error(e.message),
  });
  const go = () => {
    if (live && online) router.push(`/deals/${d.id}/go?a=${live.id}`, { transitionTypes: ['nav-up'] } as never);
    else activate.mutate({ params: { id: d.id }, body: { reward } });
  };
  const cta = live && online ? `Continue to ${partner}` : online ? 'Activate & shop' : 'Activate offer';
  const resultText = reward === 'points' ? `${fmtNum(result.points)} pts` : reward === 'cashback' ? `${fmtINR(result.inr)} cashback` : `${fmtINR(result.inr)} off`;

  const stepsCurrent = live ? 1 : 0;
  const save = useSaveDeal(d.id, partner, d.saved);
  const instoreLive = !online && !!d.activation;

  return (
    <>
      <PageHeader
        back={{ href: '/deals', label: 'Grab Deals' }}
        eyebrow={`Grab Deals · ${CATEGORY_TITLE[d.category]}`}
        accent={partner}
        phoneTitle={partner}
        phoneActions={[{ label: save.on ? `Remove ${partner} from saved deals` : `Save ${partner} deal`, onClick: save.toggle, icon: <Heart className={cn(save.on && 'fill-burgundy text-burgundy')} aria-hidden /> }]}
      />
      <div className="container-edge pb-[calc(124px+env(safe-area-inset-bottom))] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-4 lg:space-y-6">
            {/* Brand header */}
            <Card className="overflow-hidden">
              <div className="relative h-[148px] bg-[#E9E4EA] lg:h-[208px]">
                <ViewTransition name={`deal-${d.id}`} share="morph" default="none">
                  <Image src={d.image} alt="" fill loading="eager" sizes="(min-width:1024px) 860px, 100vw" className="object-cover object-[50%_30%]" />
                </ViewTransition>
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(27_27_34/0)_40%,rgb(27_27_34/.35))]" />
                <SaveButton id={d.id} brand={partner} saved={d.saved} className="absolute right-4 top-4 max-lg:hidden" />
                {d.badge && <Badge className="absolute left-4 top-4">{d.badge.label}</Badge>}
              </div>
              <div className="px-5 pb-5 lg:px-7 lg:pb-7">
                <div className="-mt-10 flex items-end justify-between gap-3 lg:-mt-12">
                  <DealLogo src={d.brand.logo} name={partner} size="lg" framed className="shadow-raised" />
                  {d.activation && (
                    <Badge tone="success" icon={<CircleCheck className="size-3.5" aria-hidden />} className="mb-1">
                      {online ? (
                        <>
                          Activated<span className="lg:hidden"> · {d.activation.trackingId}</span>
                        </>
                      ) : (
                        'Activated'
                      )}
                    </Badge>
                  )}
                </div>
                <h2 className="mt-4 t-h2 max-xs:text-[21px] text-balance text-ink">
                  <span className="title-accent">{nb(d.headline.accent)}</span>
                  <span className="title-lead">{nb(d.headline.rest)}</span>
                </h2>
                <p className="mt-2 t-body text-ink-2">{d.about}</p>
                <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:flex-wrap lg:px-0">
                  <Countdown endsAt={d.endsAt} long />
                  <Badge tone="neutral" icon={<CreditCard className="size-3.5" aria-hidden />}>
                    {d.validOn}
                  </Badge>
                  {d.stores && (
                    <Badge tone="neutral" icon={<Store className="size-3.5" aria-hidden />}>
                      {fmtNum(d.stores.count)}+ stores
                    </Badge>
                  )}
                  {d.minOrderInr > 0 && <Badge tone="neutral">Min order {fmtINR(d.minOrderInr)}</Badge>}
                </div>
              </div>
            </Card>

            {/* Reward + calculator */}
            <Card className="p-5 lg:p-7">
              <h3 className="t-h3 text-ink">{options.length > 1 ? 'Choose your reward' : 'Your reward'}</h3>
              <p className="mt-1 t-body-s text-ink-2">{options.length > 1 ? 'Pick one before you shop. You cannot switch after the order.' : 'Comes with every eligible order on your Axis Bank card.'}</p>
              {options.length > 1 ? (
                <RadioCards
                  cols={2}
                  className="mt-4"
                  value={reward}
                  onChange={setReward}
                  options={options.map((o) => ({
                    value: o.value,
                    label: (
                      <>
                        <span className="sm:hidden">{nb(o.short)}</span>
                        <span className="max-sm:hidden">{nb(o.label)}</span>
                      </>
                    ),
                    sub: <SubLine sub={o.sub} credit={o.credit} />,
                    badge: o.value === best ? <Badge tone="brand">Best value</Badge> : undefined,
                  }))}
                />
              ) : (
                <div className="mt-4 flex items-start gap-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
                    {reward === 'points' ? <Coin size={22} /> : <TicketPercent className="size-5" aria-hidden />}
                  </span>
                  <div>
                    <p className="t-body font-bold text-ink">{opt.label}</p>
                    <p className="t-body-s text-ink-2">
                      <SubLine sub={opt.sub} credit={opt.credit} />
                    </p>
                  </div>
                </div>
              )}

              <Divider className="my-6" />

              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="t-body-s font-semibold text-ink-2">If you spend</p>
                  <p className="mt-0.5 t-stat text-ink">
                    <AnimatedNumber value={spend} prefix="₹" />
                  </p>
                </div>
                <div className="text-right lg:hidden">
                  <p className="t-body-s font-semibold text-ink-2">{reward === 'discount' ? 'You save' : 'You get'}</p>
                  <p className="mt-0.5 flex items-baseline justify-end gap-1.5 t-stat text-burgundy">
                    {reward === 'points' && <Coin size={24} className="self-center" />}
                    <AnimatedNumber value={below ? 0 : reward === 'points' ? result.points : result.inr} prefix={reward === 'points' ? undefined : '₹'} />
                    {reward === 'points' && <span className="t-body font-bold">pts</span>}
                  </p>
                </div>
              </div>
              <Slider className="mt-5" label="Spend amount" min={500} max={max} step={500} value={spend} onChange={setSpend} />
              <div className="mt-1.5 flex justify-between t-micro text-ink-3">
                <span>₹500</span>
                <span>{fmtINR(max)}</span>
              </div>
              <p className={cn('mt-4 t-body-s', below ? 'font-semibold text-warning' : 'text-ink-2 lg:t-body lg:font-semibold lg:text-ink')} aria-live="polite">
                {below
                  ? `Spend at least ${fmtINR(d.minOrderInr)} in one order to get this deal.`
                  : reward === 'points'
                    ? `${fmtNum(result.points)} EDGE REWARD Points, worth ${fmtINR(pointsToInr(result.points))}.${result.capped ? ' That is the monthly cap.' : ''}`
                    : reward === 'cashback'
                      ? `${fmtINR(result.inr)} back on your card statement.${result.capped ? ' That is the monthly cap.' : ''}`
                      : `${fmtINR(result.inr)} off at ${online ? 'checkout' : 'the counter'}.${result.capped ? ' That is the most you can save per order.' : ''}`}
                {!below && options.length > 1 && <Compare d={d} spend={spend} best={best} />}
              </p>
            </Card>

            {/* How it works */}
            <Card className="p-5 lg:p-7">
              <h3 className="mb-5 t-h3 text-ink">How it works</h3>
              <NumberedSteps steps={d.steps} current={stepsCurrent} />
            </Card>

            {/* Stores */}
            {d.stores && (
              <Card className="p-5 lg:p-7">
                <h3 className="t-h3 text-ink">Where to use it</h3>
                <p className="mt-1 t-body-s text-ink-2">{fmtNum(d.stores.count)}+ {partner} stores, including:</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {d.stores.cities.map((c) => (
                    <Badge key={c} tone="neutral" icon={<MapPin className="size-3.5" aria-hidden />}>
                      {c}
                    </Badge>
                  ))}
                </div>
              </Card>
            )}

            {/* Terms */}
            <Card className="overflow-hidden">
              <h3 className="px-5 pb-2 pt-5 t-h3 text-ink lg:px-7 lg:pt-6">Terms</h3>
              <Accordion.Root type="single" collapsible className="divide-y divide-line">
                {d.terms.map((t) => (
                  <Accordion.Item key={t.title} value={t.title}>
                    <Accordion.Header>
                      <Accordion.Trigger className="group flex min-h-14 w-full items-center gap-3 px-5 text-left transition-colors hover:bg-canvas/60 lg:px-7">
                        <span className="shrink-0 t-body font-bold text-ink">{t.title}</span>
                        <span className="min-w-0 flex-1 truncate text-right t-body-s text-ink-3 group-data-[state=open]:invisible">{t.summary}</span>
                        <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
                      </Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Content className="px-5 pb-4 t-body-s text-ink-2 lg:px-7">{t.body}</Accordion.Content>
                  </Accordion.Item>
                ))}
              </Accordion.Root>
            </Card>
          </div>

          {/* Web rail */}
          <aside className="hidden lg:sticky lg:top-[136px] lg:block">
            <Card className="p-6">
              <div className="flex items-center gap-3">
                <DealLogo src={d.brand.logo} name={partner} size="sm" />
                <div className="min-w-0">
                  <p className="truncate t-body font-bold text-ink">{partner}</p>
                  <p className="truncate t-caption text-ink-3">{online ? d.partnerUrl : 'In store with your Axis card'}</p>
                </div>
              </div>
              <Divider className="my-5" />
              <p className="t-body-s text-ink-2">
                With {nb(opt.short)} on {fmtINR(spend)} you {reward === 'discount' ? 'save' : 'get'}
              </p>
              <p className="mt-1 flex items-baseline gap-1.5 t-stat-l text-burgundy">
                {reward === 'points' && <Coin size={26} className="self-center" />}
                <AnimatedNumber value={below ? 0 : reward === 'points' ? result.points : result.inr} prefix={reward === 'points' ? undefined : '₹'} />
                {reward === 'points' && <span className="t-body font-bold">pts</span>}
              </p>
              <div className="mt-4">
                <KV label="Ends in" value={<Countdown endsAt={d.endsAt} long variant="plain" />} />
                <KV label="Pay with" value="Any Axis Bank card" />
                {live && online && <KV label="Tracking ID" value={live.trackingId} />}
              </div>
              {instoreLive ? (
                <InstoreActive trackingId={d.activation!.trackingId} brand={partner} className="mt-5" />
              ) : (
                <>
                  <Button size="lg" full className="mt-5" loading={activate.isPending} onClick={go} trailing={online ? <ExternalLink className="size-4" aria-hidden /> : undefined}>
                    {cta}
                  </Button>
                  <p className="mt-3 text-center t-caption text-ink-3">{online ? `Opens ${d.partnerUrl}. Shop within 24 hours.` : 'Activate once, use it on every visit.'}</p>
                </>
              )}
              <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                <SaveButton id={d.id} brand={partner} saved={d.saved} variant="labelled" className="flex-1" />
                <Button href="/deals/tracker" variant="ghost" className="flex-1" leading={<Receipt className="size-5" aria-hidden />}>
                  Deal tracker
                </Button>
              </div>
            </Card>
            <AhaTip className="mt-4">Pay with your Burgundy card <span className="whitespace-nowrap">•••• 4521</span> to earn your card points on top.</AhaTip>
          </aside>
        </div>

        {d.similar.length > 0 && (
          <section className="mt-10 lg:mt-14">
            {d.similar.every((x) => x.category === d.category) ? (
              <SubHeader title="Similar deals" action={{ href: `/deals/c/${d.category}`, label: `All ${CATEGORY_TITLE[d.category].toLowerCase()}` }} />
            ) : (
              <SubHeader title="More deals you may like" action={{ href: '/deals', label: 'All deals' }} />
            )}
            <div className={cn('grid grid-cols-2 gap-3 lg:gap-5', d.similar.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
              {d.similar.map((s) => (
                <DealTile key={s.id} deal={s} sizes="(min-width:1024px) 300px, 50vw" />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Phone action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        {instoreLive ? (
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CircleCheck className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-body font-bold text-ink">Offer active</p>
              <p className="line-clamp-2 t-caption text-ink-2">Show your Axis card at billing</p>
            </div>
            <Link href="/deals/tracker" aria-label="Deal tracker" className="grid size-11 shrink-0 place-items-center rounded-full text-burgundy hover:bg-blush">
              <Receipt className="size-[22px]" aria-hidden />
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate t-caption text-ink-3">
                {opt.short} · <Countdown endsAt={d.endsAt} variant="plain" />
              </p>
              <p className="truncate t-body font-bold text-burgundy">{below ? `Min order ${fmtINR(d.minOrderInr)}` : `${resultText} on ${fmtINR(spend)}`}</p>
            </div>
            <Button size="lg" className="shrink-0 px-5" loading={activate.isPending} onClick={go}>
              {live && online ? 'Continue' : cta}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/** In-store offer is live: a success state, not a dead button. */
function InstoreActive({ trackingId, brand, className }: { trackingId: string; brand: string; className?: string }) {
  return (
    <div className={cn('rounded-lg bg-success-soft p-4', className)} role="status">
      <p className="flex items-center gap-2 t-body font-bold text-ink">
        <CircleCheck className="size-5 shrink-0 text-success" aria-hidden /> Offer active
      </p>
      <p className="mt-1 t-body-s text-ink-2">Pay with your Axis Bank card at any {brand} store. The discount applies at billing.</p>
      <p className="mt-2 t-caption text-ink-3">
        Reference <span className="t-num font-bold text-ink-2">{trackingId}</span>
      </p>
    </div>
  );
}

/** "Up to ₹1,000 a month." + the credit timeline, which never breaks inside "60–90 days". */
function SubLine({ sub, credit }: { sub: string; credit?: string | null }) {
  // Keep only the brand name and the duration whole ("EDGE REWARDS", "60–90 days"), so no short word is stranded.
  const text = credit ? `${sub} ${credit}.` : sub;
  return <span className="text-pretty">{nb(text).replace(/(\d+(?:[–-]\d+)?) days/g, '$1\u00a0days').replace(/(\d+)–(\d+)/g, '$1\u2060–\u2060$2')}</span>;
}

function Compare({ d, spend, best }: { d: Deal; spend: number; best: Kind | null }) {
  const cb = earn(d, 'cashback', spend);
  const pt = earn(d, 'points', spend);
  const ptInr = pointsToInr(pt.points);
  return (
    <span className="mt-1 block t-caption text-ink-3">
      {best === 'cashback' ? 'Cashback is worth more here: ' : best === 'points' ? 'Points are worth more here: ' : 'Same value either way: '}
      <span className={cn(best === 'cashback' && 'font-bold text-ink-2')}>{fmtINR(cb.inr)} back</span> vs{' '}
      <span className={cn(best === 'points' && 'font-bold text-ink-2')}>
        {fmtNum(pt.points)}&nbsp;points (worth&nbsp;{fmtINR(ptInr)})
      </span>
    </span>
  );
}

/** The reward worth more in rupees at this spend (points valued at ₹0.20). Null when there is no choice. */
function bestValue(d: Deal, options: { value: Kind }[], spend: number): Kind | null {
  if (options.length < 2 || !d.rewards.cashback || !d.rewards.points) return null;
  const cb = earn(d, 'cashback', spend).inr;
  const pt = pointsToInr(earn(d, 'points', spend).points);
  return cb === pt ? null : cb > pt ? 'cashback' : 'points';
}

export function DealSkeleton() {
  return (
    <>
      <div className="container-edge pb-6 pt-16 lg:pt-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-10 w-48" />
      </div>
      <div className="container-edge pb-16 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-4 lg:space-y-6">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <Skeleton className="h-[148px] w-full rounded-none lg:h-[208px]" />
            <div className="px-5 pb-6 lg:px-7">
              <Skeleton className="-mt-10 size-20 rounded-[26%] ring-4 ring-white lg:-mt-12 lg:size-24" />
              <Skeleton className="mt-4 h-8 w-3/4" />
              <Skeleton className="mt-3 h-4 w-1/2" />
            </div>
          </div>
          <div className="rounded-lg border border-line bg-white p-5 lg:p-7">
            <Skeleton className="h-6 w-48" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="mt-6 h-10 w-full" />
          </div>
        </div>
        <div className="hidden lg:block">
          <Skeleton className="h-[460px] rounded-lg" />
        </div>
      </div>
    </>
  );
}

export function NotActivated({ id }: { id: string }) {
  return (
    <Card>
      <EmptyState icon={<SearchX />} title="This link has expired" body="Activations last 24 hours. Activate the deal again to get a new tracking ID." action={<Button href={`/deals/${id}`}>Back to the deal</Button>} />
    </Card>
  );
}

