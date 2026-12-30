import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, ISODate, ISODateTime, Price, Status } from './common';

/**
 * Subscriptions — every OTT / music / membership renewal in one place.
 * Customers can renew with points automatically, pause or cancel, buy new plans with points,
 * and track subscriptions we detect in their Axis card spends.
 */

export const SubCategory = z.enum(['video', 'music', 'reading', 'memberships', 'productivity']).meta({ id: 'SubscriptionCategory' });
export type SubCategory = z.infer<typeof SubCategory>;

export const SubStatus = z.enum(['active', 'paused', 'cancelled']).meta({ id: 'SubscriptionStatus' });
export type SubStatus = z.infer<typeof SubStatus>;

export const Subscription = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Netflix' }),
    logo: z.string(),
    category: SubCategory,
    plan: z.object({
      name: z.string().meta({ example: 'Premium' }),
      priceInr: z.number(),
      cycle: z.enum(['monthly', 'quarterly', 'yearly']),
      features: z.array(z.string()),
    }),
    monthlyInr: z.number().meta({ description: 'Price normalised to a month (yearly ÷ 12)' }),
    status: SubStatus,
    renewsOn: ISODate.nullable().meta({ description: 'Next charge; null when paused or cancelled' }),
    renewsInDays: z.number().int().nullable(),
    startedOn: ISODate,
    payWithPoints: z.boolean().meta({ description: 'Renew using EDGE REWARD Points automatically' }),
    renewalPoints: z.number().int().meta({ description: 'Points needed for the next renewal' }),
    card: z.object({ id: Id, name: z.string(), last4: z.string() }).meta({ description: 'Card charged when not paying with points' }),
    lastUsedDaysAgo: z.number().int().nullable().meta({ description: 'From the linked app; null when unknown' }),
    pause: z.object({ from: ISODate, until: ISODate, reason: z.string() }).nullable(),
    cancel: z.object({ effectiveOn: ISODate, reason: z.string() }).nullable(),
    source: z.enum(['edge', 'card']).meta({ description: '`edge` = bought with points here; `card` = tracked from card spends' }),
    href: Href,
  })
  .meta({ id: 'Subscription' });
export type Subscription = z.infer<typeof Subscription>;

export const Renewal = z
  .object({
    id: Id,
    on: ISODate,
    amountInr: z.number(),
    paid: z.object({ points: z.number().int(), inr: z.number() }),
    via: z.string().meta({ example: 'Burgundy Credit Card •••• 4521' }),
    status: Status,
  })
  .meta({ id: 'SubscriptionRenewal' });
export type Renewal = z.infer<typeof Renewal>;

export const SubInsight = z
  .object({
    subscriptionId: Id,
    text: z.string(),
    saveInr: z.number().nullable(),
    action: z.enum(['pause', 'pay_with_points']),
    actionLabel: z.string(),
    href: Href,
  })
  .meta({ id: 'SubscriptionInsight' });
export type SubInsight = z.infer<typeof SubInsight>;

export const SubsOverview = z
  .object({
    monthlyInr: z.number().meta({ description: 'Active subscriptions, per month' }),
    yearlyInr: z.number(),
    activeCount: z.number().int(),
    pausedSavingInr: z.number().meta({ description: 'Saved per month by paused plans' }),
    items: z.array(Subscription).meta({ description: 'Active first (by next renewal), then paused, then cancelled' }),
    next30: z.object({
      totalInr: z.number(),
      pointsInr: z.number().meta({ description: 'Part that will renew with points' }),
      items: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), on: ISODate, inDays: z.number().int(), amountInr: z.number(), payWithPoints: z.boolean(), href: Href })),
    }),
    insight: SubInsight.nullable(),
    detectedCount: z.number().int().meta({ description: 'Card subscriptions found but not tracked yet' }),
  })
  .meta({ id: 'SubscriptionsOverview' });
export type SubsOverview = z.infer<typeof SubsOverview>;

export const PlanOption = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Premium · 3 months' }),
    tier: z.string().meta({ example: 'Premium' }),
    months: z.number().int(),
    priceInr: z.number(),
    price: Price,
    perMonthInr: z.number(),
    features: z.array(z.string()),
    badge: z.string().nullable().meta({ example: 'Save 17%' }),
  })
  .meta({ id: 'SubscriptionPlanOption' });
export type PlanOption = z.infer<typeof PlanOption>;

export const Plan = z
  .object({
    id: Id,
    name: z.string(),
    logo: z.string(),
    category: SubCategory,
    tagline: z.string(),
    from: Price.meta({ description: 'Cheapest option, per month' }),
    options: z.array(PlanOption),
    howItWorks: z.array(z.string()),
    ownedId: Id.nullable().meta({ description: 'Set when the customer already has this subscription' }),
    href: Href,
  })
  .meta({ id: 'SubscriptionPlan' });
export type Plan = z.infer<typeof Plan>;

export const Detected = z
  .object({
    id: Id,
    name: z.string(),
    logo: z.string(),
    category: SubCategory,
    amountInr: z.number(),
    cycle: z.enum(['monthly', 'quarterly', 'yearly']),
    lastChargedOn: ISODate,
    charges: z.number().int().meta({ description: 'Times we have seen this charge' }),
    card: z.object({ name: z.string(), last4: z.string() }),
    tracked: z.boolean(),
  })
  .meta({ id: 'DetectedSubscription' });
export type Detected = z.infer<typeof Detected>;

export const SubDraft = z
  .object({ id: Id, planId: Id, optionId: Id, title: z.string(), totalPoints: z.number().int(), expiresAt: ISODateTime })
  .meta({ id: 'SubscriptionDraft' });

const T = 'Subscriptions';

export const overview = endpoint({
  id: 'subscriptions.overview',
  method: 'GET',
  path: '/subscriptions',
  tag: T,
  summary: 'Monthly spend, every subscription, renewals in the next 30 days, AHA! insight',
  response: SubsOverview,
});

export const get = endpoint({
  id: 'subscriptions.get',
  method: 'GET',
  path: '/subscriptions/{id}',
  tag: T,
  summary: 'One subscription with renewal history',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Subscription.extend({ renewals: z.array(Renewal), yearlyInr: z.number() }),
});

export const payWithPoints = endpoint({
  id: 'subscriptions.payWithPoints',
  method: 'PUT',
  path: '/subscriptions/{id}/pay-with-points',
  tag: T,
  summary: 'Renew with points automatically (falls back to the card if the balance is short)',
  params: z.object({ id: Id }),
  body: z.object({ enabled: z.boolean() }),
  response: Subscription,
});

export const pause = endpoint({
  id: 'subscriptions.pause',
  method: 'POST',
  path: '/subscriptions/{id}/pause',
  tag: T,
  summary: 'Pause a subscription',
  description: 'Errors: 409 `not_active`.',
  params: z.object({ id: Id }),
  body: z.object({ reason: z.string().min(1), from: z.enum(['today', 'next_renewal']), months: z.number().int().min(1).max(3) }),
  response: Subscription,
});

export const resume = endpoint({
  id: 'subscriptions.resume',
  method: 'POST',
  path: '/subscriptions/{id}/resume',
  tag: T,
  summary: 'Resume a paused subscription, or undo a cancellation that has not taken effect',
  description: 'Errors: 409 `not_paused`.',
  params: z.object({ id: Id }),
  response: Subscription,
});

export const cancel = endpoint({
  id: 'subscriptions.cancel',
  method: 'POST',
  path: '/subscriptions/{id}/cancel',
  tag: T,
  summary: 'Cancel a subscription',
  description: 'Errors: 409 `already_cancelled`.',
  params: z.object({ id: Id }),
  body: z.object({ reason: z.string().min(1), effective: z.enum(['end_of_cycle', 'today']) }),
  response: Subscription,
});

export const plans = endpoint({
  id: 'subscriptions.plans.list',
  method: 'GET',
  path: '/subscriptions/plans',
  tag: T,
  summary: 'Plans you can buy with points',
  query: z.object({ category: SubCategory.optional() }),
  response: z.object({ categories: z.array(z.object({ id: SubCategory, name: z.string(), count: z.number().int() })), items: z.array(Plan) }),
});

export const plan = endpoint({
  id: 'subscriptions.plans.get',
  method: 'GET',
  path: '/subscriptions/plans/{id}',
  tag: T,
  summary: 'One plan and its options',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Plan,
});

export const createDraft = endpoint({
  id: 'subscriptions.drafts.create',
  method: 'POST',
  path: '/subscriptions/drafts',
  tag: T,
  summary: 'Hold a plan purchase before checkout',
  description: 'Errors: 404 `not_found`, 409 `already_active`.',
  body: z.object({ planId: Id, optionId: Id, autoRenewWithPoints: z.boolean() }),
  response: SubDraft,
});

export const detected = endpoint({
  id: 'subscriptions.detected.list',
  method: 'GET',
  path: '/subscriptions/detected',
  tag: T,
  summary: 'Recurring charges found in your Axis card spends',
  response: z.array(Detected),
});

export const track = endpoint({
  id: 'subscriptions.detected.track',
  method: 'POST',
  path: '/subscriptions/detected/track',
  tag: T,
  summary: 'Start tracking detected subscriptions',
  body: z.object({ ids: z.array(Id).min(1) }),
  response: z.object({ tracked: z.array(Subscription) }),
});
