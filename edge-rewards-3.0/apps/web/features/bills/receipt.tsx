'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { use, useEffect, type ReactNode } from 'react';
import { ArrowRight, Copy, Download, ReceiptIndianRupee as ReceiptIcon, Repeat, Search, Share2 } from 'lucide-react';
import { bills, home, isApiError } from '@edge/api';
import { fmtDate, fmtINR, fmtNum, fmtTime } from '@edge/core';
import { useApi, useInvalidate, useWallet } from '@/lib/api';
import { Badge, Button, Card, Coin, Confetti, Divider, EmptyState, ErrorState, KV, PageHeader, Skeleton, SuccessTick, toast } from '@/components/ui';
import { BillerMark, consumerShort, titleCase, TwoCol } from './shared';
import { cn } from '@/lib/cn';

export function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = useSearchParams().get('new') === '1';
  const { data: r, error, refetch } = useApi(bills.receipt, { params: { id } });
  const { data: w } = useWallet();
  const { data: acc } = useApi(bills.account, { params: { id: r?.accountId ?? '' } }, { enabled: !!r && r.kind === 'bill' });
  const invalidate = useInvalidate();
  useEffect(() => {
    // A payment just happened: refresh everything that shows what's due (Bill Pay, the card page, history, home).
    if (isNew) invalidate(bills.overview, bills.account, bills.cardBills, bills.payments, home.homeFeed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);

  if (error)
    return (
      <>
        <PageHeader back={{ href: '/bills/history', label: 'Payment history' }} eyebrow="Bill Pay" lead="Receipt " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? <EmptyState icon={<Search />} title="We couldn't find this receipt" action={<Button href="/bills/history">All payments</Button>} /> : <ErrorState error={error} onRetry={refetch} />}
        </div>
      </>
    );

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast('Copy failed. Select the number to copy it.');
    }
  };
  const share = async () => {
    if (!r) return;
    const text = `${r.billerName} · ${fmtINR(r.amountInr)} paid on ${fmtDate(r.paidAt)} · BBPS ref ${r.bbpsRef}`;
    if (navigator.share) await navigator.share({ title: 'Bill payment receipt', text }).catch(() => {});
    else copy(text);
  };

  return (
    <>
      <PageHeader
        back={isNew ? { href: '/bills', label: 'Bill Pay' } : { href: '/bills/history', label: 'Payment history' }}
        eyebrow={isNew ? undefined : 'Bill Pay'}
        lead="Payment "
        accent="receipt"
        phoneTitle="Receipt"
        className={cn(isNew && '[&_h1]:sr-only')}
      />
      <div className="container-edge pb-16">
        {!r ? (
          <ReceiptSkeleton />
        ) : (
          <TwoCol
            main={
              <>
                {isNew && (
                  <Card className="flex flex-col items-center px-6 py-8 text-center print:hidden lg:py-10">
                    <Confetti />
                    <SuccessTick size={76} />
                    <p className="mt-5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(r.amountInr)}</p>
                    <h2 className="mt-3 t-h2 title-lead text-balance text-ink">
                      Paid to <span className="title-accent whitespace-nowrap">{r.billerName}</span>
                    </h2>
                    <p className="mt-1.5 t-body text-ink-2">Bharat BillPay confirmed it.</p>
                    {r.earnedPoints > 0 && (
                      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-blush px-4 py-2 t-body-s font-bold text-burgundy">
                        <Coin size={18} /> You earned {fmtNum(r.earnedPoints)} points
                      </p>
                    )}
                  </Card>
                )}
                <Card className="overflow-hidden">
                  <div className="flex items-center gap-3.5 border-b border-line px-5 py-4 lg:px-6">
                    <BillerMark logo={r.logo} icon={r.icon} name={r.billerName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate t-body font-bold text-ink">{r.billerName}</p>
                      <p className="truncate t-body-s text-ink-2">
                        {r.kind === 'card_bill' ? (
                          consumerShort(r.consumer)
                        ) : (
                          <>
                            <span className="lg:hidden">
                              {r.categoryName} · {consumerShort(r.consumer)}
                            </span>
                            <span className="max-lg:hidden">
                              {r.categoryName} · {r.consumer}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <Badge tone="success">{r.status.label}</Badge>
                  </div>
                  {!isNew && (
                    <div className="px-5 py-5 lg:px-6">
                      <p className="t-eyebrow text-ink-3">Amount paid</p>
                      <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(r.amountInr)}</p>
                      <p className="mt-2 t-body-s text-ink-2">
                        {fmtDate(r.paidAt)} at {fmtTime(r.paidAt)}
                        {r.autopay && (
                          <span className="ml-2 inline-flex items-center gap-1 font-semibold text-burgundy">
                            <Repeat className="size-3.5" /> Autopay
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                  <div className={cn('px-5 py-4 lg:px-6', !isNew && 'border-t border-line')}>
                    {isNew && (
                      <>
                        <KV label="Amount paid" value={fmtINR(r.amountInr)} strong className="mt-0 border-t-0 pt-2" />
                        <KV label="Paid on" value={`${fmtDate(r.paidAt)}, ${fmtTime(r.paidAt)}`} />
                      </>
                    )}
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="t-body-s text-ink-3">BBPS reference</span>
                      <span className="flex items-center">
                        <span className="t-num t-body-s font-semibold text-ink">{r.bbpsRef}</span>
                        <button type="button" onClick={() => copy(r.bbpsRef)} className="-mr-3 grid size-11 place-items-center rounded-full text-ink-3 hover:bg-ink/5 hover:text-burgundy" aria-label={`Copy BBPS reference ${r.bbpsRef}`}>
                          <Copy className="size-4" />
                        </button>
                      </span>
                    </div>
                    <KV label="Transaction ID" value={r.txnId} />
                    <KV label="Name on account" value={titleCase(r.customerName)} />
                    {r.period && <KV label={r.kind === 'card_bill' ? 'Statement' : 'Bill period'} value={r.period} />}
                    <Divider className="my-2" />
                    <KV label="Paid with" value={r.via} />
                    {r.paid.points > 0 && <KV label="Points used" value={`${fmtNum(r.paid.points)} pts`} />}
                    {r.paid.inr > 0 && <KV label={`Card •••• ${r.paid.cardLast4 ?? ''}`} value={fmtINR(r.paid.inr)} />}
                    {r.earnedPoints > 0 && <KV label="Points earned" value={`+${fmtNum(r.earnedPoints)} pts`} />}
                    {isNew && w && <KV label="Points balance now" value={`${fmtNum(w.points)} pts`} strong />}
                  </div>
                  <div className="flex flex-wrap gap-2.5 border-t border-line px-5 py-4 print:hidden lg:px-6">
                    <Button variant="secondary" leading={<Download className="size-4" />} onClick={() => window.print()}>
                      Download receipt
                    </Button>
                    <Button variant="ghost" leading={<Share2 className="size-4" />} onClick={share}>
                      Share
                    </Button>
                  </div>
                </Card>
              </>
            }
            rail={
              <Card className="overflow-hidden print:hidden">
                <p className="px-5 pb-2 pt-5 t-h4 text-ink">What’s next</p>
                <div className="divide-y divide-line border-t border-line">
                  {r.kind === 'bill' && acc && acc.mode === 'fetch' && !acc.autopay?.enabled && (
                    <Next href={`/bills/${r.accountId}/autopay`} icon={<Repeat className="size-4" />} title="Turn on autopay" sub={`Pay ${r.billerName} on time, every month`} />
                  )}
                  {r.kind === 'card_bill' ? <Next href="/bills/card" icon={<Coin size={16} />} title="Back to your card bill" sub="See what's still due" /> : <Next href={`/bills/${r.accountId}`} icon={<ReceiptIcon className="size-4" />} title={`${r.billerName} details`} sub="Bill history and autopay" />}
                  <Next href="/bills" icon={<ArrowRight className="size-4" />} title="Pay another bill" sub="See everything due this month" />
                  <Next href="/orders" icon={<ArrowRight className="size-4" />} title="My orders" sub="Every payment and purchase" />
                </div>
              </Card>
            }
          />
        )}
      </div>
    </>
  );
}

function Next({ href, icon, title, sub }: { href: string; icon: ReactNode; title: string; sub: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 px-5 py-3 hover:bg-canvas/60">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-burgundy">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate t-body-s font-bold text-ink">{title}</span>
        <span className="block truncate t-caption text-ink-3">{sub}</span>
      </span>
    </Link>
  );
}

function ReceiptSkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
      <Card className="p-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-[14px]" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="mt-6 h-10 w-36" />
        <div className="mt-6 space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-3.5 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
