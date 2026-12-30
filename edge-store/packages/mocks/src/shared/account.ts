import { account, auth, type Address, type Card, type Customer, type Preferences } from '@edge/api';
import { fail, handle } from '../runtime';
import { newId, resetAll, slice } from '../slice';

export const customer: Customer = {
  id: 'cus_aarav',
  name: 'Aarav Kapoor',
  firstName: 'Aarav',
  mobile: '+91 ••••• 43210',
  email: 'aarav.k•••@gmail.com',
  tier: 'Burgundy',
  memberSince: '2019-04-12',
  city: 'Mumbai',
};

const session = slice('session', () => ({ signedIn: true, pending: null as null | { requestId: string } }));

export const addressesSlice = slice<Address[]>('addresses', () => [
  { id: 'adr_home', label: 'Home', name: 'Aarav Kapoor', phone: '9820043210', line1: '1102, Sea Breeze, Carter Road', line2: 'Bandra West', landmark: 'Near Otters Club', city: 'Mumbai', state: 'Maharashtra', pincode: '400050', isDefault: true },
  { id: 'adr_work', label: 'Work', name: 'Aarav Kapoor', phone: '9820043210', line1: 'Level 9, One BKC', line2: 'Bandra Kurla Complex', city: 'Mumbai', state: 'Maharashtra', pincode: '400051', isDefault: false },
]);

export const cards: Card[] = [
  { id: 'card_burgundy', name: 'Axis Bank Burgundy Credit Card', kind: 'credit', network: 'Visa', last4: '4521', art: 'burgundy', earnRate: '15 pts per ₹200', isPrimary: true },
  { id: 'card_atlas', name: 'Axis Bank Atlas Credit Card', kind: 'credit', network: 'Mastercard', last4: '8817', art: 'atlas', earnRate: '5 EDGE Miles per ₹100', isPrimary: false },
  { id: 'card_debit', name: 'Burgundy Debit Card', kind: 'debit', network: 'RuPay', last4: '1043', art: 'debit', earnRate: '1 pt per ₹200', isPrimary: false },
];

const prefsSlice = slice<Preferences>('preferences', () => ({
  notifications: { push: true, sms: true, email: true, whatsapp: false },
  language: 'en',
  reduceMotion: false,
  offers: true,
}));

// ---------- auth ----------
handle(auth.session, () => ({ signedIn: session.get().signedIn, customer: session.get().signedIn ? { name: customer.name, maskedMobile: customer.mobile } : null }));
handle(auth.sendOtp, () => {
  const requestId = newId('otp');
  session.update((s) => {
    s.pending = { requestId };
  });
  return { requestId, maskedMobile: customer.mobile, resendInSec: 30, expiresInSec: 180 };
});
handle(auth.verifyOtp, ({ body }) => {
  if (body.otp === '000000') fail(401, 'otp_invalid', 'That OTP is not right. Try again.');
  session.update((s) => {
    s.signedIn = true;
    s.pending = null;
  });
  return { token: `demo.${body.requestId}`, customer: { name: customer.name, maskedMobile: customer.mobile } };
});
handle(auth.logout, () => {
  session.update((s) => {
    s.signedIn = false;
  });
  return { ok: true as const };
});

// ---------- account ----------
handle(account.me, () => customer);

handle(account.listAddresses, () => addressesSlice.get());
handle(account.createAddress, ({ body }) => {
  const a: Address = { ...body, id: newId('adr') };
  addressesSlice.update((l) => {
    if (a.isDefault) l.forEach((x) => (x.isDefault = false));
    l.push(a);
  });
  return a;
});
handle(account.updateAddress, ({ params, body }) => {
  let out: Address | undefined;
  addressesSlice.update((l) => {
    const i = l.findIndex((x) => x.id === params.id);
    if (i < 0) return;
    if (body.isDefault) l.forEach((x) => (x.isDefault = false));
    l[i] = out = { ...body, id: params.id };
  });
  if (!out) fail(404, 'not_found', 'Address not found');
  return out;
});
handle(account.deleteAddress, ({ params }) => {
  addressesSlice.update((l) => {
    const i = l.findIndex((x) => x.id === params.id);
    if (i >= 0) l.splice(i, 1);
    if (l.length && !l.some((x) => x.isDefault)) l[0]!.isDefault = true;
  });
  return { ok: true as const };
});

handle(account.listCards, () => cards);

handle(account.getPreferences, () => prefsSlice.get());
handle(account.updatePreferences, ({ body }) => {
  prefsSlice.set(body);
  return body;
});

handle(account.resetDemo, () => {
  resetAll();
  return { ok: true as const };
});
