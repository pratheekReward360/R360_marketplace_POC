import { store, wallet, type Txn } from '@edge/api';
import { POINT_VALUE_INR, fmtINRCompact, fmtNum, pointsToInr } from '@edge/core';
import { fail, handle, internal } from '../runtime';
import { slice, newId, nowIso } from '../slice';
import { dayIn, isoIn, paginate } from '../util';

type Category = Txn['category'];

/** Points that lapse together. `on` is the last day they can be used. */
interface Lot {
  points: number;
  on: string;
}

interface WalletState {
  points: number;
  /** Points with an expiry date in sight, oldest first. Always part of `points`. Missing in demo data saved before lots existed. */
  lots?: Lot[];
  /** What each order used, by order id, so a refund goes back to the same lots. */
  used?: Record<string, { rest: number; lots: Lot[] }>;
  miles: number;
  earnedThisMonth: number;
  txns: Txn[];
}

const seedLots = (): Lot[] => [
  { points: 1400, on: `${new Date().getFullYear()}-12-31` },
  { points: 1000, on: `${new Date().getFullYear() + 1}-01-31` },
];

/** The lots still to use, oldest first. */
const lotsOf = (w: WalletState) => (w.lots ?? seedLots()).filter((l) => l.points > 0 && l.on >= dayIn(0)).sort((a, b) => a.on.localeCompare(b.on));

/** "September", for a card spend line dated `days` ago. */
const monthName = (days: number) => new Date(isoIn(-days)).toLocaleString('en-IN', { month: 'long' });

const seedTxns = (): Txn[] => [
  { id: 'txn_1', kind: 'earned', category: 'card', title: 'Croma', subtitle: 'Card spend · Burgundy Credit Card', points: 2480, at: isoIn(-2, 19, 12), ref: null },
  { id: 'txn_2', kind: 'earned', category: 'card', title: 'Swiggy Dineout', subtitle: 'Card spend · Burgundy Credit Card', points: 186, at: isoIn(-3, 21, 40), ref: null },
  { id: 'txn_3', kind: 'earned', category: 'card', title: 'Myntra', subtitle: 'Card spend · Burgundy Credit Card', points: 920, at: isoIn(-6, 13, 5), ref: null },
  { id: 'txn_p1', kind: 'redeemed', category: 'store', title: 'Puma Softride Enzo Evo running shoes', subtitle: 'Reward Store · Delivered', points: -10000, at: isoIn(-6, 20, 15), ref: { kind: 'store', id: 'ord_PMA3', href: '/orders/ord_PMA3' } },
  { id: 'txn_4', kind: 'redeemed', category: 'store', title: 'Himalaya Nature Touch water wipes, 72 wipes', subtitle: 'Reward Store · Delivered', points: -1250, at: isoIn(-9, 20, 2), ref: { kind: 'store', id: 'ord_WPS1', href: '/orders/ord_WPS1' } },
  { id: 'txn_5', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: `Burgundy Credit Card · ${monthName(14)}`, points: 774, at: isoIn(-14, 9, 0), ref: null },
  { id: 'txn_6', kind: 'redeemed', category: 'store', title: 'Milton Aura Thermosteel Bottle', subtitle: 'Reward Store · Delivered', points: -4675, at: isoIn(-31, 11, 30), ref: { kind: 'store', id: 'ord_MLT1', href: '/orders/ord_MLT1' } },
  { id: 'txn_7', kind: 'earned', category: 'card', title: 'Samsung Store', subtitle: 'Card spend · Burgundy Credit Card', points: 2980, at: isoIn(-38, 16, 45), ref: null },
  { id: 'txn_8', kind: 'redeemed', category: 'store', title: 'BBlunt Intense Moisture shampoo, 300 ml', subtitle: 'Reward Store · Delivered', points: -2495, at: isoIn(-44, 18, 20), ref: { kind: 'store', id: 'ord_SHP1', href: '/orders/ord_SHP1' } },
  { id: 'txn_9', kind: 'bonus', category: 'bonus', title: 'Festive bonus', subtitle: `Spend milestone · ${monthName(52)}`, points: 2000, at: isoIn(-52, 10, 0), ref: null },
  { id: 'txn_10', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: `Burgundy Credit Card · ${monthName(45)}`, points: 1310, at: isoIn(-45, 9, 0), ref: null },
  { id: 'txn_12', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: `Burgundy Credit Card · ${monthName(76)}`, points: 1180, at: isoIn(-76, 9, 0), ref: null },
];

export const walletSlice = slice<WalletState>('wallet', () => ({ points: 48250, miles: 12400, earnedThisMonth: 4360, lots: seedLots(), used: {}, txns: seedTxns() }));

interface TxnMeta {
  category: Category;
  title: string;
  subtitle: string;
  ref?: Txn['ref'];
}

/** Spend points, oldest first (throws 402 when the balance is too low). Returns the new balance. */
export function spendPoints(points: number, meta: TxnMeta) {
  if (points <= 0) return walletSlice.get().points;
  if (points > walletSlice.get().points) fail(402, 'insufficient_points', 'Not enough EDGE REWARD Points');
  return walletSlice.update((w) => {
    let rest = points;
    const taken: Lot[] = [];
    w.lots = lotsOf(w).flatMap((l) => {
      const n = Math.min(l.points, rest);
      rest -= n;
      if (n > 0) taken.push({ points: n, on: l.on });
      return n < l.points ? [{ points: l.points - n, on: l.on }] : [];
    });
    if (meta.ref) w.used = { ...w.used, [meta.ref.id]: { rest, lots: taken } };
    w.points -= points;
    w.txns.unshift({ id: newId('txn'), kind: 'redeemed', points: -points, at: nowIso(), ref: meta.ref ?? null, ...meta });
  }).points;
}

export function earnPoints(points: number, meta: TxnMeta & { kind?: 'earned' | 'bonus' }) {
  return walletSlice.update((w) => {
    w.points += points;
    w.earnedThisMonth += points;
    w.txns.unshift({ id: newId('txn'), kind: meta.kind ?? 'earned', points, at: nowIso(), ref: meta.ref ?? null, category: meta.category, title: meta.title, subtitle: meta.subtitle });
  }).points;
}

/** Refund points. With the order's `ref`, points taken from an expiring lot go back to that lot, with its date. */
export function refundPoints(points: number, meta: TxnMeta) {
  return walletSlice.update((w) => {
    const from = meta.ref ? w.used?.[meta.ref.id] : undefined;
    if (from) {
      let left = points - Math.min(points, from.rest);
      from.rest -= points - left;
      const lots = lotsOf(w);
      for (const t of [...from.lots].reverse()) {
        const n = Math.min(t.points, left);
        if (n <= 0) continue;
        left -= n;
        t.points -= n;
        const same = lots.find((l) => l.on === t.on);
        if (same) same.points += n;
        else lots.push({ points: n, on: t.on });
      }
      w.lots = lots;
    }
    w.points += points;
    w.txns.unshift({ id: newId('txn'), kind: 'refunded', points, at: nowIso(), ref: meta.ref ?? null, ...meta });
  }).points;
}

/** Points an order used that had an expiry date in sight. */
export const expiringUsedBy = (orderId: string) => (walletSlice.get().used?.[orderId]?.lots ?? []).reduce((a, l) => a + l.points, 0);

export const balance = () => walletSlice.get().points;

const MILESTONE = { spendTargetInr: 400000, spentInr: 280000, bonusPoints: 10000 };
const yearEnd = () => `${new Date().getFullYear()}-12-31`;

handle(wallet.getWallet, () => {
  const w = walletSlice.get();
  return {
    points: w.points,
    miles: w.miles,
    pointValueInr: POINT_VALUE_INR,
    worthInr: pointsToInr(w.points),
    tier: 'Burgundy' as const,
    earnedThisMonth: w.earnedThisMonth,
    expiring: lotsOf(w)[0] ?? null,
    expiringTotal: lotsOf(w).reduce((a, l) => a + l.points, 0),
    milestone: { ...MILESTONE, endsOn: yearEnd() },
    savedThisYear: {
      totalInr: 14820,
      parts: [{ label: 'Store', inr: 14820 }],
    },
  };
});

handle(wallet.history, ({ query }) => {
  let items = [...walletSlice.get().txns].sort((x, y) => y.at.localeCompare(x.at));
  if (query.kind) items = items.filter((t) => t.kind === query.kind);
  if (query.category) items = items.filter((t) => t.category === query.category);
  if (query.q) {
    const q = query.q.toLowerCase();
    items = items.filter((t) => `${t.title} ${t.subtitle}`.toLowerCase().includes(q));
  }
  return paginate(items, query.cursor, query.limit);
});

handle(wallet.txn, ({ params }) => {
  const w = walletSlice.get();
  const idx = w.txns.findIndex((t) => t.id === params.id);
  if (idx < 0) fail(404, 'not_found', 'Transaction not found');
  const t = w.txns[idx]!;
  // balance after = current balance minus everything that happened after this txn
  const after = w.points - w.txns.slice(0, idx).reduce((a, x) => a + x.points, 0);
  return {
    ...t,
    balanceAfter: Math.max(0, after),
    details: [
      { label: 'Type', value: t.kind[0]!.toUpperCase() + t.kind.slice(1) },
      { label: 'Category', value: t.category[0]!.toUpperCase() + t.category.slice(1) },
      { label: 'Reference', value: t.ref?.id ?? t.id.toUpperCase() },
      { label: 'Rupee value', value: `₹${Math.abs(pointsToInr(t.points)).toLocaleString('en-IN')}` },
    ],
  };
});

handle(wallet.expiring, async () => {
  const lots = lotsOf(walletSlice.get());
  const total = lots.reduce((a, l) => a + l.points, 0);
  const next = lots[0]?.points ?? 0;
  if (!total) return { total: 0, batches: [], suggestions: [] };

  // Only things these points pay for in full: what fits the next lot, or everything expiring when nothing does.
  const fits = async (max: number) => {
    const products = await internal(store.listProducts, { query: { maxPoints: max, limit: 60 } });
    const seen = new Set<string>();
    return [...products.items]
      .sort((a, b) => b.price.points - a.price.points)
      .filter((p) => p.price.points <= max && !seen.has(p.brand) && seen.add(p.brand))
      .slice(0, 3)
      .map((p) => ({ id: p.id, title: p.name, subtitle: 'Free delivery', image: p.image.src, price: p.price, href: p.href }));
  };
  const first = await fits(next);
  return { total, batches: lots, suggestions: first.length ? first : await fits(total) };
});

handle(wallet.earnings, () => {
  const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
  const now = new Date();
  const labels = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1).toLocaleString('en-IN', { month: 'short' }).slice(0, 3));
  const w = walletSlice.get();
  // Months the history covers are added up from it, so the chart and the list agree. Earlier months are samples.
  const listed = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return w.txns.filter((t) => (t.kind === 'earned' || t.kind === 'bonus') && new Date(t.at).getFullYear() === d.getFullYear() && new Date(t.at).getMonth() === d.getMonth()).reduce((a, t) => a + t.points, 0);
  });
  const pts = [1640, 1980, 3310, 2150, 2840, 0].map((p, i) => (i === 5 ? w.earnedThisMonth : listed[i] || p));
  return { months: (labels.length === 6 ? labels : months).map((m, i) => ({ month: m, points: pts[i]! })), thisMonth: pts[5]!, vsLastMonth: pts[5]! - pts[4]! };
});

handle(wallet.waysToEarn, () => [
  { id: 'card', title: 'Spend on your card', body: 'Earn on every Axis Bank card spend, more on dining and shopping.', rate: 'Up to 15 pts per ₹200', href: '/account/cards', icon: 'credit-card' },
  { id: 'refer', title: 'Refer a friend', body: 'Get up to 50,000 bonus points when friends get an Axis card.', rate: 'Up to 50,000 pts', href: '/points/earn#refer', icon: 'users' },
  { id: 'milestone', title: 'Hit your milestone', body: `Spend ${fmtINRCompact(MILESTONE.spendTargetInr - MILESTONE.spentInr)} more this year for ${fmtNum(MILESTONE.bonusPoints)} bonus points.`, rate: `${fmtNum(MILESTONE.bonusPoints)} bonus`, href: '/points/tier', icon: 'trophy' },
]);

handle(wallet.tier, () => ({
  tier: 'Burgundy' as const,
  benefits: [
    { title: 'Points on every spend', body: 'Up to 15 points per ₹200 on your Burgundy card.', icon: 'sparkles' },
    { title: 'Airport lounges', body: 'Unlimited domestic and international lounge visits.', icon: 'armchair' },
    { title: 'Golf and concierge', body: 'Complimentary golf rounds and 24×7 concierge.', icon: 'flag' },
    { title: 'Priority support', body: 'A dedicated relationship team.', icon: 'headset' },
  ],
  milestones: [{ title: 'Annual spend bonus', targetInr: MILESTONE.spendTargetInr, spentInr: MILESTONE.spentInr, reward: `${fmtNum(MILESTONE.bonusPoints)} bonus points`, endsOn: yearEnd() }],
}));
