import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Cursor, Href, Id, ISODateTime, Status, page } from './common';

export const OrderKind = z.enum(['store', 'voucher', 'flight', 'hotel', 'experience', 'bill', 'card_bill', 'transfer', 'subscription']);
export type OrderKind = z.infer<typeof OrderKind>;

/** One line in "My orders" — every journey adds to this list. */
export const OrderSummary = z
  .object({
    id: Id,
    kind: OrderKind,
    title: z.string(),
    subtitle: z.string(),
    image: z.string().nullable(),
    status: Status,
    paid: z.object({ points: z.number().int(), inr: z.number() }),
    createdAt: ISODateTime,
    href: Href.meta({ description: 'Detail page for this order' }),
  })
  .meta({ id: 'OrderSummary' });
export type OrderSummary = z.infer<typeof OrderSummary>;

export const listOrders = endpoint({
  id: 'orders.list',
  method: 'GET',
  path: '/orders',
  tag: 'Orders',
  summary: 'Everything bought or booked, newest first',
  query: Cursor.extend({ kind: OrderKind.optional() }),
  response: page(OrderSummary),
});
