import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Id, ISODate, ISODateTime, Ok } from './common';

export const Tier = z.enum(['Burgundy Private', 'Burgundy', 'Priority', 'Classic']).meta({ id: 'Tier' });

export const Customer = z
  .object({
    id: Id,
    name: z.string(),
    firstName: z.string(),
    mobile: z.string().meta({ description: 'Masked, e.g. +91 ••••• 43210' }),
    email: z.string(),
    tier: Tier,
    memberSince: ISODate,
    city: z.string(),
  })
  .meta({ id: 'Customer' });
export type Customer = z.infer<typeof Customer>;

export const AddressInput = z.object({
  label: z.enum(['Home', 'Work', 'Other']),
  name: z.string().min(2),
  phone: z.string().min(10),
  line1: z.string().min(3),
  line2: z.string().optional(),
  landmark: z.string().optional(),
  city: z.string().min(2),
  state: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/),
  isDefault: z.boolean().default(false),
});
export const Address = AddressInput.extend({ id: Id }).meta({ id: 'Address' });
export type Address = z.infer<typeof Address>;

export const TravellerInput = z.object({
  title: z.enum(['Mr', 'Ms', 'Mrs', 'Mstr', 'Miss']),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  dob: ISODate,
  gender: z.enum(['male', 'female', 'other']),
  type: z.enum(['adult', 'child', 'infant']),
  nationality: z.string().default('Indian'),
  passport: z.object({ number: z.string(), expiry: ISODate }).optional(),
  frequentFlyer: z.object({ airline: z.string(), number: z.string() }).optional(),
});
export const Traveller = TravellerInput.extend({ id: Id, isSelf: z.boolean() }).meta({ id: 'Traveller' });
export type Traveller = z.infer<typeof Traveller>;

export const Card = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Axis Bank Burgundy Credit Card' }),
    kind: z.enum(['credit', 'debit']),
    network: z.enum(['Visa', 'Mastercard', 'RuPay', 'Amex']),
    last4: z.string().length(4),
    art: z.enum(['burgundy', 'magnus', 'atlas', 'select', 'debit']).meta({ description: 'Card art key' }),
    earnRate: z.string().meta({ example: '12 pts per ₹200' }),
    isPrimary: z.boolean(),
    bill: z.object({ totalDueInr: z.number(), minDueInr: z.number(), dueOn: ISODate }).nullable(),
  })
  .meta({ id: 'Card' });
export type Card = z.infer<typeof Card>;

export const Membership = z
  .object({
    id: Id,
    partnerId: Id,
    programme: z.string(),
    memberNumber: z.string().meta({ description: 'Masked' }),
    nameOnAccount: z.string(),
    linkedAt: ISODateTime,
  })
  .meta({ id: 'Membership' });
export type Membership = z.infer<typeof Membership>;

export const Preferences = z
  .object({
    notifications: z.object({ push: z.boolean(), sms: z.boolean(), email: z.boolean(), whatsapp: z.boolean() }),
    language: z.enum(['en', 'hi']),
    reduceMotion: z.boolean(),
    offers: z.boolean().meta({ description: 'Personalised offers' }),
  })
  .meta({ id: 'Preferences' });
export type Preferences = z.infer<typeof Preferences>;

const T = 'Account';

export const me = endpoint({ id: 'account.me', method: 'GET', path: '/me', tag: T, summary: 'Signed-in customer', response: Customer });

export const listAddresses = endpoint({ id: 'account.addresses.list', method: 'GET', path: '/me/addresses', tag: T, summary: 'Saved delivery addresses', response: z.array(Address) });
export const createAddress = endpoint({ id: 'account.addresses.create', method: 'POST', path: '/me/addresses', tag: T, summary: 'Add an address', body: AddressInput, response: Address });
export const updateAddress = endpoint({ id: 'account.addresses.update', method: 'PUT', path: '/me/addresses/{id}', tag: T, summary: 'Edit an address', params: z.object({ id: Id }), body: AddressInput, response: Address });
export const deleteAddress = endpoint({ id: 'account.addresses.delete', method: 'DELETE', path: '/me/addresses/{id}', tag: T, summary: 'Delete an address', params: z.object({ id: Id }), response: Ok });

export const listTravellers = endpoint({ id: 'account.travellers.list', method: 'GET', path: '/me/travellers', tag: T, summary: 'Saved travellers', response: z.array(Traveller) });
export const createTraveller = endpoint({ id: 'account.travellers.create', method: 'POST', path: '/me/travellers', tag: T, summary: 'Add a traveller', body: TravellerInput, response: Traveller });
export const updateTraveller = endpoint({ id: 'account.travellers.update', method: 'PUT', path: '/me/travellers/{id}', tag: T, summary: 'Edit a traveller', params: z.object({ id: Id }), body: TravellerInput, response: Traveller });
export const deleteTraveller = endpoint({ id: 'account.travellers.delete', method: 'DELETE', path: '/me/travellers/{id}', tag: T, summary: 'Delete a traveller', params: z.object({ id: Id }), response: Ok });

export const listCards = endpoint({ id: 'account.cards.list', method: 'GET', path: '/me/cards', tag: T, summary: 'Axis cards that earn and pay', response: z.array(Card) });

export const listMemberships = endpoint({ id: 'account.memberships.list', method: 'GET', path: '/me/memberships', tag: T, summary: 'Linked loyalty programmes', response: z.array(Membership) });
export const linkMembership = endpoint({
  id: 'account.memberships.link',
  method: 'POST',
  path: '/me/memberships',
  tag: T,
  summary: 'Link a loyalty programme',
  description: 'Errors: 409 `name_mismatch` when the last name does not match the programme account.',
  body: z.object({ partnerId: Id, memberNumber: z.string().min(5), lastName: z.string().min(1) }),
  response: Membership,
});
export const unlinkMembership = endpoint({ id: 'account.memberships.unlink', method: 'DELETE', path: '/me/memberships/{id}', tag: T, summary: 'Unlink a programme', params: z.object({ id: Id }), response: Ok });

export const getPreferences = endpoint({ id: 'account.preferences.get', method: 'GET', path: '/me/preferences', tag: T, summary: 'Preferences', response: Preferences });
export const updatePreferences = endpoint({ id: 'account.preferences.update', method: 'PUT', path: '/me/preferences', tag: T, summary: 'Update preferences', body: Preferences, response: Preferences });

export const resetDemo = endpoint({
  id: 'demo.reset',
  method: 'POST',
  path: '/demo/reset',
  tag: 'Demo',
  summary: 'Reset demo data (mock back end only — not for production)',
  response: Ok,
});
