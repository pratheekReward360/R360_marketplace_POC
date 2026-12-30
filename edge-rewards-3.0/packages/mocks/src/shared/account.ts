import { account, auth, type Address, type Card, type Customer, type Membership, type Preferences, type Traveller } from '@edge/api';
import { fail, handle } from '../runtime';
import { newId, nowIso, resetAll, slice } from '../slice';
import { dayIn, isoIn } from '../util';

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

export const travellersSlice = slice<Traveller[]>('travellers', () => [
  { id: 'tr_self', isSelf: true, title: 'Mr', firstName: 'Aarav', lastName: 'Kapoor', dob: '1988-03-14', gender: 'male', type: 'adult', nationality: 'Indian', passport: { number: 'Z••••• 4821', expiry: '2031-06-30' }, frequentFlyer: { airline: '6E', number: '•••• 7781' } },
  { id: 'tr_riya', isSelf: false, title: 'Mrs', firstName: 'Riya', lastName: 'Kapoor', dob: '1990-11-02', gender: 'female', type: 'adult', nationality: 'Indian' },
  { id: 'tr_kabir', isSelf: false, title: 'Mstr', firstName: 'Kabir', lastName: 'Kapoor', dob: '2018-07-21', gender: 'male', type: 'child', nationality: 'Indian' },
]);

export const cards: Card[] = [
  { id: 'card_burgundy', name: 'Axis Bank Burgundy Credit Card', kind: 'credit', network: 'Visa', last4: '4521', art: 'burgundy', earnRate: '15 pts per ₹200', isPrimary: true, bill: { totalDueInr: 18420, minDueInr: 920, dueOn: dayIn(13) } },
  { id: 'card_atlas', name: 'Axis Bank Atlas Credit Card', kind: 'credit', network: 'Mastercard', last4: '8817', art: 'atlas', earnRate: '5 EDGE Miles per ₹100', isPrimary: false, bill: { totalDueInr: 6240, minDueInr: 320, dueOn: dayIn(18) } },
  { id: 'card_debit', name: 'Burgundy Debit Card', kind: 'debit', network: 'RuPay', last4: '1043', art: 'debit', earnRate: '1 pt per ₹200', isPrimary: false, bill: null },
];

export const membershipsSlice = slice<Membership[]>('memberships', () => [
  { id: 'mem_ai', partnerId: 'air-india-maharaja', programme: 'Air India Maharaja Club', memberNumber: '•••• 2290', nameOnAccount: 'Aarav Kapoor', linkedAt: isoIn(-120) },
  { id: 'mem_sq', partnerId: 'krisflyer', programme: 'Singapore Airlines KrisFlyer', memberNumber: '•••• 6614', nameOnAccount: 'Aarav Kapoor', linkedAt: isoIn(-70) },
]);

const prefsSlice = slice<Preferences>('preferences', () => ({
  notifications: { push: true, sms: true, email: true, whatsapp: false },
  language: 'en',
  reduceMotion: false,
  offers: true,
}));

const PROGRAMMES: Record<string, string> = {
  'indigo-bluchip': 'IndiGo BluChip',
  'air-india-maharaja': 'Air India Maharaja Club',
  krisflyer: 'Singapore Airlines KrisFlyer',
  'etihad-guest': 'Etihad Guest',
  'flying-blue': 'Air France KLM Flying Blue',
  'marriott-bonvoy': 'Marriott Bonvoy',
  'hilton-honors': 'Hilton Honors',
};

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

handle(account.listTravellers, () => travellersSlice.get());
handle(account.createTraveller, ({ body }) => {
  const t: Traveller = { ...body, id: newId('tr'), isSelf: false };
  travellersSlice.update((l) => {
    l.push(t);
  });
  return t;
});
handle(account.updateTraveller, ({ params, body }) => {
  let out: Traveller | undefined;
  travellersSlice.update((l) => {
    const i = l.findIndex((x) => x.id === params.id);
    if (i >= 0) l[i] = out = { ...body, id: params.id, isSelf: l[i]!.isSelf };
  });
  if (!out) fail(404, 'not_found', 'Traveller not found');
  return out;
});
handle(account.deleteTraveller, ({ params }) => {
  travellersSlice.update((l) => {
    const i = l.findIndex((x) => x.id === params.id && !x.isSelf);
    if (i >= 0) l.splice(i, 1);
  });
  return { ok: true as const };
});

handle(account.listCards, () => cards);

handle(account.listMemberships, () => membershipsSlice.get());
handle(account.linkMembership, ({ body }) => {
  if (body.lastName.trim().toLowerCase() !== 'kapoor') fail(409, 'name_mismatch', 'The last name does not match the name on this programme account.');
  const existing = membershipsSlice.get().find((m) => m.partnerId === body.partnerId);
  if (existing) return existing;
  const m: Membership = {
    id: newId('mem'),
    partnerId: body.partnerId,
    programme: PROGRAMMES[body.partnerId] ?? body.partnerId,
    memberNumber: `•••• ${body.memberNumber.slice(-4)}`,
    nameOnAccount: customer.name,
    linkedAt: nowIso(),
  };
  membershipsSlice.update((l) => {
    l.push(m);
  });
  return m;
});
handle(account.unlinkMembership, ({ params }) => {
  membershipsSlice.update((l) => {
    const i = l.findIndex((x) => x.id === params.id);
    if (i >= 0) l.splice(i, 1);
  });
  return { ok: true as const };
});

handle(account.getPreferences, () => prefsSlice.get());
handle(account.updatePreferences, ({ body }) => {
  prefsSlice.set(body);
  return body;
});

handle(account.resetDemo, () => {
  resetAll();
  return { ok: true as const };
});
