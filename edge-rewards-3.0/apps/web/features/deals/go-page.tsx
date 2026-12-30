'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, ExternalLink, Info } from 'lucide-react';
import { use, useEffect, useState } from 'react';
import { deals, isApiError } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, fmtTime } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, ChipRow, Coin, ErrorState, PageHeader, Sheet, Skeleton, toast } from '@/components/ui';
import { NotActivated } from './deal-page';
import { DealLogo, nb } from './kit';

const PHASES = ['Activating your deal', 'Adding your tracking ID', 'Ready to shop'];

export function GoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const a = useSearchParams().get('a');
  const { data, isPending, error, refetch } = useApi(deals.getActivation, { params: { id: a ?? '' } }, { enabled: !!a });
  const { data: deal } = useApi(deals.getDeal, { params: { id } });
  const expired = !a || (!!error && isApiError(error) && error.status === 404);
  const brand = data?.deal.brand.name ?? deal?.brand.name;

  return (
    <>
      <PageHeader
        back={{ href: `/deals/${id}`, label: brand ? `${brand} deal` : 'Back to the deal' }}
        eyebrow="Grab Deals"
        lead={expired ? 'Link ' : 'Taking you to '}
        accent={expired ? 'expired' : (brand ?? '\u00a0')}
        phoneTitle={expired ? 'Link expired' : brand ? `Taking you to ${brand}` : 'Grab Deals'}
      />
      <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
        <div>
          {expired ? (
            <NotActivated id={id} />
          ) : error ? (
            <Card>
              <ErrorState error={error} onRetry={refetch} />
            </Card>
          ) : isPending ? (
            <GoSkeleton />
          ) : (
            <Handoff a={data} />
          )}
        </div>
      </div>
    </>
  );
}

function Handoff({ a }: { a: deals.Activation }) {
  const router = useRouter();
  const [phase, setPhase] = useState(0);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(4999);
  const brand = a.deal.brand.name;
  const ready = phase >= PHASES.length - 1;

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 900);
    const t2 = setTimeout(() => setPhase(2), 2000);
    return () => (clearTimeout(t1), clearTimeout(t2));
  }, []);

  const buy = useApiMutation(deals.simulatePurchase, {
    invalidates: [deals.tracker, deals.getHome],
    onSuccess: (t) => {
      setOpen(false);
      toast.success(`${brand} purchase tracked`, { description: `${t.reward === 'points' ? `${fmtNum(t.earn.points)} points` : `${fmtINR(t.earn.inr)} cashback`} on the way.` });
      router.push(`/deals/tracker?new=${t.id}`, { transitionTypes: ['nav-forward'] } as never);
    },
    onError: (e) => toast.error(e.message),
  });

  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`${what} copied`),
      () => toast.error('Could not copy. Long-press to select it.'),
    );
  };

  const isDiscount = a.reward === 'discount';

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      <Card className="overflow-hidden">
        {/* The hand-off moment */}
        <div className="relative overflow-hidden bg-[linear-gradient(125deg,#4A0A26_0%,#6E0F38_45%,#97144D_100%)] px-5 pb-7 pt-8 text-white lg:px-10 lg:pb-9 lg:pt-10">
          <div className="flex items-center justify-center gap-3 lg:gap-5">
            <span className="grid size-[78px] place-items-center rounded-[26%] bg-white shadow-raised lg:size-[94px]">
              <Coin size={44} />
            </span>
            <Dots ready={ready} />
            <DealLogo src={a.deal.brand.logo} name={brand} size="lg" framed className="shadow-raised" />
          </div>
          <div className="mt-6 text-center" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.p key={phase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="t-h4 text-white">
                {ready ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-white text-success">
                      <Check className="size-4" strokeWidth={3} aria-hidden />
                    </span>
                    Deal activated
                  </span>
                ) : (
                  `${PHASES[phase]}…`
                )}
              </motion.p>
            </AnimatePresence>
            <p className="mt-1 min-h-5 text-balance t-body-s text-white/75">{ready ? 'Shop within 24 hours with your Axis card.' : 'This takes a second.'}</p>
          </div>
          <div className="mx-auto mt-5 h-1.5 max-w-[360px] overflow-hidden rounded-full bg-white/15">
            <motion.div className="h-full rounded-full bg-white" initial={{ width: '6%' }} animate={{ width: ready ? '100%' : phase === 1 ? '68%' : '34%' }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
          </div>
        </div>

        {a.code && (
          <div className="mx-5 mt-5 flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-burgundy/40 bg-blush/40 px-5 py-5 text-center sm:mx-8 sm:mt-7 sm:flex-row sm:justify-between sm:text-left">
            <div>
              <p className="t-eyebrow text-ink-3">Coupon code</p>
              <p className="mt-1 t-stat-l tracking-[0.12em] text-burgundy">{a.code}</p>
              <p className="mt-1 t-caption text-ink-2">Use it at {nb(brand)} checkout</p>
            </div>
            <Button variant="secondary" leading={<Copy className="size-4" aria-hidden />} onClick={() => copy(a.code!, 'Code')}>
              Copy code
            </Button>
          </div>
        )}
        <dl className="grid divide-y divide-line px-5 py-2 sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0 sm:px-8 sm:py-7 sm:[&>div]:py-0 lg:gap-y-6">
          <Fact label="Tracking ID">
            <button type="button" onClick={() => copy(a.trackingId, 'Tracking ID')} className="tap-target inline-flex items-center gap-1.5 hover:text-burgundy">
              <span className="t-num">{a.trackingId}</span>
              <Copy className="size-4 text-ink-3" aria-hidden />
              <span className="sr-only">Copy tracking ID</span>
            </button>
          </Fact>
          <Fact label="Your reward">
            <span className="text-burgundy">{a.rewardLabel}</span>
          </Fact>
          <Fact label="Pay with" sub="or any Axis Bank card">
            {a.card.name.replace('Axis Bank ', '')} •••• {a.card.last4}
          </Fact>
          <Fact label="Valid until">
            <span className="t-num">
              {fmtDay(a.validUntil)}, {fmtTime(a.validUntil)}
            </span>
          </Fact>
        </dl>
      </Card>

      <aside className="space-y-4 lg:sticky lg:top-[136px]">
        <Card className="p-5 lg:p-6">
          <h2 className="t-h4 text-ink">So your reward tracks</h2>
          <ul className="mt-4 space-y-3.5">
            {[
              isDiscount ? `Apply ${a.code ?? 'the offer'} before you pay` : 'Finish in this browser, within 24 hours',
              'Pay with your Axis Bank Credit or Debit Card',
              'Don’t use other coupon or cashback sites',
              isDiscount ? 'Keep the invoice for your records' : 'Keep the order through the return window',
            ].map((t) => (
              <li key={t} className="flex gap-3 t-body-s text-ink-2">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 max-lg:hidden">
            <Button size="lg" full disabled={!ready} onClick={() => setOpen(true)} trailing={<ExternalLink className="size-4" aria-hidden />}>
              Continue to {brand}
            </Button>
          </div>
          {!isDiscount && <p className="mt-5 border-t border-line pt-4 t-caption text-ink-3">Your purchase shows in the Deal tracker within 72 hours.</p>}
        </Card>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <Button size="lg" full disabled={!ready} onClick={() => setOpen(true)} trailing={<ExternalLink className="size-4" aria-hidden />}>
          Continue to {brand}
        </Button>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={`This would open ${brand}`}
        description={
          <>
            In the live app, {brand} opens in a new tab with your tracking ID <span className="whitespace-nowrap t-num font-semibold text-ink">{a.trackingId}</span>. This demo stays here.
          </>
        }
        footer={
          isDiscount ? (
            <Button full size="lg" onClick={() => setOpen(false)}>
              Got it
            </Button>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button size="lg" className="sm:flex-1" loading={buy.isPending} onClick={() => buy.mutate({ params: { id: a.id }, body: { amountInr: amount } })}>
                Add a demo purchase
              </Button>
              <Button size="lg" variant="ghost" className="sm:flex-1" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          )
        }
      >
        <div className="flex items-start gap-3 rounded-lg bg-lavender p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-burgundy" aria-hidden />
          <p className="t-body-s text-ink">
            {isDiscount
              ? `Your code ${a.code ?? ''} works at ${brand} checkout when you pay with an Axis Bank card.`
              : `Want to see tracking work? Add a demo ${brand} order. It shows up in your Deal tracker as Tracked, with the ${a.reward === 'points' ? 'points' : 'cashback'} it will earn.`}
          </p>
        </div>
        {!isDiscount && (
          <>
            <p className="mt-5 t-body-s font-semibold text-ink-2">Order value</p>
            <ChipRow className="mt-2">
              {[1999, 4999, 9999, 24999].map((v) => (
                <Chip key={v} selected={amount === v} onClick={() => setAmount(v)}>
                  {fmtINR(v)}
                </Chip>
              ))}
            </ChipRow>
          </>
        )}
      </Sheet>
    </div>
  );
}

/** Same shape as the loaded page: wine hero, four facts, checklist rail — so nothing jumps when it fills. */
export function GoSkeleton({ withHeader }: { withHeader?: boolean }) {
  if (withHeader)
    return (
      <>
        {/* Same footprint as PageHeader: phone app bar + eyebrow + title; web back link + eyebrow + title */}
        <div className="h-14 lg:hidden" />
        <div className="container-edge pb-5 pt-1 lg:pb-8 lg:pt-8">
          <Skeleton className="mb-4 hidden h-4 w-28 lg:block" />
          <Skeleton className="mb-2 h-3 w-24" />
          <Skeleton className="h-9 w-72 lg:h-12 lg:w-96" />
        </div>
        <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
          <GoSkeleton />
        </div>
      </>
    );
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      <div className="overflow-hidden rounded-lg border border-line bg-white">
        <div className="h-[238px] bg-[linear-gradient(125deg,#4A0A26_0%,#6E0F38_45%,#97144D_100%)] lg:h-[270px]" />
        <div className="grid gap-5 px-5 py-5 sm:grid-cols-2 sm:gap-x-8 sm:px-8 sm:py-7 lg:gap-y-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-40" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-[352px] rounded-lg max-lg:hidden" />
    </div>
  );
}

function Fact({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 py-3 sm:block sm:min-h-0">
      <dt className="t-body-s text-ink-2 sm:t-caption sm:text-ink-3">{label}</dt>
      <dd className="text-right t-body-s font-bold text-ink sm:mt-1 sm:text-left sm:t-body">
        {children}
        {sub && <span className="block t-caption font-normal text-ink-3">{sub}</span>}
      </dd>
    </div>
  );
}

/** Five dots that travel from EDGE to the partner, then settle. */
function Dots({ ready }: { ready: boolean }) {
  return (
    <div className="flex items-center gap-1.5 lg:gap-2" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <motion.span
          key={i}
          className={cn('size-2 rounded-full bg-white lg:size-2.5')}
          animate={ready ? { opacity: 1, scale: 1 } : { opacity: [0.25, 1, 0.25], scale: [0.8, 1.15, 0.8] }}
          transition={ready ? { duration: 0.3, delay: i * 0.05 } : { duration: 1, repeat: Infinity, delay: i * 0.14, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

