'use client';

import { fmtINR, fmtNum, pointsToInr, splitPay, type Split } from '@edge/core';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Chip, Coin, Slider } from '@/components/ui';

/**
 * Pay your way: choose how much of the price to pay with points; the rest goes on the card.
 * Controlled by `share` (0..1 of the price in points). Clamps to the balance.
 */
export function PayYourWay({ totalPoints, balance, share, onShare, className, compact, bare, head }: { totalPoints: number; balance: number; share: number; onShare: (s: number) => void; className?: string; compact?: boolean; /** No box — for use inside a Card */ bare?: boolean; /** Shown at the top of the same card (the order total), above a hairline */ head?: ReactNode }) {
  const split: Split = splitPay(totalPoints, balance, share);
  const maxShare = Math.min(1, balance / Math.max(1, totalPoints));
  const pct = Math.round(split.share * 100);
  // "Max points" replaces "All points" when the balance can't cover the whole price.
  const presets = [
    { label: 'All points', share: 1, disabled: maxShare < 1 },
    { label: 'Max points', share: maxShare, disabled: maxShare >= 1 || maxShare <= 0 },
    { label: 'Half', share: 0.5, disabled: maxShare < 0.5 || Math.abs(maxShare - 0.5) < 0.02 },
    { label: 'All card', share: 0, disabled: false },
  ];
  return (
    <div className={cn(!bare && 'rounded-lg bg-white p-4 ring-1 ring-inset ring-line lg:p-5', className)}>
      {head && <div className="mb-4 border-b border-line pb-4">{head}</div>}
      <div className="flex items-center justify-between">
        <p className="t-eyebrow text-ink-3">Pay your way</p>
        {/* the chosen preset is already lit below; the % shows only for a custom split */}
        {!presets.some((p) => !p.disabled && Math.abs(split.share - p.share) < 0.005) && <p className="t-caption font-bold text-burgundy">{pct}% with points</p>}
      </div>
      <div className="mt-3 grid grid-cols-2 items-end divide-x divide-line">
        <div className="pr-3">
          <p className="t-micro text-ink-3">Points</p>
          <p className="flex items-center gap-1.5 text-[22px] font-bold text-burgundy">
            <Coin size={20} />
            <span className="t-num">{fmtNum(split.points)}</span>
          </p>
        </div>
        <div className="pl-3 text-right">
          <p className="t-micro text-ink-3">On your card</p>
          <p className="t-num text-[22px] font-bold text-ink">{fmtINR(split.inr)}</p>
        </div>
      </div>
      <Slider className="mt-3" label="Share paid with points" value={Math.round(split.share * 100)} max={100} limit={Math.floor(maxShare * 100)} onChange={(v) => onShare(v / 100)} />
      {!compact && presets.filter((p) => !p.disabled).length >= 2 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {presets
            .filter((p) => !p.disabled)
            .map((p) => (
              <Chip key={p.label} selected={Math.abs(split.share - p.share) < 0.005} onClick={() => onShare(p.share)}>
                {p.label}
              </Chip>
            ))}
        </div>
      )}
      <p className="mt-3 t-caption text-ink-3">
        Balance {fmtNum(balance)} pts · {balance - split.points >= 0 ? `${fmtNum(balance - split.points)} pts left after this` : ''}
        {maxShare < 1 && ` · Your points cover up to ${fmtINR(pointsToInr(balance))}`}
      </p>
    </div>
  );
}
