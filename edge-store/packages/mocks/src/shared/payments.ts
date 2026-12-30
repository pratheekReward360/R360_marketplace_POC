import { payments, type PaymentIntent, type PaymentPurposeKind, type Txn } from '@edge/api';
import { EMI_MIN_INR, EMI_MONTHS, inrToPoints, OTP_THRESHOLD_POINTS } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, slice } from '../slice';
import { cards } from './account';
import { balance, spendPoints } from './wallet';

/**
 * Shared checkout. A domain registers what happens when its draft is paid:
 *
 *   onPaid('store_order', (refId) => drafts[refId]?.totalPoints, (refId, intent) => {
 *     const order = createOrder(refId)                 // the domain's own record
 *     recordOrder({...})                                // shows in My orders
 *     return { orderId: order.id, href: `/orders/${order.id}`, title: 'Milton bottle' }
 *   })
 *
 * Demo rules: OTP "000000" is wrong, anything else works. A saved card needs no CVV; if one is sent, "000" is declined.
 */

type Result = NonNullable<PaymentIntent['result']>;
type Fulfiller = (refId: string, intent: PaymentIntent) => Result;
/** The points the draft costs now; undefined when the draft has gone (the fulfiller then says why). */
type Due = (refId: string) => number | undefined;
const fulfillers = new Map<PaymentPurposeKind, { fn: Fulfiller; due: Due }>();

export function onPaid(kind: PaymentPurposeKind, due: Due, fn: Fulfiller) {
  fulfillers.set(kind, { fn, due });
}

const intents = slice<Record<string, PaymentIntent>>('payments', () => ({}));

const CATEGORY: Record<PaymentPurposeKind, Txn['category']> = {
  store_order: 'store',
};

const OTP = { sentTo: '+91 ••••• 43210', expiresInSec: 180, resendInSec: 30 };

const MAX_TRIES = 3;
const TOO_MANY = 'Too many wrong tries. Send a new OTP.';
/** When each payment's code went out, and the wrong tries since. */
const codes = slice<Record<string, { at: number; wrong: number }>>('payments.codes', () => ({}));
const newCode = (id: string) =>
  codes.update((m) => {
    m[id] = { at: Date.now(), wrong: 0 };
  });

function checkCode(id: string, otp: string) {
  const c = codes.get()[id] ?? { at: Date.now(), wrong: 0 };
  if ((Date.now() - c.at) / 1000 > OTP.expiresInSec) fail(410, 'otp_expired', 'That OTP has expired. Send a new one.');
  if (c.wrong >= MAX_TRIES) fail(429, 'otp_locked', TOO_MANY);
  if (otp !== '000000') return;
  const left = MAX_TRIES - c.wrong - 1;
  codes.update((m) => {
    m[id] = { ...c, wrong: c.wrong + 1 };
  });
  if (!left) fail(429, 'otp_locked', TOO_MANY);
  fail(401, 'otp_invalid', `That OTP is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
}

/** What a payment is for, by its id. */
export const kindOf = (id: string): PaymentPurposeKind | undefined => intents.get()[id]?.purpose.kind;

function save(i: PaymentIntent) {
  intents.update((m) => {
    m[i.id] = i;
  });
  return i;
}

/** Before anything is booked, and again at the OTP: another tab may have paid or spent the points meanwhile. */
function check(i: Pick<PaymentIntent, 'purpose' | 'totalPoints' | 'split'>) {
  const { kind, refId } = i.purpose;
  if (Object.values(intents.get()).some((x) => x.status === 'succeeded' && x.purpose.kind === kind && x.purpose.refId === refId)) fail(409, 'already_paid', 'You’ve already paid for this. It’s in My orders.');
  if (i.split.points > balance()) fail(402, 'insufficient_points', 'You don’t have enough points for this any more. Nothing was charged.');
  const due = fulfillers.get(kind)?.due(refId);
  if (due !== undefined && due !== i.totalPoints) fail(409, 'price_changed', 'The total has changed. Check it and pay again. Nothing was charged.');
}

function complete(i: PaymentIntent): PaymentIntent {
  const f = fulfillers.get(i.purpose.kind);
  if (!f) fail(501, 'not_implemented', `No fulfilment for ${i.purpose.kind} yet`);
  check(i);
  const result = f.fn(i.purpose.refId, i);
  if (i.split.points > 0) {
    spendPoints(i.split.points, {
      category: CATEGORY[i.purpose.kind],
      title: result.title,
      subtitle: i.split.inr > 0 ? `Points + ₹${i.split.inr.toLocaleString('en-IN')} on card` : 'Paid with points',
      ref: { kind: i.purpose.kind, id: result.orderId, href: result.href.replace(/\?(new|changed)=1$/, '') },
    });
  }
  return save({ ...i, status: 'succeeded', otp: null, result });
}

handle(payments.createIntent, ({ body }) => {
  const { purpose, totalPoints, split } = body;
  check(body);
  const covered = split.points + inrToPoints(split.inr);
  if (Math.abs(covered - totalPoints) > 10) fail(422, 'invalid_split', 'Points and card don’t add up to the total. Nothing was charged.');
  if (split.inr > 0 && !split.cardId) fail(422, 'card_required', 'Pick a card for the rupee part');

  if (split.emiMonths !== undefined) {
    const ok = split.inr >= EMI_MIN_INR && (EMI_MONTHS as readonly number[]).includes(split.emiMonths) && cards.find((c) => c.id === split.cardId)?.kind === 'credit';
    if (!ok) fail(422, 'emi_not_available', 'EMI works on credit cards, when the card part is ₹5,000 or more.');
  }

  const base: PaymentIntent = { id: newId('pi'), status: 'processing', purpose, totalPoints, split, otp: null, failure: null, result: null };
  newCode(base.id);
  if (split.inr > 0) return save({ ...base, status: 'requires_card_auth', otp: OTP });
  if (split.points >= OTP_THRESHOLD_POINTS) return save({ ...base, status: 'requires_otp', otp: OTP });
  return complete(base);
});

handle(payments.confirmIntent, ({ params, body }) => {
  let i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  if (i.status === 'succeeded') return i;
  // The card picked in the confirm step is the one that pays.
  if (body.cardId && i.split.inr > 0 && !i.split.emiMonths) i = { ...i, split: { ...i.split, cardId: body.cardId } };
  if (i.status === 'requires_card_auth') {
    if (body.cvv === '000') return save({ ...i, status: 'failed', failure: { code: 'card_declined', message: 'Your bank declined this payment. Nothing was charged.' } });
  }
  if (i.status === 'requires_otp' || i.status === 'requires_card_auth') {
    if (!body.otp) fail(422, 'otp_required', 'Enter the OTP');
    checkCode(i.id, body.otp);
  }
  return complete(i);
});

handle(payments.resendOtp, ({ params }) => {
  const i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  if (i.status !== 'requires_otp' && i.status !== 'requires_card_auth') fail(409, 'otp_not_needed', 'This payment no longer needs an OTP.');
  newCode(i.id);
  return save({ ...i, otp: OTP });
});

handle(payments.getIntent, ({ params }) => {
  const i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  return i;
});
