'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarClock, CheckCircle2, ChevronRight, Gift, Globe, Hand, QrCode, RotateCcw, SearchX, Store } from 'lucide-react';
import { isApiError, vouchers } from '@edge/api';
import { fmtDate, fmtDayMonth, fmtINR } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, burstConfetti, Button, Card, EmptyState, ErrorState, KV, PageHeader, ScratchCard, Skeleton, Tabs, toast } from '@/components/ui';
import { BrandCardArt } from './art';
import { CodeActions, CodePanel, InStoreCode } from './code-parts';
import { statusBadge } from './order-page';
import { useBrand } from './use-brand';
import { artAmount, artLabel } from './wallet-page';

type Code = vouchers.VoucherCode;

export function CodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useApi(vouchers.getCode, { params: { id } });
  const c = q.data;

  if (q.error) {
    const missing = isApiError(q.error) && q.error.status === 404;
    return (
      <>
        <PageHeader back={{ href: '/vouchers/wallet', label: 'My vouchers' }} eyebrow="My vouchers" lead="Voucher " accent="code" />
        {missing ? <EmptyState icon={<SearchX />} title="We couldn’t find that voucher" body="It may have been removed. Everything you own is in My vouchers." action={<Button href="/vouchers/wallet">Open My vouchers</Button>} /> : <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      </>
    );
  }
  if (!c) return <CodeSkeleton />;
  return <CodeView c={c} />;
}

function CodeView({ c }: { c: Code }) {
  const { data: b } = useBrand(c.brand.id);
  const [revealed, setRevealed] = useState(c.revealed);
  const reveal = useApiMutation(vouchers.revealCode, { invalidates: [vouchers.listWallet] });
  const mark = useApiMutation(vouchers.markUsed, { invalidates: [vouchers.listWallet, vouchers.getCode, vouchers.getHome], onError: (e) => toast.error(e.message) });
  const sent = c.source === 'gift_sent';
  const active = c.status === 'active';
  const badge = statusBadge(c);
  const instore = c.brand.mode !== 'online';

  const setUsed = (used: boolean) =>
    mark.mutate(
      { params: { id: c.id }, body: { used } },
      {
        onSuccess: () =>
          toast.success(used ? 'Marked as used' : 'Moved back to Active', used ? { action: { label: 'Undo', onClick: () => setUsed(false) } } : undefined),
      },
    );

  const panel = revealed ? (
    <CodePanel code={c} />
  ) : (
    <ScratchCard
      className="flex-1 rounded-none"
      hint={c.source === 'gift_received' ? `Scratch to open ${c.gift?.fromName}’s gift` : 'Scratch to reveal your code'}
      onReveal={() => {
        setRevealed(true);
        reveal.mutate({ params: { id: c.id } });
        burstConfetti();
      }}
    >
      <CodePanel code={c} />
    </ScratchCard>
  );

  const codeCard = (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <h2 className="t-h4 text-ink">{sent ? `${c.gift?.recipientName.split(' ')[0]}’s code` : 'Your code'}</h2>
        {sent && <span className="t-caption text-ink-3">A copy for you</span>}
      </div>
      <div className="flex flex-1 flex-col justify-center">{panel}</div>
      {revealed ? (
        <div className="border-t border-line px-5 py-3.5">
          <CodeActions code={c} showStore={false} />
        </div>
      ) : (
        <p className="flex items-center gap-2 border-t border-line px-5 py-3.5 t-body-s text-ink-2">
          <Hand className="size-4 shrink-0 text-burgundy" /> Scratch the card, or tap Reveal, to see your code.
        </p>
      )}
    </Card>
  );

  const inStore = instore && active && !sent && (
    <Card className="p-5">
      <h2 className="t-h4 text-ink">Use it in store</h2>
      <p className="mt-1 t-body-s text-ink-2">Show this at the counter{b?.redeem.instore ? ` — works at ${b.redeem.instore.label}` : ''}.</p>
      {revealed ? (
        <InStoreCode className="mt-4" code={c} />
      ) : (
        <div className="mt-4 flex flex-col items-center rounded-lg bg-blush/60 px-5 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-[18px] bg-white text-burgundy shadow-card">
            <QrCode className="size-7" strokeWidth={2} />
          </span>
          <p className="mt-3 t-body-s font-bold text-ink">Your QR code appears here</p>
          <p className="mt-0.5 t-caption text-ink-2">Scratch your card first, then show it at the counter.</p>
        </div>
      )}
    </Card>
  );

  const message = c.gift && c.source === 'gift_received' && c.gift.message && (
    <div className="flex gap-3 rounded-lg bg-lavender px-4 py-3.5">
      <Gift className="mt-0.5 size-5 shrink-0 text-burgundy" />
      <div>
        <p className="t-body-s text-ink">“{c.gift.message}”</p>
        <p className="mt-1 t-caption font-bold text-ink-2">— {c.gift.fromName}</p>
      </div>
    </div>
  );

  const where = (
    <Card className="flex-1 p-4 lg:p-5">
      <p className="t-eyebrow text-ink-3">Where it works</p>
      <ul className="mt-2.5 space-y-2 t-body-s text-ink-2">
        {b?.redeem.online && (
          <li className="flex items-start gap-2.5">
            <Globe className="mt-0.5 size-4 shrink-0 text-burgundy" /> {b.redeem.online.label}
          </li>
        )}
        {b?.redeem.instore && (
          <li className="flex items-start gap-2.5">
            <Store className="mt-0.5 size-4 shrink-0 text-burgundy" /> {b.redeem.instore.label}
          </li>
        )}
        <li className="flex items-start gap-2.5">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-burgundy" /> {c.status === 'expired' ? 'Expired on' : 'Valid till'} {fmtDate(c.expiresOn)}
        </li>
      </ul>
    </Card>
  );

  const details = (
    <Card className="p-5">
      <p className="mb-1 t-eyebrow text-ink-3">Details</p>
      {!sent && <KV label="Balance" value={fmtINR(c.balanceInr)} />}
      <KV label="Value" value={fmtINR(c.inr)} />
      <KV label="Issued" value={fmtDate(c.issuedAt)} />
      <KV label={c.status === 'expired' ? 'Expired' : 'Valid till'} value={<span className={cn(c.status === 'expired' && 'text-ink-3')}>{fmtDate(c.expiresOn)}</span>} />
      {c.usedAt && <KV label="Used" value={fmtDate(c.usedAt)} />}
      {c.source === 'gift_received' && <KV label="Gift from" value={c.gift?.fromName} />}
      {c.orderId && (
        <Link href={`/vouchers/orders/${c.orderId}`} transitionTypes={['nav-forward']} className="-mx-5 -mb-5 mt-3 flex min-h-14 items-center justify-between gap-3 border-t border-line px-5 text-left transition-colors hover:bg-canvas/70 active:bg-canvas">
          <span className="t-body-s font-bold text-ink">
            View order <span className="font-normal text-ink-3">· {c.orderId.replace('vo_', '')}</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}
    </Card>
  );

  const status = !sent && c.status !== 'expired' ? (
    <Card className="p-5">
      {active ? (
        <>
          <h2 className="t-h4 text-ink">Done with it?</h2>
          <p className="mt-1 t-body-s text-ink-2">Mark it as used so it moves out of Active. You can undo this.</p>
          <Button full variant="secondary" className="mt-4" leading={<CheckCircle2 className="size-[18px]" />} loading={mark.isPending} onClick={() => setUsed(true)}>
            Mark as used
          </Button>
        </>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <h2 className="t-h4 text-ink">Marked as used</h2>
          <p className="mt-1 t-body-s text-ink-2">{c.usedAt ? `On ${fmtDate(c.usedAt)}.` : ''} Still has a balance? Move it back.</p>
          <Button full variant="secondary" className="mt-4" leading={<RotateCcw className="size-[18px]" />} loading={mark.isPending} onClick={() => setUsed(false)}>
            Move back to Active
          </Button>
        </motion.div>
      )}
    </Card>
  ) : sent && c.orderId ? (
    <Card className="p-5">
      <h2 className="t-h4 text-ink">Gift status</h2>
      <p className="mt-1 t-body-s text-ink-2">
        {c.gift?.state === 'scheduled' ? `Goes out on ${fmtDate(c.gift.sendOn!)} at 9:00 AM to ${c.gift.to}.` : `Delivered to ${c.gift?.to}. We’ll tell you when it’s opened.`}
      </p>
      <Button full variant="secondary" className="mt-4" href={`/vouchers/orders/${c.orderId}`}>
        View gift order
      </Button>
    </Card>
  ) : null;

  return (
    <>
      <PageHeader
        back={{ href: '/vouchers/wallet', label: 'My vouchers' }}
        eyebrow="My vouchers"
        lead={`${c.brand.name} `}
        accent={sent ? 'gift' : 'e-voucher'}
        phoneTitle={`${c.brand.name} e-voucher`}
        sub={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone={badge.tone}>{badge.label}</Badge>
            {sent ? `Sent to ${c.gift?.recipientName}` : `Balance ${fmtINR(c.balanceInr)} of ${fmtINR(c.inr)}`}
          </span>
        }
      />
      <div className="container-edge pb-16">
        {/* Phone order: art + code → in store → message → details → status → how to use. Web: two columns. */}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-10">
          <div className="contents lg:block lg:space-y-5">
            {/* art + code: top-aligned, both columns end on one line (md+) */}
            <div className="order-1 grid gap-5 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:max-xl:grid-cols-2">
              <div className="flex flex-col gap-4">
                <div className={cn('mx-auto w-full max-w-[340px] md:max-w-none', !active && !sent && 'opacity-60 grayscale')}>
                  <BrandCardArt brand={c.brand} amount={artAmount(c)} label={artLabel(c)} />
                </div>
                <div className="flex flex-1 flex-col max-md:hidden">{message ? <div className="flex-1 [&>div]:h-full">{message}</div> : where}</div>
              </div>
              {codeCard}
            </div>
            {message && <div className="order-3 md:hidden">{message}</div>}
            {c.status === 'expired' && (
              <AhaTip className="order-3" action={{ label: 'Browse', href: `/vouchers/${c.brand.id}` }}>
                This voucher expired on {fmtDayMonth(c.expiresOn)}. Next time we’ll remind you a week before.
              </AhaTip>
            )}
            <div className="order-4">{details}</div>
            {b && b.howToUse.length > 0 && (
              <div className="order-6">
                <HowToUseCompact b={b} />
              </div>
            )}
          </div>
          <div className="contents lg:sticky lg:top-[136px] lg:block lg:space-y-4">
            {inStore && <div className="order-2">{inStore}</div>}
            {status && <div className="order-5">{status}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

function HowToUseCompact({ b }: { b: vouchers.VoucherBrandDetail }) {
  const [mode, setMode] = useState(b.howToUse[0]!.mode);
  const cur = b.howToUse.find((h) => h.mode === mode) ?? b.howToUse[0]!;
  return (
    <Card className="p-5">
      <h2 className="t-h4 text-ink">How to use</h2>
      {b.howToUse.length > 1 && (
        <Tabs
          className="mt-1"
          value={mode}
          onChange={setMode}
          tabs={[
            { value: 'online', label: 'Online' },
            { value: 'instore', label: 'In-store' },
          ]}
        />
      )}
      <ol className="mt-4 space-y-3">
        {cur.steps.map((s, i) => (
          <li key={s} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blush text-[12px] font-bold text-burgundy">{i + 1}</span>
            <span className="t-body-s text-ink">{s}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function CodeSkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <Skeleton className="aspect-[1.586] w-full max-w-[360px] rounded-xl" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
        <Skeleton className="h-80 rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
