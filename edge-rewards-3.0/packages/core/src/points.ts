/** Points economics. 1 EDGE REWARD Point = ₹0.20 on redemption. */

export const POINT_VALUE_INR = 0.2;
/** Redemptions at or above this need an OTP (RBI-style step-up). */
export const OTP_THRESHOLD_POINTS = 50_000;
/** Smallest redemption allowed in Points + Pay. */
export const MIN_POINTS_REDEMPTION = 100;

export const pointsToInr = (points: number) => Math.round(points * POINT_VALUE_INR);
export const inrToPoints = (inr: number) => Math.ceil(inr / POINT_VALUE_INR);

export interface Split {
  points: number;
  inr: number;
  /** 0..1 share of the total paid with points */
  share: number;
}

/**
 * Splits a price (in points) between points and card.
 * `share` is the wanted share in points (0..1); it is clamped to what the balance allows.
 * Points are rounded to the nearest 10 so the numbers read cleanly.
 */
export function splitPay(totalPoints: number, balance: number, share: number): Split {
  const maxShare = totalPoints <= 0 ? 0 : Math.min(1, balance / totalPoints);
  const s = Math.max(0, Math.min(share, maxShare));
  let points = Math.round((totalPoints * s) / 10) * 10;
  if (points > balance) points = Math.floor(balance / 10) * 10;
  if (points > totalPoints) points = totalPoints;
  if (points > 0 && points < MIN_POINTS_REDEMPTION) points = 0;
  const inr = Math.max(0, pointsToInr(totalPoints - points));
  return { points, inr, share: totalPoints ? points / totalPoints : 0 };
}

/** Default split for a new checkout: all points when the balance covers the price (no card needed);
 *  otherwise most of the balance (70%) on points and the rest on card, so the member keeps some points. */
export function defaultShare(totalPoints: number, balance: number) {
  if (totalPoints <= 0) return 0;
  if (totalPoints <= balance) return 1;
  return Math.min(1, (balance * 0.7) / totalPoints);
}
