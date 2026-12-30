/** What can be done with the card part of a Points + cash order. Sample terms for the demo. */

export const EMI_MIN_INR = 5_000;
export const EMI_MONTHS = [3, 6, 9, 12] as const;
/** Sample reducing-balance rate, per year. */
export const EMI_RATE = 0.14;

export interface EmiPlan {
  months: number;
  monthlyInr: number;
  interestInr: number;
  totalInr: number;
}

export function emiPlan(inr: number, months: number): EmiPlan {
  const r = EMI_RATE / 12;
  const monthlyInr = Math.round((inr * r) / (1 - (1 + r) ** -months));
  const totalInr = monthlyInr * months;
  return { months, monthlyInr, totalInr, interestInr: Math.max(0, totalInr - inr) };
}

/** EMI plans for the card part; empty when it is too small. */
export const emiPlans = (inr: number): EmiPlan[] => (inr >= EMI_MIN_INR ? EMI_MONTHS.map((m) => emiPlan(inr, m)) : []);

export const CASHBACK_MIN_INR = 5_000;
export const CASHBACK_PERCENT = 10;
export const CASHBACK_CAP_INR = 1_500;

/** Axis Bank Credit Card offer on the card part. Credited to the card later, so it never changes what is paid now. */
export const cardCashback = (inr: number) => (inr >= CASHBACK_MIN_INR ? Math.min(CASHBACK_CAP_INR, Math.floor((inr * CASHBACK_PERCENT) / 100)) : 0);
