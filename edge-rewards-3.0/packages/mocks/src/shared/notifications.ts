import { notifications, type Notification } from '@edge/api';
import { fail, handle } from '../runtime';
import { newId, nowIso, slice } from '../slice';
import { isoIn } from '../util';

const seed = (): Notification[] => [
  { id: 'nt_1', kind: 'aha', title: 'Audible unused for 41 days', body: 'Pause it and save ₹199 a month. Tap to review.', at: isoIn(0, 8, 5), read: false, href: '/subscriptions', image: null },
  { id: 'nt_2', kind: 'points', title: '2,400 points expire on 31 Dec', body: "Enough for a Domino's voucher and a BPCL fuel top-up.", at: isoIn(-1, 9, 30), read: false, href: '/points/expiring', image: null },
  { id: 'nt_3', kind: 'travel', title: 'Fares to Goa dropped 18%', body: 'Saturday 24 Oct, Mumbai → Goa from 19,400 points.', at: isoIn(-1, 18, 0), read: false, href: '/travel/flights?from=BOM&to=GOI&pax=2', image: null },
  { id: 'nt_4', kind: 'bill', title: 'Electricity bill due in 7 days', body: 'Adani Electricity · ₹2,340. Pay with points or card.', at: isoIn(-2, 10, 0), read: true, href: '/bills', image: null },
  { id: 'nt_5', kind: 'order', title: 'IndiGo booking confirmed', body: 'Mumbai → Delhi · PNR K4T7QM. You earned 1,240 points.', at: isoIn(-2, 19, 13), read: true, href: '/trips/K4T7QM', image: '/EdgeRewards3.0/assets/logos/indigo.svg' },
  { id: 'nt_6', kind: 'offer', title: 'Myntra: 7% cashback or 5X points', body: 'This weekend on Grab Deals with your Axis card.', at: isoIn(-4, 12, 0), read: true, href: '/deals/myntra', image: '/EdgeRewards3.0/assets/brands/myntra.png' },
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
