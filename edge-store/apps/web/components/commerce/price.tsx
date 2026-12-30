'use client';

import { DEFAULT_POINTS_PER_ITEM, emiPlans, fmtINR, fmtNum, pointsToInr, startSplit } from '@edge/core';
import { useWallet } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Coin } from '@/components/ui';

/** The live balance, read only after mount (the header may already have it cached when a page hydrates). */
function useBalance() {
  const { data } = useWallet();
  const mounted = useClientValue(() => true);
  return mounted ? data?.points : undefined;
}

/** How this member would pay a price today, starting from the usual points for each item. Undefined until the balance is known. */
export function useStartSplit(totalPoints: number, units = 1) {
  const balance = useBalance();
  return balance === undefined ? undefined : startSplit(DEFAULT_POINTS_PER_ITEM, totalPoints, balance, units);
}

/**
 * The one price block: the member's points, then the cash figure, which is what tells two prices
 * apart, with the full price small beside or under it. Cards always have the same three lines, so they line up.
 */
export function SplitPrice({ points, usual, unit, align = 'left', size = 'md', className }: { points: number; /** Points it normally costs, when it costs fewer this week */ usual?: number | null; /** After the full price */ unit?: string; align?: 'left' | 'right'; size?: 'md' | 'lg'; className?: string }) {
  const split = useStartSplit(points);
  const pts = split ? split.points : points;
  const cash = split ? split.inr : 0;
  const big = cn('t-num whitespace-nowrap font-bold text-ink', size === 'lg' ? 'text-[24px] leading-8' : 'text-[18px] leading-6');
  // Beside each other on the right of a wide row; one under the other in a narrow card, so a row of cards stays level.
  const row = align === 'right' ? 'flex flex-wrap items-baseline justify-end gap-x-2' : 'flex flex-col items-start';
  const full = <span className="whitespace-nowrap t-micro text-ink-3">{`${cash > 0 && pts === 0 ? `or ${fmtNum(points)} pts` : fmtINR(pointsToInr(points))}${unit ? ` ${unit}` : ''}`}</span>;
  const coinPts = (cls: string, coin: number) => (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Coin size={coin} />
      <span className={cls}>{fmtNum(pts)}</span>
      <span className="text-[12px] font-semibold text-ink-3 max-[359px]:sr-only">pts</span>
    </span>
  );
  return (
    <div className={className}>
      <div className={cn('flex h-5 items-center', align === 'right' && 'justify-end')}>
        {pts > 0 && cash > 0 ? (
          <>
            {coinPts('t-num text-[14px] font-semibold text-ink-2', 15)}
            <span className="ml-1 text-[14px] font-semibold text-ink-3">+</span>
          </>
        ) : (
          <span className="whitespace-nowrap text-[13px] font-semibold text-ink-2">{usual ? `Usually ${fmtNum(usual)} pts` : !split ? '\u00a0' : pts > 0 ? 'No cash needed' : 'On your card'}</span>
        )}
      </div>
      <div className={row}>
        {cash > 0 ? <span className={big}>{fmtINR(cash)}</span> : coinPts(big, size === 'lg' ? 22 : 18)}
        {full}
      </div>
    </div>
  );
}

/** One-line version for lists and search: "10,000 pts + ₹23,234". */
export function SplitPriceInline({ points, units, className }: { points: number; units?: number; className?: string }) {
  const split = useStartSplit(points, units);
  return (
    <span className={cn('t-num whitespace-nowrap', className)}>
      {!split || split.points > 0 ? `${fmtNum(split?.points ?? points)} pts` : ''}
      {split && split.points > 0 && split.inr > 0 ? ' + ' : ''}
      {split && split.inr > 0 ? fmtINR(split.inr) : ''}
    </span>
  );
}

/** The price on a banner. A big cash part reads as its monthly instalment, after the points come off. */
export function BannerPrice({ points, className, subClassName }: { points: number; className?: string; subClassName?: string }) {
  const split = useStartSplit(points);
  const plan = split ? emiPlans(split.inr).at(-1) : undefined;
  if (!plan) return <SplitPriceInline points={points} className={className} />;
  return (
    <span className={className}>
      <span className="t-num whitespace-nowrap">{fmtINR(plan.monthlyInr)} a month</span>
      <span className={cn('block t-micro font-semibold', subClassName)}>
        {split!.points > 0 ? `after ${fmtNum(split!.points)} pts, ` : ''}
        <span className="whitespace-nowrap">{plan.months} months</span>
      </span>
    </span>
  );
}
