'use client';

import { BadgePercent, Check } from 'lucide-react';
import { useId } from 'react';
import { account } from '@edge/api';
import { cardCashback, EMI_MIN_INR, EMI_RATE, emiPlans, fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { RadioList, Segmented, Skeleton } from '@/components/ui';
import { CardArt } from '@/components/commerce/checkout';

export interface PayWithValue {
  cardId: string;
  /** null = pay in full */
  emi: number | null;
}

/** Which card takes the cash part, what it gives back, and whether to spread it over EMI. */
export function PayWith({ inr, value, onChange }: { inr: number; value: PayWithValue; onChange: (v: PayWithValue) => void }) {
  const { data: cards } = useApi(account.listCards);
  const id = useId();
  const plans = emiPlans(inr);
  const card = cards?.find((c) => c.id === value.cardId);
  const credit = card?.kind === 'credit';
  const plan = plans.find((p) => p.months === value.emi);
  const back = credit ? cardCashback(inr) : 0;
  return (
    <div className="border-t border-line pt-5">
      <p id={id} className="t-eyebrow text-ink-3">
        Cash part on
      </p>
      <RadioList aria-labelledby={id} className="mt-3 divide-y divide-line overflow-hidden rounded-md ring-1 ring-inset ring-line">
        {cards
          ? cards.map((c) => {
              const on = c.id === value.cardId;
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => onChange({ cardId: c.id, emi: c.kind === 'credit' ? value.emi : null })} className={cn('flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left transition', on ? 'bg-blush/60' : 'hover:bg-canvas')}>
                  <CardArt art={c.art} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate t-body-s font-bold text-ink">{c.name.replace('Axis Bank ', '')}</span>
                    <span className="block t-micro text-ink-3">
                      {c.network} •••• {c.last4}
                    </span>
                  </span>
                  <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', on ? 'bg-burgundy text-white' : 'ring-2 ring-inset ring-line-strong')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                </button>
              );
            })
          : [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-none" />)}
      </RadioList>

      {back > 0 && (
        <p className="mt-3 flex items-start gap-2 t-body-s text-ink-2">
          <BadgePercent className="mt-px size-[18px] shrink-0 text-burgundy" />
          <span>
            <span className="font-bold text-ink">{fmtINR(back)} cashback</span> to this card within 30 days of delivery
          </span>
        </p>
      )}

      {credit && plans.length > 0 ? (
        <div className="mt-4">
          <Segmented size="sm" value={plan ? 'emi' : 'full'} onChange={(v) => onChange({ ...value, emi: v === 'emi' ? 6 : null })} options={[{ value: 'full', label: 'Pay in full' }, { value: 'emi', label: 'Pay on EMI' }]} className="w-full" />
          {plan && (
            <>
              <RadioList aria-label="EMI plan" className="mt-3 grid grid-cols-2 gap-2">
                {plans.map((p) => {
                  const on = p.months === plan.months;
                  return (
                    <button key={p.months} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...value, emi: p.months })} className={cn('rounded-md px-3 py-2.5 text-left ring-inset transition', on ? 'bg-blush/50 ring-2 ring-burgundy' : 'ring-1 ring-line hover:ring-line-strong')}>
                      <span className="t-num block text-[15px] font-bold text-ink">
                        {fmtINR(p.monthlyInr)} <span className="text-[12px] font-semibold text-ink-3">a month</span>
                      </span>
                      <span className="block t-micro text-ink-3">for {p.months} months</span>
                    </button>
                  );
                })}
              </RadioList>
              <p className="mt-2.5 t-caption text-ink-3">
                {fmtINR(plan.totalInr)} in all, including {fmtINR(plan.interestInr)} interest at a sample rate of {Math.round(EMI_RATE * 100)}% a year.
              </p>
            </>
          )}
        </div>
      ) : (
        inr >= EMI_MIN_INR && card && <p className="mt-3 t-caption text-ink-3">Pick a credit card to pay on EMI or get cashback.</p>
      )}
    </div>
  );
}
