'use client';

import { BadgePercent, CreditCard } from 'lucide-react';
import { CASHBACK_MIN_INR, CASHBACK_PERCENT, cardCashback, emiPlans, fmtINR, fmtNum, pointsToInr, type Split } from '@edge/core';
import { cn } from '@/lib/cn';
import { AnimatedNumber, Coin } from '@/components/ui';

/** Product page price: what you pay in points and in cash, side by side, with the full price underneath. Follows the slider. */
export function PriceBlock({ total, usual, split, ready }: { total: number; /** Points it normally costs, when it costs fewer this week */ usual?: number | null; split: Split; ready: boolean }) {
  const pts = ready ? split.points : total;
  const cash = ready ? split.inr : 0;
  const mixed = pts > 0 && cash > 0;
  return (
    <div>
      {/* keyed on ready: the first figure appears in place, only the slider makes it roll */}
      <p key={ready ? 'live' : 'wait'} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        {pts > 0 && (
          <span className="inline-flex items-baseline gap-2 whitespace-nowrap">
            <Coin size={28} className="self-center" />
            <AnimatedNumber value={pts} className="text-[30px] font-bold leading-[38px] tracking-[-0.01em] text-ink lg:text-[38px] lg:leading-[46px]" />
            <span className="t-body font-semibold text-ink-3">pts</span>
          </span>
        )}
        {cash > 0 && (
          <span className="inline-flex items-baseline gap-2.5 whitespace-nowrap text-[30px] font-bold leading-[38px] tracking-[-0.01em] text-ink lg:text-[38px] lg:leading-[46px]">
            {mixed && <span className="font-light text-ink-3">+</span>}
            <AnimatedNumber value={cash} prefix="₹" />
          </span>
        )}
      </p>
      <p className="mt-1.5 t-body-s text-ink-2">
        {!mixed && pts > 0 && ready && <span className="font-semibold text-ink">No cash needed · </span>}
        Full price {(mixed || cash === 0) && <span className="t-num font-semibold text-ink">{fmtINR(pointsToInr(total))}</span>}
        {mixed && ' or '}
        {cash > 0 && <span className="t-num">{fmtNum(total)} pts</span>}
        {!!usual && <span> · Usually <span className="t-num">{fmtNum(usual)}</span> pts</span>}
      </p>
    </div>
  );
}

/** What the cash part earns: card cashback and EMI, for the split chosen right now. */
export function CashPartOffers({ inr, className }: { inr: number; className?: string }) {
  if (inr <= 0) return null;
  const back = cardCashback(inr);
  const plans = emiPlans(inr);
  const longest = plans.at(-1);
  const row = 'flex items-start gap-3 t-body-s text-ink-2';
  return (
    <ul className={cn('space-y-3', className)}>
      <li className={row}>
        <BadgePercent className="mt-0.5 size-[18px] shrink-0 text-burgundy" />
        <span>
          {back > 0 ? (
            <>
              <span className="font-bold text-ink">{fmtINR(back)} back</span> on the cash part with an Axis Bank Credit Card
            </>
          ) : (
            <>
              <span className="font-bold text-ink">{CASHBACK_PERCENT}% back</span> on an Axis Bank Credit Card when the cash part is {fmtINR(CASHBACK_MIN_INR)} or more
            </>
          )}
        </span>
      </li>
      {longest && (
        <li className={row}>
          <CreditCard className="mt-0.5 size-[18px] shrink-0 text-burgundy" />
          <span>
            <span className="font-bold text-ink">EMI from {fmtINR(longest.monthlyInr)} a month</span> on the cash part, over {longest.months} months
          </span>
        </li>
      )}
    </ul>
  );
}
