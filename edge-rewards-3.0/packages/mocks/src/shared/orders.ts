import { orders, type OrderSummary } from '@edge/api';
import { handle } from '../runtime';
import { slice } from '../slice';
import { isoIn, paginate } from '../util';

/** "My orders" — every domain calls recordOrder() when something is bought or booked. */

const seed = (): OrderSummary[] => [
  {
    id: 'K4T7QM',
    kind: 'flight',
    title: 'Mumbai → Delhi',
    subtitle: 'IndiGo 6E 2131 · 1 traveller · paid by card',
    image: '/EdgeRewards3.0/assets/logos/indigo.svg',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    paid: { points: 0, inr: 6200 },
    createdAt: isoIn(-2, 19, 12),
    href: '/trips/K4T7QM',
  },
  {
    id: 'HTL4QZ',
    kind: 'hotel',
    title: 'Lutyens Lodge, New Delhi',
    subtitle: '2 nights · Deluxe Room · paid with points',
    image: '/EdgeRewards3.0/assets/photos/1505843513577-22bb7d21e455.jpg',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    paid: { points: 63200, inr: 0 },
    createdAt: isoIn(-2, 19, 40),
    href: '/trips/HTL4QZ',
  },
  {
    id: 'EXP7DW',
    kind: 'experience',
    title: 'Old Delhi food walk',
    subtitle: '1 adult · 17:00 slot',
    image: '/EdgeRewards3.0/assets/photos/1610192244261-3f33de3f55e4.jpg',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    paid: { points: 7500, inr: 0 },
    createdAt: isoIn(-2, 19, 52),
    href: '/trips/EXP7DW',
  },
  {
    id: 'vo_DOM1',
    kind: 'voucher',
    title: "Domino's e-voucher",
    subtitle: '₹250 × 1',
    image: '/EdgeRewards3.0/assets/brands/vouchers/dominos.png',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 1250, inr: 0 },
    createdAt: isoIn(-9, 20, 2),
    href: '/vouchers/orders/vo_DOM1',
  },
  {
    id: 'ord_MLT1',
    kind: 'store',
    title: 'Milton Aura Thermosteel Bottle 750 ml',
    subtitle: '1 item · Delivered',
    image: '/EdgeRewards3.0/assets/products/milton_bottle.png',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 5525, inr: 0 },
    createdAt: isoIn(-31, 11, 30),
    href: '/orders/ord_MLT1',
  },
  {
    id: 'R9PL2A',
    kind: 'flight',
    title: 'Mumbai → Bengaluru',
    subtitle: 'Air India AI 639 · completed',
    image: '/EdgeRewards3.0/assets/logos/air-india.svg',
    status: { code: 'completed', label: 'Completed', tone: 'neutral' },
    paid: { points: 0, inr: 7450 },
    createdAt: isoIn(-38, 16, 45),
    href: '/trips/R9PL2A',
  },
  {
    id: 'tr_SQ1',
    kind: 'transfer',
    title: 'Transfer to Singapore KrisFlyer',
    subtitle: '5,000 EDGE Miles → 10,000 KrisFlyer miles',
    image: '/EdgeRewards3.0/assets/logos/singapore-airlines.svg',
    status: { code: 'credited', label: 'Credited', tone: 'success' },
    paid: { points: 0, inr: 0 },
    createdAt: isoIn(-63, 12, 0),
    href: '/miles/transfers/tr_SQ1',
  },
  {
    id: 'vo_BB1',
    kind: 'voucher',
    title: 'bigbasket e-voucher',
    subtitle: '₹500 × 1',
    image: '/EdgeRewards3.0/assets/brands/vouchers/bigbasket.png',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 2500, inr: 0 },
    createdAt: isoIn(-44, 18, 20),
    href: '/vouchers/orders/vo_BB1',
  },
];

export const ordersSlice = slice<OrderSummary[]>('orders', seed);

const TRAVEL = new Set(['flight', 'hotel', 'experience']);

export function recordOrder(order: OrderSummary) {
  // A booked trip is not "done" yet — show it in the brand tone, not green.
  const o = TRAVEL.has(order.kind) && order.status.code === 'confirmed' ? { ...order, status: { ...order.status, tone: 'brand' as const } } : order;
  ordersSlice.update((list) => {
    const i = list.findIndex((x) => x.id === o.id);
    if (i >= 0) list[i] = o;
    else list.unshift(o);
  });
}

export function updateOrder(id: string, patch: Partial<OrderSummary>) {
  ordersSlice.update((list) => {
    const o = list.find((x) => x.id === id);
    if (o) Object.assign(o, patch);
  });
}

handle(orders.listOrders, ({ query }) => {
  let items = [...ordersSlice.get()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (query.kind) items = items.filter((o) => o.kind === query.kind);
  return paginate(items, query.cursor, query.limit);
});
