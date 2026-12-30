import type { Wallet } from '@edge/api';

export interface MilestoneProgress {
  /** Rupees still to spend before this payment. */
  remainingInr: number;
  /** Rupees still to spend after it. 0 when it reaches the bonus. */
  afterInr: number;
  /** Share of the target reached, 0..1. */
  pct: number;
  pctAfter: number;
  /** This payment is the one that unlocks the bonus. */
  reaches: boolean;
  bonusPoints: number;
  endsOn: string;
}

/** Where a card spend of `cardInr` (the rupee part of a split, never the points part) takes the member's bonus milestone. */
export function milestoneAfter(m: Wallet['milestone'] | undefined, cardInr: number): MilestoneProgress | null {
  if (!m || m.spendTargetInr <= 0) return null;
  const spend = Math.max(0, cardInr);
  const left = (spent: number) => Math.max(0, m.spendTargetInr - spent);
  const remainingInr = left(m.spentInr);
  const afterInr = left(m.spentInr + spend);
  return {
    remainingInr,
    afterInr,
    pct: Math.min(1, m.spentInr / m.spendTargetInr),
    pctAfter: Math.min(1, (m.spentInr + spend) / m.spendTargetInr),
    reaches: remainingInr > 0 && afterInr === 0,
    bonusPoints: m.bonusPoints,
    endsOn: m.endsOn,
  };
}
