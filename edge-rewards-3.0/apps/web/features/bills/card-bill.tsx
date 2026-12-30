'use client';

/* eslint-disable @next/next/no-img-element */
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Check, CircleCheck, CreditCard } from 'lucide-react';
import { bills } from '@edge/api';
import { fmtDate, fmtDay, fmtDayMonth, fmtINR, fmtNum, inrToPoints, pointsToInr } from '@edge/core';
import { useApi, useApiMutation, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { AhaTip, Badge, Button, Card, Coin, EmptyState, ErrorState, KV, PageHeader, RadioCards, Skeleton, TextField } from '@/components/ui';
import { dueText, TwoCol } from './shared';

type Opt = 'total' | 'points' | 'minimum' | 'custom';

export function CardBillPage() {
  const sp = useSearchParams();
  const { data, error, refetch } = useApi(bills.cardBills);
  const { data: w } = useWallet();
  const [picked, setPicked] = useState<string | null>(sp.get('card'));
  const preAmount = Number(sp.get('amount')) || null;

  const header = (
    <PageHeader
      back={{ href: '/bills', label: 'Bill Pay' }}
      eyebrow="Pay by Rewards"
      lead="Pay your card bill "
      accent="with points"
      phoneTitle="Pay card bill"
      sub="Use EDGE REWARD Points to pay all or part of your Axis Bank credit card bill."
    />
  );
  if (error)
    return (
      <>
        {header}
        <div className="container-edge pb-16">
          <ErrorState error={error} onRetry={refetch} />
        </div>
      </>
    );
  if (!data || !w)
    return (
      <>
        {header}
        <CardBillSkeleton />
      </>
    );
  if (!data.length)
    return (
      <>
        {header}
        <div className="container-edge pb-16">
          <EmptyState icon={<CreditCard />} title="No Axis credit card bills" body="When a statement is generated, you can pay it here with points." action={<Button href="/bills">Back to Bill Pay</Button>} />
        </div>
      </>
    );
  const current = data.find((c) => c.cardId === picked) ?? data.find((c) => c.totalDueInr > 0) ?? data[0]!;
  return (
    <>
      {header}
      <CardBillBody
        key={current.cardId}
        cards={data}
        card={current}
        onPick={setPicked}
        balance={w.points}
        // An amount handed over by AHA! ("Filled in for you: ₹5,000") applies to the card it named.
        preset={preAmount && (!sp.get('card') || sp.get('card') === current.cardId) ? preAmount : null}
      />
    </>
  );
}

function CardBillBody({ cards, card, onPick, balance, preset }: { cards: bills.CardBill[]; card: bills.CardBill; onPick: (id: string) => void; balance: number; preset: number | null }) {
  // Checkout splits in steps of 10 points, so "what points cover" uses the balance rounded down to 10 — no ₹1 leftovers on a card.
  const cover = Math.min(card.totalDueInr, pointsToInr(Math.floor(balance / 10) * 10));
  const coversAll = cover >= card.totalDueInr;
  // A handed-over amount, clamped to what can be paid (₹100 to the total due), picks the matching option or "Other amount".
  const pre = preset && card.totalDueInr >= 100 ? Math.min(card.totalDueInr, Math.max(100, Math.round(preset))) : null;
  const preOpt: Opt | null = pre === null ? null : pre === card.totalDueInr ? 'total' : pre === cover && !coversAll ? 'points' : pre === card.minDueInr ? 'minimum' : 'custom';
  const [opt, setOpt] = useState<Opt>(preOpt ?? (coversAll ? 'total' : cover >= 100 ? 'points' : 'total'));
  const [custom, setCustom] = useState(preOpt === 'custom' ? String(pre) : '');
  const [picking, setPicking] = useState(false);
  const amount = opt === 'total' ? card.totalDueInr : opt === 'points' ? cover : opt === 'minimum' ? card.minDueInr : Number(custom) || 0;
  const valid = amount >= 100 && amount <= card.totalDueInr;
  const draft = useApiMutation(bills.createCardDraft);
  const c = useCheckout({
    kind: 'card_bill',
    title: `${card.name} bill`,
    totalPoints: inrToPoints(valid ? amount : Math.max(100, card.minDueInr)),
    initialShare: 1,
    // A credit card bill can't go on a credit card: any rupee part is paid from the linked savings account (debit card).
    defaultCardId: 'card_debit',
    prepare: async () => (await draft.mutateAsync({ body: { cardId: card.cardId, amountInr: amount } })).id,
  });
  const checkout = c;
  const choose = (o: Opt) => {
    setOpt(o);
    setPicking(true);
    c.setShare(1);
  };
  const due = card.totalDueInr > 0;

  return (
    <div className="container-edge pb-[calc(120px+env(safe-area-inset-bottom))] lg:pb-16">
      <TwoCol
        main={
          <>
            <div className="grid grid-cols-2 gap-3 lg:gap-5">
              {cards.map((x) => (
                <CardArt key={x.cardId} c={x} selected={x.cardId === card.cardId} onClick={() => onPick(x.cardId)} />
              ))}
            </div>

            {!due ? (
              <Card>
                <EmptyState
                  icon={<CircleCheck />}
                  title={`Nothing due on ${card.name}`}
                  body={card.lastPayment ? `You paid ${fmtINR(card.lastPayment.amountInr)} on ${fmtDate(card.lastPayment.paidAt)}. Your next statement comes around ${fmtDay(shift(card.statementOn, 30))}.` : 'Your next statement will show here.'}
                  action={
                    card.lastPayment ? (
                      <Button href={`/bills/receipts/${card.lastPayment.id}`} variant="secondary">
                        View receipt
                      </Button>
                    ) : undefined
                  }
                />
              </Card>
            ) : (
              <>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5 lg:px-6 lg:pt-6">
                    <div>
                      <p className="t-eyebrow text-ink-3">Total due</p>
                      <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(card.totalDueInr)}</p>
                      <p className="mt-2 t-body-s text-ink-2">
                        Due {fmtDay(card.dueOn)}
                        <span className="sm:hidden"> · {dueText(card.dueInDays).replace('Due in', 'in')}</span>
                        <span className="max-sm:hidden"> · statement {fmtDayMonth(card.statementOn)}</span>
                      </p>
                    </div>
                    <Badge tone={card.dueInDays < 0 ? 'danger' : card.dueInDays <= 3 ? 'brand' : 'neutral'} className="max-sm:hidden">
                      {dueText(card.dueInDays)}
                    </Badge>
                  </div>
                  {/* Two money facts, split by one hairline (no spreadsheet cells). */}
                  <div className="mt-5 grid grid-cols-2 divide-x divide-line border-t border-line">
                    <Stat label="Paid so far" value={fmtINR(card.paidInr)} />
                    <Stat label="Minimum due" value={card.minDueInr > 0 ? fmtINR(card.minDueInr) : 'Paid'} />
                  </div>
                  <div className="border-t border-line p-5 lg:p-6">
                  <p className="t-h4 text-ink">How much to pay</p>
                  <p className="mb-4 mt-1 t-body-s text-ink-2">
                    {pre !== null && !picking && (
                      <>
                        Filled in for you: <b className="t-num text-ink">{fmtINR(pre)}</b>.{' '}
                      </>
                    )}
                    You have <b className="t-num text-ink">{fmtNum(balance)}</b> points, worth <b className="t-num text-ink">{fmtINR(pointsToInr(balance))}</b>.
                  </p>
                  <RadioCards
                    value={opt}
                    onChange={choose}
                    options={[
                      { value: 'total' as Opt, label: 'Total due', sub: coversAll ? 'Clear the bill with points' : 'Points first, the rest from your savings account', aside: <Amt inr={card.totalDueInr} /> },
                      ...(!coversAll && cover >= 100 ? [{ value: 'points' as Opt, label: 'Points cover', sub: `Best use · all ${fmtNum(inrToPoints(cover))} points, nothing else to pay now`, aside: <Amt inr={cover} /> }] : []),
                      ...(card.minDueInr > 0 ? [{ value: 'minimum' as Opt, label: 'Minimum due', sub: 'Avoid a late fee. Interest applies on the rest.', aside: <Amt inr={card.minDueInr} /> }] : []),
                      { value: 'custom' as Opt, label: 'Other amount', sub: `Anything from ₹100 to ${fmtINR(card.totalDueInr)}` },
                    ]}
                  />
                  {opt === 'custom' && (
                    <TextField
                      autoFocus={picking}
                      aria-label="Amount to pay"
                      placeholder="Enter amount"
                      inputMode="numeric"
                      leading={<span className="font-semibold">₹</span>}
                      value={custom ? fmtNum(Number(custom)) : ''}
                      onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 7))}
                      error={custom && !valid ? `Enter ₹100 to ${fmtINR(card.totalDueInr)}` : undefined}
                      hint={valid ? `${fmtNum(inrToPoints(amount))} points at full value` : undefined}
                      className="mt-4 sm:max-w-[280px]"
                    />
                  )}
                  </div>
                </Card>
                {!coversAll && opt !== 'points' && (pre === null || picking) && (
                  <AhaTip action={{ label: 'Use points', onClick: () => choose('points') }}>
                    Pay <b className="t-num">{fmtINR(cover)}</b> with points now and keep the rest of your cash. Pay the remaining {fmtINR(card.totalDueInr - cover)} before {fmtDay(card.dueOn)}.
                  </AhaTip>
                )}
              </>
            )}
          </>
        }
        rail={
          due ? (
            <div className={cn(!valid && 'pointer-events-none opacity-50')}>
              <CheckoutPanel checkout={checkout} summary={{ label: 'Total', sub: `Card\u00a0••••\u00a0${card.last4}` }} note="Secured by Axis Bank. OTP needed for 50,000+ points." />
              {checkout.split.inr > 0 && (
                <p className="mt-4 rounded-lg bg-white px-4 py-3 t-body-s text-ink-2 ring-1 ring-inset ring-line">
                  The rupee part, <b className="t-num text-ink">{fmtINR(checkout.split.inr)}</b>, comes from your savings account through your Burgundy Debit Card •••• 1043.
                </p>
              )}
            </div>
          ) : (
            <Card className="p-5">
              <p className="t-h4 text-ink">Other bills</p>
              <p className="mt-1 t-body-s text-ink-2">Use points on electricity, mobile, broadband and more.</p>
              <Button href="/bills" variant="secondary" full className="mt-4">
                Back to Bill Pay
              </Button>
            </Card>
          )
        }
      />
      {due && valid && <CheckoutBar checkout={checkout} />}
    </div>
  );
}

function shift(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString();
}

function Amt({ inr }: { inr: number }) {
  return (
    <span className="block">
      <span className="block t-num t-body font-bold text-ink">{fmtINR(inr)}</span>
      <span className="flex items-center justify-end gap-1 t-micro text-ink-3">
        <Coin size={12} /> {fmtNum(inrToPoints(inr))}
      </span>
    </span>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('px-5 py-3.5 lg:px-6', className)}>
      <p className="t-caption text-ink-3">{label}</p>
      <p className="t-num t-body font-bold text-ink">{value}</p>
    </div>
  );
}

const ART: Record<bills.CardBill['art'], string> = {
  burgundy: 'radial-gradient(120% 140% at 0% 0%, #b81a5e 0%, #8e1449 38%, #5b0b2f 72%, #3a061d 100%)',
  magnus: 'radial-gradient(120% 140% at 0% 0%, #4a4d57 0%, #2a2c33 50%, #121318 100%)',
  atlas: 'radial-gradient(120% 140% at 0% 0%, #4a4d57 0%, #2a2c33 50%, #121318 100%)',
  select: 'radial-gradient(120% 140% at 0% 0%, #6e0f38 0%, #4a0a26 60%, #2a0516 100%)',
  debit: 'radial-gradient(120% 140% at 0% 0%, #6e7380 0%, #4a4d57 60%, #2a2c33 100%)',
};

function CardArt({ c, selected, onClick }: { c: bills.CardBill; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn('group relative block w-full text-left outline-none transition active:scale-[.98]', selected ? '' : 'opacity-80 hover:opacity-100')}
    >
      <span
        className={cn('relative flex aspect-[1.586] w-full flex-col overflow-hidden rounded-[14px] p-3 text-white shadow-raised lg:p-5', selected && 'ring-2 ring-burgundy')}
        style={{ background: ART[c.art] }}
      >
        <span className="flex items-start justify-between">
          <img src="/EdgeRewards3.0/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-3.5 max-xs:h-3 lg:h-6" />
          <span className="t-micro font-black italic tracking-[0.16em] max-xs:tracking-normal text-white/90 lg:t-body-s">{c.name.replace(' Credit Card', '').toUpperCase()}</span>
        </span>
        <span className="mt-auto">
          <span className="block t-num t-micro tracking-[0.12em] text-white/80 lg:t-body-s">•••• {c.last4}</span>
          <span className="mt-0.5 block t-num t-body-s font-bold lg:t-h3">{c.totalDueInr > 0 ? `${fmtINR(c.totalDueInr)} due` : 'Paid'}</span>
        </span>
        {selected && (
          <span className="absolute bottom-3 right-3 grid size-6 place-items-center rounded-full bg-white text-burgundy shadow-card lg:bottom-5 lg:right-5 lg:size-7">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-2 block truncate t-caption font-semibold text-ink-2">
        {c.name} · {c.network}
      </span>
    </button>
  );
}

function CardBillSkeleton() {
  return (
    <div className="container-edge pb-16">
      <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:max-w-[600px] lg:gap-5">
            <Skeleton className="aspect-[1.586] w-full rounded-[14px]" />
            <Skeleton className="aspect-[1.586] w-full rounded-[14px]" />
          </div>
          <Card className="p-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-11 w-44" />
          </Card>
        </div>
        <Card className="mt-6 p-5 lg:mt-0">
          <Skeleton className="h-36 w-full" />
        </Card>
      </div>
    </div>
  );
}

