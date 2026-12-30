import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Cursor, Href, Id, ISODateTime, Status, page } from './common';

/**
 * Points/Miles Transfer — move EDGE Miles to airline and hotel loyalty programmes.
 * Flow: link membership (account.memberships.link) → create transfer (requires_otp) → confirm with OTP
 * → submitted → sent to partner → credited. Linked status comes from `account.memberships.list`.
 */

export const Partner = z
  .object({
    id: Id.meta({ example: 'krisflyer' }),
    name: z.string().meta({ example: 'Singapore Airlines' }),
    programme: z.string().meta({ example: 'KrisFlyer' }),
    kind: z.enum(['airline', 'hotel']),
    logo: z.string(),
    image: z.string().meta({ description: 'Destination photo' }),
    unit: z.string().meta({ example: 'KrisFlyer miles' }),
    ratio: z.object({ edge: z.number().int(), partner: z.number().int() }).meta({ description: 'EDGE Miles : partner units, e.g. 1 : 2' }),
    alliance: z.string().nullable().meta({ example: 'Star Alliance' }),
    eta: z.string().meta({ example: 'Usually within 24 hours' }),
    about: z.string(),
    sweetSpot: z.string().meta({ description: 'A good use of these miles' }),
    memberNumber: z.object({ label: z.string(), placeholder: z.string(), hint: z.string() }),
  })
  .meta({ id: 'MilesPartner' });
export type Partner = z.infer<typeof Partner>;

export const Limits = z
  .object({
    minMiles: z.number().int().meta({ example: 1000 }),
    yearlyCap: z.number().int().meta({ description: 'Most EDGE Miles you can transfer per calendar year' }),
    usedThisYear: z.number().int(),
  })
  .meta({ id: 'MilesLimits' });
export type Limits = z.infer<typeof Limits>;

export const TransferStage = z.enum(['submitted', 'sent_to_partner', 'credited']);
export type TransferStage = z.infer<typeof TransferStage>;

export const Transfer = z
  .object({
    id: Id.meta({ example: 'tr_SQ1' }),
    partner: Partner.pick({ id: true, name: true, programme: true, logo: true, unit: true, kind: true }),
    miles: z.number().int().meta({ description: 'EDGE Miles sent' }),
    partnerMiles: z.number().int().meta({ description: 'Partner units received' }),
    memberNumber: z.string().meta({ description: 'Masked' }),
    nameOnAccount: z.string(),
    state: z.enum(['requires_otp', 'submitted', 'sent_to_partner', 'credited', 'failed']),
    status: Status,
    otp: z.object({ sentTo: z.string(), expiresInSec: z.number().int(), resendInSec: z.number().int() }).nullable(),
    steps: z.array(z.object({ stage: TransferStage, label: z.string(), note: z.string(), at: ISODateTime.nullable() })),
    partnerRef: z.string().nullable().meta({ description: 'Reference from the partner once sent' }),
    createdAt: ISODateTime,
    href: Href,
  })
  .meta({ id: 'MilesTransfer' });
export type Transfer = z.infer<typeof Transfer>;

const T = 'Miles';

export const overview = endpoint({
  id: 'miles.overview',
  method: 'GET',
  path: '/miles',
  tag: T,
  summary: 'Transfer partners, limits and recent transfers',
  response: z.object({ partners: z.array(Partner), limits: Limits, recent: z.array(Transfer) }),
});

export const getPartner = endpoint({
  id: 'miles.partners.get',
  method: 'GET',
  path: '/miles/partners/{id}',
  tag: T,
  summary: 'One transfer partner with your limits',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: z.object({ partner: Partner, limits: Limits }),
});

export const createTransfer = endpoint({
  id: 'miles.transfers.create',
  method: 'POST',
  path: '/miles/transfers',
  tag: T,
  summary: 'Start a transfer — sends an OTP',
  description:
    'Returns a transfer in `requires_otp`. Errors: 402 `insufficient_miles`, 409 `not_linked` (link the membership first), 422 `below_minimum`, 422 `over_yearly_limit`.',
  body: z.object({ partnerId: Id, miles: z.number().int().positive() }),
  response: Transfer,
});

export const confirmTransfer = endpoint({
  id: 'miles.transfers.confirm',
  method: 'POST',
  path: '/miles/transfers/{id}/confirm',
  tag: T,
  summary: 'Confirm a transfer with the OTP',
  description: 'Errors: 401 `otp_invalid`, 410 `otp_expired`, 409 `already_confirmed`, 402 `insufficient_miles`.',
  params: z.object({ id: Id }),
  body: z.object({ otp: z.string().length(6) }),
  response: Transfer,
});

export const resendOtp = endpoint({
  id: 'miles.transfers.resendOtp',
  method: 'POST',
  path: '/miles/transfers/{id}/otp',
  tag: T,
  summary: 'Send the OTP again',
  description: 'Errors: 409 `already_confirmed`, 429 `too_soon`.',
  params: z.object({ id: Id }),
  response: Transfer,
});

export const getTransfer = endpoint({
  id: 'miles.transfers.get',
  method: 'GET',
  path: '/miles/transfers/{id}',
  tag: T,
  summary: 'One transfer with its live status',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Transfer,
});

export const listTransfers = endpoint({
  id: 'miles.transfers.list',
  method: 'GET',
  path: '/miles/transfers',
  tag: T,
  summary: 'Transfer history, newest first (confirmed transfers only)',
  query: Cursor.extend({ state: z.enum(['in_progress', 'credited']).optional() }),
  response: page(Transfer).extend({ totals: z.object({ miles: z.number().int(), count: z.number().int() }) }),
});
