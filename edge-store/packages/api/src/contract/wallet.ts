import * as z from 'zod';
import { endpoint } from '../endpoint';
import { Cursor, Href, Id, ISODate, ISODateTime, Points, Price, page } from './common';
import { Tier } from './account';

export const Wallet = z
  .object({
    points: Points,
    miles: z.number().int().nonnegative().meta({ description: 'EDGE Miles' }),
    pointValueInr: z.number().meta({ example: 0.2 }),
    worthInr: z.number(),
    tier: Tier,
    earnedThisMonth: Points,
    expiring: z.object({ points: Points, on: ISODate }).nullable().meta({ description: 'The next points to expire. These are used first. Every date is in points.expiring' }),
    expiringTotal: Points.meta({ description: 'All points with an expiry date in sight' }),
    milestone: z.object({ spendTargetInr: z.number(), spentInr: z.number(), bonusPoints: Points, endsOn: ISODate }).nullable(),
    savedThisYear: z.object({ totalInr: z.number(), parts: z.array(z.object({ label: z.string(), inr: z.number() })) }),
  })
  .meta({ id: 'Wallet' });
export type Wallet = z.infer<typeof Wallet>;

export const TxnKind = z.enum(['earned', 'redeemed', 'expired', 'refunded', 'bonus']);
export const TxnCategory = z.enum(['store', 'card', 'bonus']);

export const Txn = z
  .object({
    id: Id,
    kind: TxnKind,
    category: TxnCategory,
    title: z.string(),
    subtitle: z.string(),
    points: z.number().int().meta({ description: 'Signed: positive earned, negative spent' }),
    at: ISODateTime,
    ref: z.object({ kind: z.string(), id: Id, href: Href }).nullable(),
  })
  .meta({ id: 'Txn' });
export type Txn = z.infer<typeof Txn>;

const T = 'Points';

export const getWallet = endpoint({ id: 'wallet.get', method: 'GET', path: '/wallet', tag: T, summary: 'Points, miles and highlights', response: Wallet });

export const history = endpoint({
  id: 'points.history',
  method: 'GET',
  path: '/points/history',
  tag: T,
  summary: 'Points history (newest first)',
  query: Cursor.extend({
    kind: TxnKind.optional(),
    category: TxnCategory.optional(),
    q: z.string().optional(),
  }),
  response: page(Txn),
});

export const txn = endpoint({
  id: 'points.txn',
  method: 'GET',
  path: '/points/history/{id}',
  tag: T,
  summary: 'One points transaction',
  params: z.object({ id: Id }),
  response: Txn.extend({
    details: z.array(z.object({ label: z.string(), value: z.string() })),
    balanceAfter: Points,
  }),
});

export const expiring = endpoint({
  id: 'points.expiring',
  method: 'GET',
  path: '/points/expiring',
  tag: T,
  summary: 'Points that will expire, and good ways to use them',
  response: z.object({
    total: Points,
    batches: z.array(z.object({ points: Points, on: ISODate })),
    suggestions: z.array(z.object({ id: Id, title: z.string(), subtitle: z.string(), image: z.string(), price: Price, href: Href })),
  }),
});

export const earnings = endpoint({
  id: 'points.earnings',
  method: 'GET',
  path: '/points/earnings',
  tag: T,
  summary: 'Points earned per month (last 6 months)',
  response: z.object({
    months: z.array(z.object({ month: z.string().meta({ example: 'Oct' }), points: Points })),
    thisMonth: Points,
    vsLastMonth: z.number().int(),
  }),
});

export const waysToEarn = endpoint({
  id: 'points.waysToEarn',
  method: 'GET',
  path: '/points/earn',
  tag: T,
  summary: 'Ways to earn more points',
  response: z.array(z.object({ id: Id, title: z.string(), body: z.string(), rate: z.string(), href: Href, icon: z.string() })),
});

export const tier = endpoint({
  id: 'points.tier',
  method: 'GET',
  path: '/points/tier',
  tag: T,
  summary: 'Tier benefits and milestones',
  response: z.object({
    tier: Tier,
    benefits: z.array(z.object({ title: z.string(), body: z.string(), icon: z.string() })),
    milestones: z.array(z.object({ title: z.string(), targetInr: z.number(), spentInr: z.number(), reward: z.string(), endsOn: ISODate })),
  }),
});
