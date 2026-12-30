'use client';

import { Trophy } from 'lucide-react';
import { fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { milestoneAfter } from '@/features/points/milestone';
import { useLiveWallet } from './hooks';

/** From this price up, the card part moves the yearly bonus enough to be worth showing. */
export const BIG_TICKET_INR = 20_000;

/** How far this card part takes the member towards the yearly bonus. Follows the slider. */
export function MilestoneNudge({ inr, className }: { inr: number; className?: string }) {
  const { data: w } = useLiveWallet();
  const m = milestoneAfter(w?.milestone, inr);
  if (!m || inr <= 0 || m.remainingInr <= 0) return null;
  return (
    <div className={cn('rounded-lg bg-lavender p-4', className)}>
      <p className="flex items-start gap-3 t-body-s text-ink">
        <Trophy className="mt-0.5 size-[18px] shrink-0 text-burgundy" />
        {m.reaches ? (
          <span>
            <b>Unlocks your {fmtNum(m.bonusPoints)}-point bonus</b>
          </span>
        ) : (
          <span>
            After this, <b>{fmtINR(m.afterInr)} more</b> for {fmtNum(m.bonusPoints)} bonus points
          </span>
        )}
      </p>
      <span className="relative mt-3 block h-2 overflow-hidden rounded-full bg-white">
        <span className="absolute inset-y-0 left-0 rounded-full bg-pink/40 transition-[width] duration-300" style={{ width: `${m.pctAfter * 100}%` }} />
        <span className="absolute inset-y-0 left-0 rounded-full bg-burgundy" style={{ width: `${m.pct * 100}%` }} />
      </span>
    </div>
  );
}
