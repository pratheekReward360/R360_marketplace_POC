'use client';

import { useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { Copy, Plane } from 'lucide-react';
import { use, useEffect, useRef, useState } from 'react';
import { isApiError, miles } from '@edge/api';
import { fmtDay, fmtNum, fmtTime } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useMounted } from '@/features/deals/kit';
import { AhaOrb, Badge, BrandLogo, Button, Card, Confetti, EmptyState, ErrorState, Icon, ListRow, PageHeader, Skeleton, SuccessTick, Timeline, burstConfetti, toast } from '@/components/ui';

export function TransferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = useSearchParams().get('new') === '1';
  const { data: t, isPending, error, refetch } = useApi(miles.getTransfer, { params: { id } }, { refetchInterval: (q) => (q.state.data && q.state.data.state !== 'credited' ? 2000 : false) });
  const mounted = useMounted();
  const { data: wallet, refetch: refetchWallet } = useWallet();
  const w = mounted ? wallet : undefined;
  const [celebrate, setCelebrate] = useState(false);
  const prev = useRef<string | null>(null);

  useEffect(() => {
    if (!t) return;
    if (prev.current === null && isNew && Date.now() - new Date(t.createdAt).getTime() < 10 * 60_000) setCelebrate(true);
    if (prev.current && prev.current !== 'credited' && t.state === 'credited') {
      burstConfetti();
      toast.success(`${fmtNum(t.partnerMiles)} ${t.partner.unit} credited`, { description: `${t.partner.programme} ${t.memberNumber}` });
    }
    prev.current = t.state;
  }, [t, isNew]);

  useEffect(() => {
    if (celebrate) refetchWallet();
  }, [celebrate, refetchWallet]);

  // Arriving from the OTP step (scrolled down): start the success page at the top, title in view.
  useEffect(() => {
    if (isNew) window.scrollTo({ top: 0 });
  }, [isNew]);

  if (error)
    return (
      <>
        <PageHeader back={{ href: '/miles/transfers', label: 'Transfer history' }} eyebrow="Points/Miles Transfer" lead="Transfer " accent="not found" />
        <div className="container-edge pb-12">
          <Card>
            {isApiError(error) && error.status === 404 ? (
              <EmptyState icon={<Plane />} title="We could not find that transfer" body="It may be from another account. Your transfers are all in your history." action={<Button href="/miles/transfers">Transfer history</Button>} />
            ) : (
              <ErrorState error={error} onRetry={refetch} />
            )}
          </Card>
        </div>
      </>
    );

  if (isPending)
    return (
      <>
        <div className="container-edge pb-6 pt-16 lg:pt-8">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-3 h-10 w-64" />
        </div>
        <div className="container-edge pb-16 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <Skeleton className="h-[520px] rounded-lg" />
          <Skeleton className="hidden h-[300px] rounded-lg lg:block" />
        </div>
      </>
    );

  const credited = t.state === 'credited';
  const doneCount = t.steps.filter((s) => s.at).length;
  const firstTodo = t.steps.findIndex((s) => !s.at);

  return (
    <>
      <Confetti fire={celebrate} />
      <PageHeader
        back={{ href: '/miles/transfers', label: 'Transfer history' }}
        eyebrow="Points/Miles Transfer"
        lead={credited ? 'Miles ' : 'Transfer '}
        accent={credited ? 'credited' : celebrate ? 'submitted' : 'on its way'}
        phoneTitle={credited ? 'Miles credited' : 'Transfer on its way'}
      />
      <div className="container-edge pb-12 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-4 lg:space-y-6">
            <Card className="overflow-hidden">
              <div className="flex flex-col items-center px-5 pb-6 pt-8 text-center lg:flex-row lg:items-center lg:gap-6 lg:px-8 lg:py-8 lg:text-left">
                {celebrate ? <SuccessTick size={72} className="shrink-0" /> : <BrandLogo src={t.partner.logo} name={t.partner.name} size={64} />}
                <div className="min-w-0 lg:flex-1">
                  <p className="mt-4 t-body-s text-ink-2 lg:mt-0">
                    {credited ? 'Credited to' : 'On its way to'} {t.partner.programme} {t.memberNumber}
                  </p>
                  <p className="mt-1 flex flex-col items-center lg:flex-row lg:items-baseline lg:gap-2">
                    <span className="t-stat-xl text-burgundy">{fmtNum(t.partnerMiles)}</span>
                    <span className="t-body font-semibold text-ink-2">{t.partner.unit}</span>
                  </p>
                  <p className="mt-1 t-caption text-ink-3">from {fmtNum(t.miles)} EDGE Miles</p>
                </div>
                {!celebrate && (
                  <Badge tone={t.status.tone} className="mt-3 lg:mt-0">
                    {t.status.label}
                  </Badge>
                )}
              </div>

              <div className="border-t border-line px-5 py-6 lg:px-8 lg:py-7">
                <div className="mb-6 flex items-center justify-between gap-3">
                  <h2 className="t-h4 text-ink">{credited ? 'Status' : 'Live status'}</h2>
                  {!credited && (
                    <span className="inline-flex items-center gap-1.5 t-caption font-bold text-burgundy">
                      <span className="size-2 animate-pulse rounded-full bg-burgundy" aria-hidden /> Updating live
                    </span>
                  )}
                </div>
                {(!credited || celebrate) && (
                  <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-blush-strong" aria-hidden>
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-burgundy to-pink" initial={false} animate={{ width: `${(doneCount / t.steps.length) * 100}%` }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
                  </div>
                )}
                <Timeline
                  items={t.steps.map((s, i) => ({
                    title: s.label,
                    sub: s.at ? (
                      <>
                        {s.note}
                        <span className="block t-caption text-ink-3">
                          {fmtDay(s.at)} · <span className="t-num">{fmtTime(s.at)}</span>
                        </span>
                      </>
                    ) : (
                      s.note
                    ),
                    state: s.at ? 'done' : i === firstTodo ? 'current' : 'todo',
                  }))}
                />
              </div>
            </Card>

            <Card className="p-5 lg:p-8">
              <h2 className="mb-3 t-h4 text-ink lg:mb-5">Details</h2>
              <dl className="divide-y divide-line lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-5 lg:divide-y-0">
                <Detail label="Transfer reference" value={`EM-${t.id.replace(/^tr_/, '')}`} copy />
                <Detail label={`${t.partner.programme} reference`} value={t.partnerRef ?? 'Shown when sent'} copy={!!t.partnerRef} />
                <Detail label="From" value={`${fmtNum(t.miles)} EDGE Miles`} />
                <Detail label="To" value={`${t.partner.programme} ${t.memberNumber}`} />
                <Detail label="Name on account" value={t.nameOnAccount} />
                <Detail label="Submitted" value={t.steps[0]?.at ? `${fmtDay(t.steps[0].at)}, ${fmtTime(t.steps[0].at)}` : '—'} />
              </dl>
            </Card>
          </div>

          <aside className="mt-4 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            <Card className="p-4 lg:p-5">
              <p className="t-eyebrow text-ink-3">EDGE Miles left</p>
              <p className="mt-1 t-stat-l text-ink">{w ? fmtNum(w.miles) : '—'}</p>
              <p className="t-body-s text-ink-2">Worth {w ? fmtNum(w.miles * 2) : '—'} partner miles</p>
              <Button href="/miles" variant="secondary" full className="mt-4">
                Make another transfer
              </Button>
            </Card>
            <Card className="overflow-hidden">
              <p className="px-4 pt-4 t-eyebrow text-ink-3 lg:px-5">What&apos;s next</p>
              <div className="divide-y divide-line">
                <ListRow
                  href={`/aha?q=${encodeURIComponent(`Find award flights with my ${t.partner.programme} ${t.partner.unit}`)}`}
                  leading={<AhaOrb size={40} />}
                  title={t.partner.kind === 'hotel' ? 'Find a reward night with AHA!' : 'Find an award flight with AHA!'}
                  sub={`Make the most of your ${t.partner.unit}`}
                  chevron
                />
                <ListRow href="/miles/transfers" leading={<IconBox name="plane" />} title="Transfer history" sub="Every transfer with live status" chevron />
                <ListRow href="/orders" leading={<IconBox name="receipt" />} title="My orders" sub="Transfers, bookings and vouchers" chevron />
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}

/** Phone: label left, value right. Web: a 2-column grid of label-over-value cells (short eye travel). */
/** Phone: divided label/value rows. Web: label-over-value cells in two columns. References are copyable. */
function Detail({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  return (
    <div className={cn('flex min-h-12 items-center justify-between gap-4 py-2.5 lg:block lg:min-h-0 lg:py-0', copy && 'py-0.5')}>
      <dt className="t-body-s text-ink-2 lg:t-caption lg:text-ink-3">{label}</dt>
      <dd className={cn('flex items-center justify-end gap-0.5 t-num t-body-s text-ink lg:mt-0.5 lg:justify-start lg:t-body lg:font-semibold', copy && 'font-semibold tracking-wider')}>
        {value}
        {copy && (
          <button
            type="button"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={() =>
              navigator.clipboard?.writeText(value).then(
                () => toast.success(`${label} copied`),
                () => toast.error('Could not copy. Long-press to select it.'),
              )
            }
            className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-ink/5 hover:text-burgundy lg:-my-3 lg:mr-0"
          >
            <Copy className="size-4" aria-hidden />
          </button>
        )}
      </dd>
    </div>
  );
}

function IconBox({ name }: { name: string }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy">
      <Icon name={name} className="size-5" />
    </span>
  );
}
