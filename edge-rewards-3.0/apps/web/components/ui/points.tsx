'use client';

import NumberFlow from '@number-flow/react';
import { fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';

/** The EDGE points coin (Axis asset). */
export function Coin({ size = 18, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/EdgeRewards3.0/assets/brand/points_coin.webp" alt="" aria-hidden width={size} height={size} className={cn('inline-block shrink-0 select-none', className)} style={{ width: size, height: size }} draggable={false} />
  );
}

/** Animated number with Indian grouping (48,250). Rolls when the value changes.
 *  NumberFlow pads its box for the roll mask, so it sits inside a plain inline-block: the wrapper takes exactly one
 *  normal text line (the parent's line-height) and the digits sit on its baseline. In any row — flex, baseline or
 *  block — it lines up with plain numbers next to it. */
export function AnimatedNumber({ value, className, prefix, suffix }: { value: number; className?: string; prefix?: string; suffix?: string }) {
  return (
    <span className={cn('inline-block t-num', className)}>
      <NumberFlow
        value={value}
        locales="en-IN"
        format={{ maximumFractionDigits: 0 }}
        prefix={prefix}
        suffix={suffix}
        className="my-[-0.25em] align-baseline"
        willChange
      />
    </span>
  );
}

/** Coin + points. `animate` rolls the number on change. */
export function Points({
  value,
  size = 'md',
  unit = true,
  animate,
  className,
  tone = 'ink',
}: {
  value: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  unit?: boolean;
  animate?: boolean;
  className?: string;
  tone?: 'ink' | 'brand' | 'white';
}) {
  const s = { sm: { coin: 14, text: 'text-[14px]' }, md: { coin: 18, text: 'text-[16px]' }, lg: { coin: 22, text: 'text-[22px]' }, xl: { coin: 30, text: 'text-[34px] lg:text-[40px]' } }[size];
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-bold', s.text, tone === 'brand' && 'text-burgundy', tone === 'white' && 'text-white', className)}>
      <Coin size={s.coin} />
      <span className="inline-flex items-baseline gap-1">
        {animate ? <AnimatedNumber value={value} /> : <span className="t-num">{fmtNum(value)}</span>}
        {unit && <span className="text-[max(12px,0.72em)] font-semibold opacity-70">pts</span>}
      </span>
    </span>
  );
}

export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={cn('t-num', className)}>{fmtINR(value)}</span>;
}

/** Price block for cards: points, and the rupee value / "or Points + Pay" line under it. */
export function PriceTag({ points, inr, note = 'or Points + Pay', size = 'md', className }: { points: number; inr?: number; note?: string | null; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <div className={cn('flex flex-col', className)}>
      <Points value={points} size={size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'} />
      {note !== null && <span className="mt-0.5 t-micro text-ink-3">{inr ? `Worth ${fmtINR(inr)} · ${note}` : note}</span>}
    </div>
  );
}
