import * as z from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, PaySplit, Points } from './common';

/**
 * One payment flow for every journey:
 *  1. The domain creates a draft (cart checkout, buy now…) and gets a `refId`.
 *  2. Client creates a payment intent with the points + card split.
 *  3. If needed, the customer confirms with an OTP (points ≥ 50,000) or card authentication (any card part).
 *  4. On success the back end fulfils the draft and returns where to go next.
 */

export const PaymentPurposeKind = z.enum(['store_order']);
export type PaymentPurposeKind = z.infer<typeof PaymentPurposeKind>;

export const PaymentPurpose = z
  .object({ kind: PaymentPurposeKind, refId: Id.meta({ description: 'Draft id returned by the domain' }), title: z.string() })
  .meta({ id: 'PaymentPurpose' });

export const PaymentIntent = z
  .object({
    id: Id,
    status: z.enum(['requires_otp', 'requires_card_auth', 'processing', 'succeeded', 'failed']),
    purpose: PaymentPurpose,
    totalPoints: Points,
    split: PaySplit,
    otp: z.object({ sentTo: z.string(), expiresInSec: z.number().int(), resendInSec: z.number().int() }).nullable(),
    failure: z.object({ code: z.string(), message: z.string() }).nullable(),
    result: z.object({ orderId: Id, href: Href, title: z.string() }).nullable(),
  })
  .meta({ id: 'PaymentIntent' });
export type PaymentIntent = z.infer<typeof PaymentIntent>;

const T = 'Payments';

export const createIntent = endpoint({
  id: 'payments.create',
  method: 'POST',
  path: '/payments/intents',
  tag: T,
  summary: 'Start paying for a draft with points + card',
  description: 'Errors: 402 `insufficient_points`, 409 `draft_expired`, 422 `invalid_split`, 422 `emi_not_available`.',
  body: z.object({ purpose: PaymentPurpose, totalPoints: Points, split: PaySplit }),
  response: PaymentIntent,
});

export const confirmIntent = endpoint({
  id: 'payments.confirm',
  method: 'POST',
  path: '/payments/intents/{id}/confirm',
  tag: T,
  summary: 'Confirm with OTP (points) and/or the bank OTP for a saved card (CVV only for a new card)',
  description: 'Errors: 401 `otp_invalid`, 410 `otp_expired`, 402 `card_declined`.',
  params: z.object({ id: Id }),
  body: z.object({ otp: z.string().length(6).optional(), cvv: z.string().min(3).max(4).optional(), cardId: Id.optional().meta({ description: 'The card picked while confirming, when it differs from the split' }) }),
  response: PaymentIntent,
});

export const resendOtp = endpoint({
  id: 'payments.resendOtp',
  method: 'POST',
  path: '/payments/intents/{id}/otp',
  tag: T,
  summary: 'Send the OTP again',
  params: z.object({ id: Id }),
  response: PaymentIntent,
});

export const getIntent = endpoint({
  id: 'payments.get',
  method: 'GET',
  path: '/payments/intents/{id}',
  tag: T,
  summary: 'Payment status',
  params: z.object({ id: Id }),
  response: PaymentIntent,
});
