import { wallet, type Txn } from '@edge/api';
import { POINT_VALUE_INR, pointsToInr } from '@edge/core';
import { fail, handle } from '../runtime';
import { slice, newId, nowIso } from '../slice';
import { isoIn, paginate } from '../util';

type Category = Txn['category'];

interface WalletState {
  points: number;
  miles: number;
  earnedThisMonth: number;
  txns: Txn[];
}

const seedTxns = (): Txn[] => [
  { id: 'txn_e1', kind: 'redeemed', category: 'travel', title: 'Old Delhi food walk', subtitle: '1 adult · paid with points', points: -7500, at: isoIn(-2, 19, 52), ref: { kind: 'trip', id: 'EXP7DW', href: '/trips/EXP7DW' } },
  { id: 'txn_h1', kind: 'redeemed', category: 'travel', title: 'Lutyens Lodge, New Delhi', subtitle: '2 nights · paid with points', points: -63200, at: isoIn(-2, 19, 40), ref: { kind: 'trip', id: 'HTL4QZ', href: '/trips/HTL4QZ' } },
  { id: 'txn_1', kind: 'earned', category: 'travel', title: 'IndiGo booking', subtitle: 'Travel EDGE · 10X points', points: 1240, at: isoIn(-2, 19, 12), ref: { kind: 'trip', id: 'K4T7QM', href: '/trips/K4T7QM' } },
  { id: 'txn_2', kind: 'earned', category: 'card', title: 'Swiggy Dineout', subtitle: 'Card spend · Burgundy Credit Card', points: 186, at: isoIn(-3, 21, 40), ref: null },
  { id: 'txn_3', kind: 'earned', category: 'deals', title: 'Myntra via Grab Deals', subtitle: '5X EDGE REWARD Points', points: 920, at: isoIn(-6, 13, 5), ref: null },
  { id: 'txn_4', kind: 'redeemed', category: 'vouchers', title: "Domino's e-voucher", subtitle: '₹250 × 1 · Instant', points: -1250, at: isoIn(-9, 20, 2), ref: { kind: 'voucher', id: 'vo_DOM1', href: '/vouchers/orders/vo_DOM1' } },
  { id: 'txn_5', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: 'Burgundy Credit Card · September', points: 774, at: isoIn(-14, 9, 0), ref: null },
  { id: 'txn_6', kind: 'redeemed', category: 'store', title: 'Milton Aura Thermosteel Bottle', subtitle: 'Reward Store · Delivered', points: -5525, at: isoIn(-31, 11, 30), ref: { kind: 'store', id: 'ord_MLT1', href: '/orders/ord_MLT1' } },
  { id: 'txn_7', kind: 'earned', category: 'travel', title: 'Air India booking', subtitle: 'Travel EDGE · 10X points', points: 2610, at: isoIn(-38, 16, 45), ref: { kind: 'trip', id: 'R9PL2A', href: '/trips/R9PL2A' } },
  { id: 'txn_8', kind: 'redeemed', category: 'vouchers', title: 'bigbasket e-voucher', subtitle: '₹500 × 1 · Instant', points: -2500, at: isoIn(-44, 18, 20), ref: { kind: 'voucher', id: 'vo_BB1', href: '/vouchers/orders/vo_BB1' } },
  { id: 'txn_9', kind: 'bonus', category: 'bonus', title: 'Festive bonus', subtitle: 'Spend milestone · August', points: 2000, at: isoIn(-52, 10, 0), ref: null },
  { id: 'txn_10', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: 'Burgundy Credit Card · August', points: 1310, at: isoIn(-45, 9, 0), ref: null },
  { id: 'txn_11', kind: 'transferred', category: 'miles', title: 'Transfer to KrisFlyer', subtitle: '5,000 EDGE Miles → 10,000 KrisFlyer miles', points: 0, at: isoIn(-63, 12, 0), ref: { kind: 'transfer', id: 'tr_SQ1', href: '/miles/transfers/tr_SQ1' } },
  { id: 'txn_12', kind: 'earned', category: 'card', title: 'Monthly card spend', subtitle: 'Burgundy Credit Card · July', points: 1180, at: isoIn(-76, 9, 0), ref: null },
];

export const walletSlice = slice<WalletState>('wallet', () => ({ points: 48250, miles: 12400, earnedThisMonth: 3120, txns: seedTxns() }));

interface TxnMeta {
  category: Category;
  title: string;
  subtitle: string;
  ref?: Txn['ref'];
}

/** Spend points (throws 402 when the balance is too low). Returns the new balance. */
export function spendPoints(points: number, meta: TxnMeta) {
  if (points <= 0) return walletSlice.get().points;
  if (points > walletSlice.get().points) fail(402, 'insufficient_points', 'Not enough EDGE REWARD Points');
  return walletSlice.update((w) => {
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

export function refundPoints(points: number, meta: TxnMeta) {
  return walletSlice.update((w) => {
    w.points += points;
    w.txns.unshift({ id: newId('txn'), kind: 'refunded', points, at: nowIso(), ref: meta.ref ?? null, ...meta });
  }).points;
}

/** Spend EDGE Miles (transfers). Logged as a 0-point "transferred" line so it shows in history. */
export function spendMiles(miles: number, meta: TxnMeta) {
  if (miles > walletSlice.get().miles) fail(402, 'insufficient_miles', 'Not enough EDGE Miles');
  return walletSlice.update((w) => {
    w.miles -= miles;
    w.txns.unshift({ id: newId('txn'), kind: 'transferred', points: 0, at: nowIso(), ref: meta.ref ?? null, ...meta });
  }).miles;
}

export const balance = () => walletSlice.get().points;

handle(wallet.getWallet, () => {
  const w = walletSlice.get();
  return {
    points: w.points,
    miles: w.miles,
    pointValueInr: POINT_VALUE_INR,
    worthInr: pointsToInr(w.points),
    tier: 'Burgundy' as const,
    earnedThisMonth: w.earnedThisMonth,
    expiring: { points: 2400, on: `${new Date().getFullYear()}-12-31` },
    milestone: { spendTargetInr: 400000, spentInr: 280000, bonusPoints: 10000, endsOn: `${new Date().getFullYear()}-12-31` },
    savedThisYear: {
      totalInr: 14820,
      parts: [
        { label: 'Travel', inr: 8200 },
        { label: 'Deals', inr: 4100 },
        { label: 'Vouchers', inr: 2520 },
      ],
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

handle(wallet.expiring, () => ({
  total: 2400,
  batches: [
    { points: 1400, on: `${new Date().getFullYear()}-12-31` },
    { points: 1000, on: `${new Date().getFullYear() + 1}-01-31` },
  ],
  suggestions: [
    { id: 'dominos', title: "Domino's e-voucher", subtitle: 'Instant e-voucher', image: '/EdgeRewards3.0/assets/brands/vouchers/dominos.png', price: { points: 1250, inr: 250 }, href: '/vouchers/dominos' },
    { id: 'bpcl', title: 'BPCL fuel voucher', subtitle: '₹500 of fuel', image: '/EdgeRewards3.0/assets/brands/vouchers/bpcl.png', price: { points: 2500, inr: 500 }, href: '/vouchers/bpcl' },
    { id: 'milton-aura-thermosteel-750', title: 'Milton Aura bottle', subtitle: 'Free delivery', image: '/EdgeRewards3.0/assets/products/milton_bottle.png', price: { points: 5525, inr: 1105 }, href: '/store/p/milton-aura-thermosteel-750' },
  ],
}));

handle(wallet.earnings, () => {
  const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
  const now = new Date();
  const labels = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1).toLocaleString('en-IN', { month: 'short' }));
  const pts = [1640, 1980, 1180, 3310, 2840, walletSlice.get().earnedThisMonth];
  return { months: (labels.length === 6 ? labels : months).map((m, i) => ({ month: m, points: pts[i]! })), thisMonth: pts[5]!, vsLastMonth: pts[5]! - pts[4]! };
});

handle(wallet.waysToEarn, () => [
  { id: 'card', title: 'Spend on your card', body: 'Earn on every Axis Bank card spend, more on travel and dining.', rate: 'Up to 15 pts per ₹200', href: '/account/cards', icon: 'credit-card' },
  { id: 'travel', title: 'Book on Travel EDGE', body: 'Flights and hotels paid by card earn 10X.', rate: '10X points', href: '/travel', icon: 'plane' },
  { id: 'deals', title: 'Shop via Grab Deals', body: 'Pick 5X points instead of cashback at 300+ brands.', rate: '5X points', href: '/deals', icon: 'tag' },
  { id: 'refer', title: 'Refer a friend', body: 'Get vouchers worth up to ₹10,000 when friends get an Axis card.', rate: 'Up to ₹10,000', href: '/points/earn#refer', icon: 'users' },
  { id: 'milestone', title: 'Hit your milestone', body: 'Spend ₹1.2L more this year for 10,000 bonus points.', rate: '10,000 bonus', href: '/points/tier', icon: 'trophy' },
]);

handle(wallet.tier, () => ({
  tier: 'Burgundy' as const,
  benefits: [
    { title: 'Airport lounges', body: 'Unlimited domestic and international lounge visits.', icon: 'armchair' },
    { title: '10X on Travel EDGE', body: 'On flights and hotels paid with your Burgundy card.', icon: 'plane' },
    { title: 'Golf and concierge', body: 'Complimentary golf rounds and 24×7 concierge.', icon: 'flag' },
    { title: 'Priority support', body: 'A dedicated relationship team.', icon: 'headset' },
  ],
  milestones: [{ title: 'Annual spend bonus', targetInr: 400000, spentInr: 280000, reward: '10,000 bonus points', endsOn: `${new Date().getFullYear()}-12-31` }],
}));
