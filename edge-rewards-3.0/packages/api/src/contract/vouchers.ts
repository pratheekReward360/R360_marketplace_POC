import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Href, Id, ISODate, ISODateTime, Price, Status, page } from './common';

/**
 * Gift cards & e-vouchers.
 *
 * Flow: browse brands → pick amount + qty → (optional) gift details → create a draft →
 * pay with `payments.createIntent` (purpose.kind = 'voucher', refId = draft id) → the order is issued
 * with one code per voucher → codes live in the customer's voucher wallet.
 *
 * Price rule: 1 EDGE REWARD Point = ₹0.20, so a ₹1,000 voucher costs 5,000 points.
 */

const T = 'Vouchers';

export const VoucherMode = z.enum(['online', 'instore', 'both']).meta({ id: 'VoucherMode', description: 'Where the voucher can be used' });
export type VoucherMode = z.infer<typeof VoucherMode>;

export const VoucherCategory = z
  .object({
    id: Id.meta({ example: 'food' }),
    title: z.string().meta({ example: 'Food & dining' }),
    icon: z.string().meta({ description: 'Icon key: shopping, food, fuel, electronics, fashion, grocery, travel, entertainment, wellness' }),
    count: z.number().int().meta({ description: 'Brands in this category' }),
  })
  .meta({ id: 'VoucherCategory' });
export type VoucherCategory = z.infer<typeof VoucherCategory>;

/** A brand in the catalogue (what a card in the grid needs). */
export const VoucherBrand = z
  .object({
    id: Id.meta({ example: 'flipkart' }),
    name: z.string(),
    tagline: z.string(),
    mark: z.string().meta({ description: 'Wide logo, transparent, optically normalised (1160×600)' }),
    logo: z.string().meta({ description: 'Square logo, transparent, optically normalised (512×512). Use for list thumbnails.' }),
    thumb: z.string().meta({ description: 'Logo for small card thumbnails (640×400), tighter fit' }),
    color: z.string().meta({ description: 'Brand accent colour (hex)', example: '#2874F0' }),
    category: Id.meta({ description: 'Primary category id' }),
    categories: z.array(Id),
    mode: VoucherMode,
    from: Price.meta({ description: 'Lowest denomination' }),
    badge: Badge.nullable(),
    href: Href,
  })
  .meta({ id: 'VoucherBrand' });
export type VoucherBrand = z.infer<typeof VoucherBrand>;

export const Denomination = z
  .object({
    inr: z.number().int().positive().meta({ description: 'Face value in rupees' }),
    price: Price,
    popular: z.boolean(),
  })
  .meta({ id: 'VoucherDenomination' });
export type Denomination = z.infer<typeof Denomination>;

export const VoucherBrandDetail = VoucherBrand.extend({
  categoryTitle: z.string().meta({ example: 'Shopping' }),
  about: z.string(),
  denominations: z.array(Denomination),
  maxQty: z.number().int().meta({ description: 'Most vouchers of one amount per order' }),
  validityMonths: z.number().int(),
  partialUse: z.boolean().meta({ description: 'Unused balance stays on the voucher' }),
  pin: z.boolean().meta({ description: 'Voucher comes with a PIN' }),
  redeem: z.object({
    online: z.object({ label: z.string().meta({ example: 'flipkart.com or the Flipkart app' }), url: z.string() }).nullable(),
    instore: z.object({ label: z.string().meta({ example: '450+ Croma stores' }) }).nullable(),
  }),
  howToUse: z.array(z.object({ mode: z.enum(['online', 'instore']), steps: z.array(z.string()) })),
  terms: z.array(z.string()),
  similar: z.array(VoucherBrand),
}).meta({ id: 'VoucherBrandDetail' });
export type VoucherBrandDetail = z.infer<typeof VoucherBrandDetail>;

export const GiftTheme = z.enum(['celebrate', 'birthday', 'thanks', 'festive']);
export const GiftDesign = z
  .object({ id: Id, name: z.string(), headline: z.string().meta({ example: 'Happy birthday' }), theme: GiftTheme })
  .meta({ id: 'GiftDesign' });
export type GiftDesign = z.infer<typeof GiftDesign>;

/** What the customer enters on the gift step. */
export const GiftInput = z
  .object({
    recipientName: z.string().trim().min(2).max(40),
    channel: z.enum(['email', 'sms']),
    to: z.string().trim().min(5).meta({ description: 'Email address, or 10-digit Indian mobile number for sms' }),
    message: z.string().max(200).default(''),
    fromName: z.string().trim().min(1).max(40),
    designId: Id,
    sendOn: ISODate.nullable().meta({ description: 'null = send now; otherwise a date in the next 90 days (sent at 9:00 IST)' }),
  })
  .meta({ id: 'GiftInput' });
export type GiftInput = z.infer<typeof GiftInput>;

/** A gift as stored on an order / code. `to` is masked. */
export const GiftInfo = z
  .object({
    recipientName: z.string(),
    channel: z.enum(['email', 'sms']),
    to: z.string().meta({ description: 'Masked, e.g. ri•••@gmail.com or +91 ••••• 21098' }),
    message: z.string(),
    fromName: z.string(),
    designId: Id,
    sendOn: ISODate.nullable(),
    state: z.enum(['scheduled', 'sent', 'opened']),
  })
  .meta({ id: 'GiftInfo' });
export type GiftInfo = z.infer<typeof GiftInfo>;

export const VoucherDraft = z
  .object({
    id: Id,
    brand: VoucherBrand,
    inr: z.number().int(),
    qty: z.number().int(),
    total: Price,
    gift: GiftInput.nullable(),
    expiresAt: ISODateTime,
  })
  .meta({ id: 'VoucherDraft' });
export type VoucherDraft = z.infer<typeof VoucherDraft>;

export const VoucherCodeStatus = z.enum(['active', 'used', 'expired']);

/** One e-voucher: code + PIN. */
export const VoucherCode = z
  .object({
    id: Id,
    orderId: Id.nullable().meta({ description: 'null for vouchers received as a gift' }),
    brand: VoucherBrand,
    inr: z.number().int().meta({ description: 'Face value' }),
    balanceInr: z.number(),
    code: z.string(),
    pin: z.string().nullable(),
    issuedAt: ISODateTime,
    expiresOn: ISODate,
    status: VoucherCodeStatus,
    usedAt: ISODateTime.nullable(),
    revealed: z.boolean().meta({ description: 'The customer has scratched the card at least once' }),
    source: z.enum(['bought', 'gift_sent', 'gift_received']),
    gift: GiftInfo.nullable(),
    redeemUrl: z.string().nullable(),
  })
  .meta({ id: 'VoucherCode' });
export type VoucherCode = z.infer<typeof VoucherCode>;

export const VoucherOrder = z
  .object({
    id: Id,
    brand: VoucherBrand,
    inr: z.number().int(),
    qty: z.number().int(),
    total: Price,
    paid: z.object({ points: z.number().int(), inr: z.number() }),
    createdAt: ISODateTime,
    status: Status,
    gift: GiftInfo.nullable(),
    codes: z.array(VoucherCode),
  })
  .meta({ id: 'VoucherOrder' });
export type VoucherOrder = z.infer<typeof VoucherOrder>;

export const WalletTab = z.enum(['active', 'gifted', 'used', 'expired']);
export type WalletTab = z.infer<typeof WalletTab>;

/* ---------------- Endpoints ---------------- */

export const getHome = endpoint({
  id: 'vouchers.home',
  method: 'GET',
  path: '/vouchers/home',
  tag: T,
  summary: 'Vouchers home: categories, picks, in-store partners and an AHA! tip',
  response: z.object({
    categories: z.array(VoucherCategory),
    partners: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), mark: z.string(), href: Href, stores: z.string() })),
    tip: z.object({ text: z.string(), cta: z.string(), href: Href }).nullable(),
    wallet: z.object({ active: z.number().int(), expiringSoon: z.number().int() }),
  }),
});

export const listBrands = endpoint({
  id: 'vouchers.brands.list',
  method: 'GET',
  path: '/vouchers/brands',
  tag: T,
  summary: 'Brand catalogue with filters',
  query: z.object({
    category: Id.optional(),
    mode: z.enum(['online', 'instore']).optional().meta({ description: "'online' also matches 'both'; same for 'instore'" }),
    q: z.string().optional(),
    sort: z.enum(['popular', 'points', 'name']).default('popular'),
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(60),
  }),
  response: page(VoucherBrand).extend({
    category: VoucherCategory.nullable(),
    counts: z.object({ all: z.number().int(), online: z.number().int(), instore: z.number().int() }).meta({ description: 'Counts for the mode filter (with the other filters applied)' }),
  }),
});

export const getBrand = endpoint({
  id: 'vouchers.brands.get',
  method: 'GET',
  path: '/vouchers/brands/{id}',
  tag: T,
  summary: 'One brand: amounts, how to use, terms',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: VoucherBrandDetail,
});

export const listGiftDesigns = endpoint({
  id: 'vouchers.giftDesigns',
  method: 'GET',
  path: '/vouchers/gift-designs',
  tag: T,
  summary: 'Card designs for gifting',
  response: z.array(GiftDesign),
});

export const createDraft = endpoint({
  id: 'vouchers.drafts.create',
  method: 'POST',
  path: '/vouchers/drafts',
  tag: T,
  summary: 'Hold a voucher order before payment (valid 30 minutes)',
  description:
    'Pay it with `payments.createIntent` (purpose.kind = `voucher`, refId = draft id). Errors: 404 `not_found` (brand), 422 `invalid_amount`, 422 `qty_limit`, 422 `invalid_recipient`, 422 `invalid_send_date`.',
  body: z.object({ brandId: Id, inr: z.number().int().positive(), qty: z.number().int().min(1).max(10), gift: GiftInput.nullable() }),
  response: VoucherDraft,
});

export const getDraft = endpoint({
  id: 'vouchers.drafts.get',
  method: 'GET',
  path: '/vouchers/drafts/{id}',
  tag: T,
  summary: 'A held voucher order',
  description: 'Errors: 404 `not_found`, 410 `draft_expired`.',
  params: z.object({ id: Id }),
  response: VoucherDraft,
});

export const getOrder = endpoint({
  id: 'vouchers.orders.get',
  method: 'GET',
  path: '/vouchers/orders/{id}',
  tag: T,
  summary: 'A voucher order with its codes',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: VoucherOrder,
});

export const resendGift = endpoint({
  id: 'vouchers.orders.resend',
  method: 'POST',
  path: '/vouchers/orders/{id}/resend',
  tag: T,
  summary: 'Send the gift email / SMS again',
  description: 'Errors: 404 `not_found`, 409 `not_a_gift`, 409 `scheduled` (not sent yet).',
  params: z.object({ id: Id }),
  response: z.object({ ok: z.literal(true), sentTo: z.string() }),
});

export const listWallet = endpoint({
  id: 'vouchers.wallet.list',
  method: 'GET',
  path: '/vouchers/wallet',
  tag: T,
  summary: 'My vouchers',
  description: 'active / used / expired cover vouchers you own (bought or received). gifted = vouchers you sent to someone.',
  query: z.object({ tab: WalletTab.default('active'), q: z.string().optional() }),
  response: z.object({
    items: z.array(VoucherCode),
    counts: z.object({ active: z.number().int(), gifted: z.number().int(), used: z.number().int(), expired: z.number().int() }),
    activeBalanceInr: z.number(),
  }),
});

export const getCode = endpoint({
  id: 'vouchers.wallet.get',
  method: 'GET',
  path: '/vouchers/wallet/{id}',
  tag: T,
  summary: 'One voucher code',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: VoucherCode,
});

export const revealCode = endpoint({
  id: 'vouchers.wallet.reveal',
  method: 'POST',
  path: '/vouchers/wallet/{id}/reveal',
  tag: T,
  summary: 'Record that the customer scratched the card',
  params: z.object({ id: Id }),
  response: VoucherCode,
});

export const markUsed = endpoint({
  id: 'vouchers.wallet.markUsed',
  method: 'POST',
  path: '/vouchers/wallet/{id}/used',
  tag: T,
  summary: 'Mark a voucher as used (or undo)',
  description: 'Errors: 404 `not_found`, 409 `not_yours` (gift you sent), 409 `expired`.',
  params: z.object({ id: Id }),
  body: z.object({ used: z.boolean() }),
  response: VoucherCode,
});
