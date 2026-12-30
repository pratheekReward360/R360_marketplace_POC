import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Brand, Cursor, Href, Id, Inr, ISODate, ISODateTime, Ok, Points, Status, page } from './common';

/**
 * Grab Deals — partner offers for Axis Bank card holders.
 * The customer activates a deal (picks cashback or 5X EDGE REWARD Points), shops on the partner site
 * with an Axis card, and the purchase is tracked: tracked → pending → confirmed → credited.
 */

export const DealCategoryId = z
  .enum(['fashion', 'electronics', 'beauty', 'mobiles', 'travel', 'gifting', 'food', 'grocery'])
  .meta({ id: 'DealCategoryId' });
export type DealCategoryId = z.infer<typeof DealCategoryId>;

export const DealCategory = z
  .object({
    id: DealCategoryId,
    title: z.string().meta({ example: 'Fashion' }),
    blurb: z.string(),
    icon: z.string().meta({ description: 'Icon name for <Icon>' }),
    count: z.number().int(),
  })
  .meta({ id: 'DealCategory' });
export type DealCategory = z.infer<typeof DealCategory>;

export const RewardKind = z.enum(['cashback', 'points', 'discount']).meta({ id: 'DealRewardKind' });
export type RewardKind = z.infer<typeof RewardKind>;

/** What a deal pays. At least one is set; when both cashback and points are set, the customer chooses. */
export const DealRewards = z
  .object({
    cashback: z.object({ percent: z.number(), capInr: Inr.meta({ description: 'Most cashback per month' }) }).nullable(),
    points: z
      .object({
        multiplier: z.number().int().meta({ example: 5 }),
        perHundredInr: z.number().meta({ description: 'EDGE REWARD Points per ₹100 spent', example: 20 }),
        capPoints: Points.nullable(),
      })
      .nullable(),
    discount: z
      .object({
        percent: z.number(),
        capInr: Inr.nullable(),
        code: z.string().nullable().meta({ description: 'Coupon code, if the partner needs one' }),
      })
      .nullable(),
  })
  .meta({ id: 'DealRewards' });
export type DealRewards = z.infer<typeof DealRewards>;

/** Split headline: the accent part is set in Black Italic burgundy. */
export const Headline = z.object({ accent: z.string().meta({ example: 'Flat 7% cashback' }), rest: z.string().meta({ example: ' or 5X EDGE REWARD Points' }) });

/** A deal as it appears on grids, rails and search. */
export const DealCard = z
  .object({
    id: Id.meta({ example: 'myntra' }),
    brand: Brand,
    category: DealCategoryId,
    mode: z.enum(['online', 'instore']),
    headline: Headline,
    offer: z.string().meta({ description: 'Short offer line', example: '7% cashback or 5X points' }),
    shortOffer: z.string().meta({ description: 'Fits under a brand bubble', example: '7% CB or 5X' }),
    image: z.string().meta({ description: 'Lifestyle photo for the card band' }),
    brandColor: z.string().meta({ example: '#FF3F6C' }),
    endsAt: ISODateTime,
    badge: Badge.nullable(),
    saved: z.boolean(),
    href: Href,
  })
  .meta({ id: 'DealCard' });
export type DealCard = z.infer<typeof DealCard>;

export const Activation = z
  .object({
    id: Id,
    trackingId: z.string().meta({ example: 'GD-7K2M9Q' }),
    deal: DealCard,
    reward: RewardKind,
    rewardLabel: z.string().meta({ example: '5X EDGE REWARD Points' }),
    code: z.string().nullable().meta({ description: 'Coupon code to apply at checkout (discount deals)' }),
    partnerUrl: z.string().meta({ example: 'www.myntra.com' }),
    card: z.object({ name: z.string(), last4: z.string() }).meta({ description: 'Axis card we expect the purchase on' }),
    activatedAt: ISODateTime,
    validUntil: ISODateTime,
  })
  .meta({ id: 'DealActivation' });
export type Activation = z.infer<typeof Activation>;

export const Deal = DealCard.extend({
  about: z.string(),
  rewards: DealRewards,
  defaultReward: RewardKind,
  validOn: z.string().meta({ example: 'Axis Bank Credit & Debit Cards' }),
  minOrderInr: Inr,
  partnerUrl: z.string(),
  credit: z.object({
    cashback: z.string().nullable().meta({ example: 'Credited to your card in 60–90 days' }),
    points: z.string().nullable().meta({ example: 'Credited to EDGE REWARDS in 45 days' }),
  }),
  steps: z.array(z.object({ title: z.string(), body: z.string() })),
  terms: z.array(z.object({ title: z.string(), summary: z.string().nullable().meta({ description: 'Short value shown on the closed row, e.g. "Till 31 Oct"' }), body: z.string() })),
  stores: z.object({ count: z.number().int(), cities: z.array(z.string()) }).nullable().meta({ description: 'In-store deals only' }),
  activation: Activation.nullable().meta({ description: 'A still-valid activation, if any' }),
  similar: z.array(DealCard),
}).meta({ id: 'Deal' });
export type Deal = z.infer<typeof Deal>;

export const DealPromo = z
  .object({
    id: Id,
    eyebrow: z.string(),
    headline: Headline,
    body: z.string(),
    image: z.string(),
    logo: z.string(),
    brand: z.string(),
    href: Href,
    cta: z.string(),
    endsAt: ISODateTime.nullable(),
  })
  .meta({ id: 'DealPromo' });
export type DealPromo = z.infer<typeof DealPromo>;

export const TrackStage = z.enum(['tracked', 'pending', 'confirmed', 'credited']).meta({ id: 'DealTrackStage' });
export type TrackStage = z.infer<typeof TrackStage>;

export const TrackedPurchase = z
  .object({
    id: Id,
    dealId: Id,
    brand: Brand,
    trackingId: z.string(),
    orderRef: z.string().meta({ example: 'MYN-41180923' }),
    amountInr: Inr,
    reward: RewardKind,
    earn: z.object({ inr: Inr, points: Points }).meta({ description: 'Cashback (₹) or points this purchase earns' }),
    stage: TrackStage,
    status: Status,
    steps: z.array(z.object({ stage: TrackStage, label: z.string(), at: ISODateTime.nullable(), note: z.string() })),
    purchasedAt: ISODateTime,
    expectedBy: ISODate.nullable().meta({ description: 'When the reward should be credited' }),
  })
  .meta({ id: 'TrackedPurchase' });
export type TrackedPurchase = z.infer<typeof TrackedPurchase>;

const T = 'Deals';

export const getHome = endpoint({
  id: 'deals.home',
  method: 'GET',
  path: '/deals/home',
  tag: T,
  summary: 'Grab Deals home: hero promos, categories, brands, top and in-store deals',
  response: z.object({
    promos: z.array(DealPromo),
    categories: z.array(DealCategory),
    brands: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), offer: z.string(), href: Href })),
    top: z.array(DealCard),
    instore: z.array(DealCard),
    savedCount: z.number().int(),
    tracker: z.object({ inProgress: z.number().int(), pendingInr: Inr, pendingPoints: Points }),
  }),
});

export const DealSort = z.enum(['best', 'ending', 'new']);

export const listDeals = endpoint({
  id: 'deals.list',
  method: 'GET',
  path: '/deals',
  tag: T,
  summary: 'Deals, filtered and sorted',
  description: '`sort`: best = highest reward value first, ending = ends soonest first, new = newest first.',
  query: Cursor.extend({
    category: DealCategoryId.optional(),
    mode: z.enum(['online', 'instore']).optional(),
    sort: DealSort.default('best'),
    q: z.string().optional(),
  }),
  response: page(DealCard).extend({ category: DealCategory.nullable() }),
});

export const getDeal = endpoint({
  id: 'deals.get',
  method: 'GET',
  path: '/deals/{id}',
  tag: T,
  summary: 'One deal with rewards, steps, terms and similar deals',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Deal,
});

export const activate = endpoint({
  id: 'deals.activate',
  method: 'POST',
  path: '/deals/{id}/activations',
  tag: T,
  summary: 'Activate a deal with the chosen reward',
  description: 'Returns a tracking id valid for 24 hours. Errors: 404 `not_found`, 410 `deal_ended`, 422 `reward_unavailable`.',
  params: z.object({ id: Id }),
  body: z.object({ reward: RewardKind }),
  response: Activation,
});

export const getActivation = endpoint({
  id: 'deals.activations.get',
  method: 'GET',
  path: '/deals/activations/{id}',
  tag: T,
  summary: 'One activation (the hand-off screen)',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Activation,
});

export const simulatePurchase = endpoint({
  id: 'deals.activations.purchase',
  method: 'POST',
  path: '/deals/activations/{id}/purchase',
  tag: T,
  summary: 'Demo only: record a purchase on this activation',
  description: 'In production the affiliate network posts purchases to the back end. The demo uses this to show tracking. Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  body: z.object({ amountInr: Inr }),
  response: TrackedPurchase,
});

export const listSaved = endpoint({
  id: 'deals.saved.list',
  method: 'GET',
  path: '/deals/saved',
  tag: T,
  summary: 'Saved deals, ending soonest first',
  response: z.array(DealCard),
});

export const save = endpoint({
  id: 'deals.saved.add',
  method: 'PUT',
  path: '/deals/saved/{id}',
  tag: T,
  summary: 'Save a deal',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Ok,
});

export const unsave = endpoint({
  id: 'deals.saved.remove',
  method: 'DELETE',
  path: '/deals/saved/{id}',
  tag: T,
  summary: 'Remove a saved deal',
  params: z.object({ id: Id }),
  response: Ok,
});

export const tracker = endpoint({
  id: 'deals.tracker',
  method: 'GET',
  path: '/deals/tracker',
  tag: T,
  summary: 'Tracked purchases and what they earn',
  response: z.object({
    summary: z.object({
      pending: z.object({ inr: Inr, points: Points }),
      credited: z.object({ inr: Inr, points: Points }),
      inProgress: z.number().int(),
    }),
    items: z.array(TrackedPurchase),
  }),
});
