import { payments, type PaymentIntent, type PaymentPurposeKind, type Txn } from '@edge/api';
import { inrToPoints, OTP_THRESHOLD_POINTS } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, slice } from '../slice';
import { balance, spendPoints } from './wallet';

/**
 * Shared checkout. A domain registers what happens when its draft is paid:
 *
 *   onPaid('voucher', (refId, intent) => {
 *     const order = createVoucherOrder(refId)          // the domain's own record
 *     recordOrder({...})                                // shows in My orders
 *     return { orderId: order.id, href: `/vouchers/orders/${order.id}`, title: 'Flipkart e-voucher' }
 *   })
 *
 * Demo rules: OTP "000000" is wrong, CVV "000" is declined, anything else works.
 */

type Result = NonNullable<PaymentIntent['result']>;
type Fulfiller = (refId: string, intent: PaymentIntent) => Result;
const fulfillers = new Map<PaymentPurposeKind, Fulfiller>();

export function onPaid(kind: PaymentPurposeKind, fn: Fulfiller) {
  fulfillers.set(kind, fn);
}

const intents = slice<Record<string, PaymentIntent>>('payments', () => ({}));

const CATEGORY: Record<PaymentPurposeKind, Txn['category']> = {
  flight: 'travel',
  hotel: 'travel',
  experience: 'travel',
  store_order: 'store',
  voucher: 'vouchers',
  bill: 'bills',
  card_bill: 'bills',
  subscription: 'subscriptions',
};

const OTP = { sentTo: '+91 ••••• 43210', expiresInSec: 180, resendInSec: 30 };

function save(i: PaymentIntent) {
  intents.update((m) => {
    m[i.id] = i;
  });
  return i;
}

function complete(i: PaymentIntent): PaymentIntent {
  const fn = fulfillers.get(i.purpose.kind);
  if (!fn) fail(501, 'not_implemented', `No fulfilment for ${i.purpose.kind} yet`);
  const result = fn(i.purpose.refId, i);
  if (i.split.points > 0) {
    spendPoints(i.split.points, {
      category: CATEGORY[i.purpose.kind],
      title: result.title,
      subtitle: i.split.inr > 0 ? `Points + ₹${i.split.inr.toLocaleString('en-IN')} on card` : 'Paid with points',
      ref: { kind: i.purpose.kind, id: result.orderId, href: result.href },
    });
  }
  return save({ ...i, status: 'succeeded', otp: null, result });
}

handle(payments.createIntent, ({ body }) => {
  const { purpose, totalPoints, split } = body;
  if (split.points > balance()) fail(402, 'insufficient_points', 'Not enough EDGE REWARD Points for this split');
  const covered = split.points + inrToPoints(split.inr);
  if (covered + 10 < totalPoints) fail(422, 'invalid_split', 'Points and card do not cover the total');
  if (split.inr > 0 && !split.cardId) fail(422, 'card_required', 'Pick a card for the rupee part');

  const base: PaymentIntent = { id: newId('pi'), status: 'processing', purpose, totalPoints, split, otp: null, failure: null, result: null };
  if (split.inr > 0) return save({ ...base, status: 'requires_card_auth', otp: OTP });
  if (split.points >= OTP_THRESHOLD_POINTS) return save({ ...base, status: 'requires_otp', otp: OTP });
  return complete(base);
});

handle(payments.confirmIntent, ({ params, body }) => {
  const i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  if (i.status === 'succeeded') return i;
  if (i.status === 'requires_card_auth') {
    if (!body.cvv) fail(422, 'cvv_required', 'Enter the card CVV');
    if (body.cvv === '000') return save({ ...i, status: 'failed', failure: { code: 'card_declined', message: 'Your bank declined this payment. Nothing was charged.' } });
  }
  if (i.status === 'requires_otp' || i.status === 'requires_card_auth') {
    if (!body.otp) fail(422, 'otp_required', 'Enter the OTP');
    if (body.otp === '000000') fail(401, 'otp_invalid', 'That OTP is not right. Try again.');
  }
  return complete(i);
});

handle(payments.resendOtp, ({ params }) => {
  const i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  return save({ ...i, otp: OTP });
});

handle(payments.getIntent, ({ params }) => {
  const i = intents.get()[params.id];
  if (!i) fail(404, 'not_found', 'Payment not found');
  return i;
});
