'use client';

import { fmtINR, fmtNum, splitPay } from '@edge/core';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Coin, Slider } from '@/components/ui';

/**
 * Pay your way: choose how many points to use; the rest goes on the card.
 * Controlled by `share` (0..1 of the price in points). The slider runs from none to every point that can be used here.
 */
export function PayYourWay({ totalPoints, balance, share, onShare, expiring = 0, className, bare, head }: { totalPoints: number; balance: number; share: number; onShare: (s: number) => void; /** Points about to expire: they are used first, and the card says so */ expiring?: number; className?: string; /** No box: for use inside a Card */ bare?: boolean; /** Shown at the top of the same card (the order total), above a hairline */ head?: ReactNode }) {
  const split = splitPay(totalPoints, balance, share);
  const most = Math.min(balance, totalPoints);
  const fromExpiring = Math.min(split.points, expiring);
  const setPoints = (p: number) => onShare(totalPoints > 0 ? p / totalPoints : 0);
  return (
    <div className={cn(!bare && 'rounded-lg bg-white p-4 ring-1 ring-inset ring-line lg:p-5', className)}>
      {head && <div className="mb-4 border-b border-line pb-4">{head}</div>}
      <div className="grid grid-cols-2 items-end divide-x divide-line">
        <div className="pr-3">
          <p className="t-micro text-ink-3">Points</p>
          <p className="flex items-center gap-1.5 text-[22px] font-bold text-burgundy">
            <Coin size={20} />
            {/* The label only adds touch room above and below the box */}
            <label className="-my-1 block min-w-0 py-1">
              <PointsInput value={split.points} max={most} onCommit={setPoints} />
            </label>
          </p>
        </div>
        <div className="pl-3 text-right">
          <p className="t-micro text-ink-3">On your card</p>
          <p className="t-num text-[22px] font-bold leading-9 text-ink">{fmtINR(split.inr)}</p>
        </div>
      </div>
      <Slider className="mt-3" label="Points to use" value={Math.min(split.points, most)} max={Math.max(1, most)} step={10} onChange={(v) => setPoints(v >= most - 9 ? most : v)} />
      <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 t-caption text-ink-3">
        <span className="font-semibold text-burgundy">{fromExpiring > 0 && `Uses your ${fmtNum(fromExpiring)} expiring points first`}</span>
        <span className="whitespace-nowrap">
          <span className="t-num">{fmtNum(Math.max(0, balance - split.points))}</span> pts left
        </span>
      </p>
    </div>
  );
}

/** The points figure doubles as a box: tap it to type an exact number, and the card part follows. */
function PointsInput({ value, max, onCommit }: { value: number; max: number; onCommit: (points: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft) onCommit(Math.min(max, Number(draft)));
    setDraft(null);
  };
  return (
    <input
      inputMode="numeric"
      aria-label="Points to use"
      value={draft ?? fmtNum(value)}
      onFocus={(e) => {
        setDraft(String(value));
        const el = e.currentTarget;
        requestAnimationFrame(() => el.select());
      }}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 9))}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="t-num h-9 w-full min-w-0 max-w-[132px] rounded-md bg-transparent px-1.5 text-[22px] font-bold text-burgundy outline-none ring-1 ring-inset ring-line transition hover:ring-line-strong focus:bg-white focus:ring-2 focus:ring-burgundy"
    />
  );
}
