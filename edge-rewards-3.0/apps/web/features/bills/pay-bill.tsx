'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { CircleCheck, Search } from 'lucide-react';
import { bills, isApiError } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, inrToPoints } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { Badge, Button, Card, Chip, ChipRow, Coin, EmptyState, ErrorState, KV, PageHeader, Skeleton, TextField } from '@/components/ui';
import { BbpsNote, BillerMark, dueText, titleCase, TwoCol } from './shared';

type Detail = NonNullable<ReturnType<typeof useApi<typeof bills.account>>['data']>;

export function PayBill({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sp = useSearchParams();
  const router = useRouter();
  const { data: a, error, refetch } = useApi(bills.account, { params: { id } });
  useEffect(() => {
    if (a?.category === 'credit-card') router.replace(a.href);
  }, [a, router]);

  if (error)
    return (
      <>
        <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Bill Pay" lead="Biller " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? <EmptyState icon={<Search />} title="This biller isn't saved" action={<Button href="/bills">Back to Bill Pay</Button>} /> : <ErrorState error={error} onRetry={refetch} />}
        </div>
      </>
    );
  if (!a || a.category === 'credit-card') return <PaySkeleton />;
  if (a.mode === 'fetch' && !a.bill)
    return (
      <>
        <PageHeader back={{ href: `/bills/${a.id}`, label: a.billerName }} eyebrow="Bill Pay" lead="All " accent="paid" phoneTitle={a.billerName} />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState
              icon={<CircleCheck />}
              title={`Nothing due on ${a.billerName}`}
              body={a.lastPayment ? `You paid ${fmtINR(a.lastPayment.amountInr)} on ${fmtDay(a.lastPayment.paidAt)}.` : 'We will show the next bill as soon as it arrives.'}
              action={
                a.lastPayment ? (
                  <Button href={`/bills/receipts/${a.lastPayment.id}`} variant="secondary">
                    View receipt
                  </Button>
                ) : (
                  <Button href="/bills">Back to Bill Pay</Button>
                )
              }
            />
          </Card>
        </div>
      </>
    );
  const q = Number(sp.get('amount'));
  return <PayBody a={a} initial={a.mode === 'recharge' ? (q >= 100 && q <= 10000 ? q : 500) : a.bill!.amountInr} />;
}

function PayBody({ a, initial }: { a: Detail; initial: number }) {
  const recharge = a.mode === 'recharge';
  const partial = !!a.bill?.partialAllowed;
  const [amount, setAmount] = useState(initial);
  const [custom, setCustom] = useState(recharge && ![500, 1000, 2000].includes(initial) ? String(initial) : '');
  const valid = amount >= 100 && amount <= (recharge ? 10000 : (a.bill?.amountInr ?? 0));
  const draft = useApiMutation(bills.createDraft);
  const title = `${a.billerName} ${recharge ? 'recharge' : 'bill'}`;
  const checkout = useCheckout({
    kind: 'bill',
    title,
    totalPoints: inrToPoints(valid ? amount : initial),
    prepare: async () => (await draft.mutateAsync({ body: { accountId: a.id, amountInr: amount } })).id,
  });
  const earn = checkout.split.inr > 0 ? Math.floor(checkout.split.inr / 200) * 15 : 0;
  const presets = a.category === 'fastag' ? [500, 1000, 2000] : [299, 449, 599];
  const dueBadge = a.bill ? <Badge tone={a.bill.dueInDays < 0 ? 'danger' : a.bill.dueInDays <= 3 ? 'brand' : 'neutral'}>{dueText(a.bill.dueInDays)}</Badge> : null;

  return (
    <>
      <PageHeader back={{ href: `/bills/${a.id}`, label: a.billerName }} eyebrow="Bill Pay" lead="Review " accent="and pay" phoneTitle={recharge ? 'Recharge' : 'Pay bill'} />
      <div className="container-edge pb-[calc(120px+env(safe-area-inset-bottom))] lg:pb-16">
        <TwoCol
          main={
            <>
              <Card className="overflow-hidden">
                <div className="flex items-center gap-3.5 border-b border-line px-5 py-4 lg:px-6">
                  <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate t-body font-bold text-ink">{a.billerName}</p>
                    <p className="truncate t-body-s text-ink-2">{[a.nickname, a.consumer].filter(Boolean).join(' · ')}</p>
                    {a.bill && <div className="mt-1.5 sm:hidden">{dueBadge}</div>}
                  </div>
                  {a.bill && <div className="max-sm:hidden">{dueBadge}</div>}
                </div>
                <div className="px-5 py-5 lg:px-6">
                  <p className="t-eyebrow text-ink-3">{recharge ? 'Recharge amount' : 'Amount due'}</p>
                  <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(valid ? amount : 0)}</p>
                  {recharge && (
                    <div className="mt-5">
                      <ChipRow>
                        {presets.map((p) => (
                          <Chip
                            key={p}
                            selected={amount === p && !custom}
                            onClick={() => {
                              setCustom('');
                              setAmount(p);
                            }}
                          >
                            {fmtINR(p)}
                          </Chip>
                        ))}
                      </ChipRow>
                      <TextField
                        aria-label="Other amount"
                        placeholder="Other amount"
                        inputMode="numeric"
                        leading={<span className="font-semibold">₹</span>}
                        value={custom}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, '').slice(0, 5);
                          setCustom(v);
                          setAmount(Number(v) || 0);
                        }}
                        error={custom && !valid ? 'Recharge between ₹100 and ₹10,000' : undefined}
                        className="mt-3 sm:max-w-[240px]"
                      />
                    </div>
                  )}
                  {partial && a.bill && (
                    <div className="mt-5 flex flex-wrap items-start gap-3">
                      <Chip selected={amount === a.bill.amountInr} onClick={() => setAmount(a.bill!.amountInr)}>
                        Full amount
                      </Chip>
                      <TextField
                        aria-label="Part amount"
                        placeholder="Pay part"
                        inputMode="numeric"
                        leading={<span className="font-semibold">₹</span>}
                        onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '')) || 0)}
                        error={!valid ? `Pay between ₹100 and ${fmtINR(a.bill.amountInr)}` : undefined}
                        className="sm:max-w-[240px]"
                      />
                    </div>
                  )}
                </div>
                <div className="border-t border-line px-5 py-4 lg:px-6">
                  <KV label="Name on account" value={titleCase(a.customerName)} />
                  {a.bill && (
                    <>
                      <KV label="Bill period" value={a.bill.period} />
                      <KV label="Due date" value={fmtDay(a.bill.dueOn)} />
                      <KV label="Bill number" value={a.bill.number} />
                    </>
                  )}
                  {recharge && a.balanceInr !== null && (
                    <>
                      <KV label="Balance now" value={fmtINR(a.balanceInr)} />
                      <KV label="Balance after recharge" value={fmtINR(a.balanceInr + (valid ? amount : 0))} strong />
                    </>
                  )}
                </div>
              </Card>
              <BbpsNote />
            </>
          }
          rail={
            <div className={cn(!valid && 'pointer-events-none opacity-50')}>
              <CheckoutPanel checkout={checkout} summary={{ label: 'Total', sub: title }} note="Secured by Axis Bank on Bharat BillPay. OTP for 50,000+ points or any card payment." />
              {earn > 0 && (
                <p className="mt-4 flex items-center gap-2 rounded-lg bg-white px-4 py-3 t-body-s text-ink-2 ring-1 ring-inset ring-line">
                  <Coin size={16} />
                  <span>
                    The card part earns <b className="t-num font-bold text-ink">{fmtNum(earn)} points</b> on your Burgundy card.
                  </span>
                </p>
              )}
            </div>
          }
        />
      </div>
      {valid && <CheckoutBar checkout={checkout} />}
    </>
  );
}

export function PaySkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-10 w-64" />
      <div className="mt-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-[14px]" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="mt-6 h-11 w-40" />
          <Skeleton className="mt-6 h-24 w-full" />
        </Card>
        <Card className="mt-6 p-5 lg:mt-0">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="mt-4 h-[60px] w-full rounded-full" />
        </Card>
      </div>
    </div>
  );
}
