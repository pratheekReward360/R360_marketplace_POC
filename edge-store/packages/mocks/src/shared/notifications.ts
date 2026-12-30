import { notifications, type Notification } from '@edge/api';
import { fail, handle } from '../runtime';
import { newId, nowIso, slice } from '../slice';
import { isoIn } from '../util';

const seed = (): Notification[] => [
  { id: 'nt_1', kind: 'aha', title: 'I used 1,250 expiring points for you', body: 'Himalaya water wipes, ₹250. The order is in My orders.', at: isoIn(-9, 20, 3), read: true, href: '/orders/ord_WPS1', image: null },
  { id: 'nt_2', kind: 'points', title: '1,400 points expire on 31 Dec', body: 'See what they cover in the Reward Store.', at: isoIn(-1, 9, 30), read: false, href: '/points/expiring', image: null },
  { id: 'nt_5', kind: 'order', title: 'Your Puma order was delivered', body: 'Return or exchange it within 10 days.', at: isoIn(-3, 13, 41), read: true, href: '/orders/ord_PMA3', image: null },
  { id: 'nt_6', kind: 'offer', title: 'Offers in the Reward Store', body: 'Bags, watches and more for fewer points than usual.', at: isoIn(-4, 12, 0), read: true, href: '/store/c/all?collection=deals', image: null },
];

export const notificationsSlice = slice<Notification[]>('notifications', seed);

export function notify(n: Omit<Notification, 'id' | 'at' | 'read'> & Partial<Pick<Notification, 'id'>>) {
  notificationsSlice.update((l) => {
    l.unshift({ id: n.id ?? newId('nt'), at: nowIso(), read: false, ...n });
  });
}

handle(notifications.listNotifications, () => {
  const items = [...notificationsSlice.get()].sort((a, b) => b.at.localeCompare(a.at));
  return { items, unread: items.filter((n) => !n.read).length };
});
handle(notifications.markRead, ({ params }) => {
  let found = false;
  notificationsSlice.update((l) => {
    const n = l.find((x) => x.id === params.id);
    if (n) {
      n.read = true;
      found = true;
    }
  });
  if (!found) fail(404, 'not_found', 'Notification not found');
  return { ok: true as const };
});
handle(notifications.markAllRead, () => {
  notificationsSlice.update((l) => l.forEach((n) => (n.read = true)));
  return { ok: true as const };
});
