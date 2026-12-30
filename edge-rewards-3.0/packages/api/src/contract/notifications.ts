import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, ISODateTime, Ok } from './common';

export const Notification = z
  .object({
    id: Id,
    kind: z.enum(['aha', 'order', 'points', 'offer', 'travel', 'bill']),
    title: z.string(),
    body: z.string(),
    at: ISODateTime,
    read: z.boolean(),
    href: Href.nullable(),
    image: z.string().nullable(),
  })
  .meta({ id: 'Notification' });
export type Notification = z.infer<typeof Notification>;

const T = 'Notifications';

export const listNotifications = endpoint({
  id: 'notifications.list',
  method: 'GET',
  path: '/notifications',
  tag: T,
  summary: 'Notifications, newest first',
  response: z.object({ items: z.array(Notification), unread: z.number().int() }),
});
export const markRead = endpoint({ id: 'notifications.read', method: 'POST', path: '/notifications/{id}/read', tag: T, summary: 'Mark one as read', params: z.object({ id: Id }), response: Ok });
export const markAllRead = endpoint({ id: 'notifications.readAll', method: 'POST', path: '/notifications/read-all', tag: T, summary: 'Mark all as read', response: Ok });
