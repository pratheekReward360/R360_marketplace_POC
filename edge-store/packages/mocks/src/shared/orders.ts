import { orders, type OrderSummary } from '@edge/api';
import { handle } from '../runtime';
import { slice } from '../slice';
import { isoIn, paginate } from '../util';

/** "My orders" — every domain calls recordOrder() when something is bought. */

const seed = (): OrderSummary[] => [
  {
    id: 'ord_WPS1',
    kind: 'store',
    title: 'Himalaya Nature Touch water wipes, 72 wipes',
    subtitle: '1 item · Delivered',
    image: '/EdgeStore/assets/products/range/himalaya-nature-touch-water-wipes-72-wipes.webp',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 1250, inr: 0 },
    createdAt: isoIn(-9, 20, 2),
    href: '/orders/ord_WPS1',
  },
  {
    id: 'ord_MLT1',
    kind: 'store',
    title: 'Milton Aura Thermosteel Bottle 750 ml',
    subtitle: '1 item · Delivered',
    image: '/EdgeStore/assets/products/catalog/milton-aura-thermosteel-750.webp',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 4675, inr: 0 },
    createdAt: isoIn(-31, 11, 30),
    href: '/orders/ord_MLT1',
  },
  {
    id: 'ord_SHP1',
    kind: 'store',
    title: 'BBlunt Intense Moisture shampoo, 300 ml',
    subtitle: '1 item · Delivered',
    image: '/EdgeStore/assets/products/range/bblunt-intense-moisture-shampoo-300-ml.webp',
    status: { code: 'delivered', label: 'Delivered', tone: 'success' },
    paid: { points: 2495, inr: 0 },
    createdAt: isoIn(-44, 18, 20),
    href: '/orders/ord_SHP1',
  },
];

export const ordersSlice = slice<OrderSummary[]>('orders', seed);

export function recordOrder(o: OrderSummary) {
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
