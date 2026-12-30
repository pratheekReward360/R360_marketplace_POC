/** Points economics. 1 EDGE REWARD Point = ₹0.20 on redemption. */

export const POINT_VALUE_INR = 0.2;
/** Redemptions at or above this need an OTP (RBI-style step-up). */
export const OTP_THRESHOLD_POINTS = 50_000;
/** Smallest redemption when points are combined with a card. A cheaper item can still be paid fully with points. */
export const MIN_POINTS_REDEMPTION = 300;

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
 * A mixed split rounds points to the nearest 10 so the numbers read cleanly; the card part is the rupee price less
 * the rupee value of those points, so the two always add up to the price shown.
 */
export function splitPay(totalPoints: number, balance: number, share: number): Split {
  const maxShare = totalPoints <= 0 ? 0 : Math.min(1, balance / totalPoints);
  const s = Math.max(0, Math.min(share, maxShare));
  let points = s >= 1 ? totalPoints : Math.round((totalPoints * s) / 10) * 10;
  if (points > balance) points = Math.floor(balance / 10) * 10;
  if (points > totalPoints) points = totalPoints;
  if (points < totalPoints && points < MIN_POINTS_REDEMPTION) points = 0;
  const inr = Math.max(0, pointsToInr(totalPoints) - pointsToInr(points));
  return { points, inr, share: totalPoints ? points / totalPoints : 0 };
}

/** Points a member uses on each item unless they pick another amount. */
export const DEFAULT_POINTS_PER_ITEM = 10_000;
/** "All my points": as many as the price and the balance allow. */
export const ALL_POINTS = 100_000_000;

/**
 * Points to start with, everywhere: the usual points for each item, never more than an item's
 * price or the balance. Each item brings its own points, so adding one never lowers the points already in use.
 */
export function startPoints(perItem: number, items: { points: number; qty?: number }[], balance: number) {
  const wanted = items.reduce((a, i) => a + Math.min(perItem, i.points) * (i.qty ?? 1), 0);
  return Math.max(0, Math.min(wanted, balance));
}

/** The starting split for `units` items (or travellers) that cost `totalPoints` together. */
export function startSplit(perItem: number, totalPoints: number, balance: number, units = 1): Split {
  if (totalPoints <= 0) return splitPay(0, balance, 0);
  return splitPay(totalPoints, balance, startPoints(perItem, [{ points: totalPoints / units, qty: units }], balance) / totalPoints);
}

/**
 * What one refund gives back. `share` is how much of the whole payment has been given back once this refund is done
 * (1 = everything), so refunds made one at a time always add up to the payment, never a point or a rupee more.
 */
export function refundPart(paid: { points: number; inr: number }, before: { points: number; inr: number }, share: number) {
  const s = Math.max(0, Math.min(1, share));
  // Rupees first, then the points that make the two together worth the exact share.
  const inr = Math.round(paid.inr * s);
  const points = s >= 1 ? paid.points : Math.max(0, Math.min(paid.points, Math.round((paid.points + paid.inr / POINT_VALUE_INR) * s - inr / POINT_VALUE_INR)));
  return { points: Math.max(0, points - before.points), inr: Math.max(0, inr - before.inr) };
}
