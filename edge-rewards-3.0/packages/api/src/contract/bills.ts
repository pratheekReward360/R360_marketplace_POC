import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Cursor, Href, Id, ISODate, ISODateTime, Ok, Status, page } from './common';

/**
 * Bill Pay — Bharat BillPay (BBPS) utilities + paying Axis Bank credit card bills with points.
 *
 * Flow: pick a category → pick a biller → enter the consumer number → fetch bill → save the biller
 *       → create a draft → pay through the shared checkout (payments.createIntent with kind `bill` /
 *       `card_bill`) → BBPS receipt.
 */

export const BillCategoryId = z
  .enum(['electricity', 'mobile', 'broadband', 'dth', 'gas', 'water', 'fastag', 'insurance', 'credit-card', 'lpg', 'education', 'municipal'])
  .meta({ id: 'BillCategoryId' });
export type BillCategoryId = z.infer<typeof BillCategoryId>;

export const BillCategory = z
  .object({
    id: BillCategoryId,
    name: z.string().meta({ example: 'Electricity' }),
    icon: z.string().meta({ description: 'Icon name (outline set)', example: 'zap' }),
    billers: z.number().int().meta({ description: 'Billers available on BBPS in this category' }),
    byState: z.boolean().meta({ description: 'Billers differ by state (utilities)' }),
  })
  .meta({ id: 'BillCategory' });
export type BillCategory = z.infer<typeof BillCategory>;

/** One input a biller needs to find the customer's bill. */
export const BillerField = z
  .object({
    key: z.string(),
    label: z.string().meta({ example: 'Consumer number' }),
    placeholder: z.string(),
    hint: z.string().meta({ description: 'Where to find it on the bill' }),
    pattern: z.string().meta({ description: 'Regular expression the value must match' }),
    inputMode: z.enum(['numeric', 'text', 'tel']),
    example: z.string().meta({ description: 'A value that works in the demo' }),
  })
  .meta({ id: 'BillerField' });

/** A biller in the BBPS catalogue. */
export const Biller = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Adani Electricity Mumbai' }),
    shortName: z.string().meta({ example: 'Adani Electricity' }),
    category: BillCategoryId,
    logo: z.string().nullable().meta({ description: 'Square logo tile, when we have one' }),
    icon: z.string(),
    states: z.array(z.string()).nullable().meta({ description: 'States served; null = all India' }),
    fields: z.array(BillerField),
    mode: z.enum(['fetch', 'recharge']).meta({ description: '`fetch` = biller returns the bill; `recharge` = customer picks an amount (FASTag, DTH, LPG)' }),
    popular: z.boolean(),
    href: Href.meta({ description: 'Where tapping the biller goes (add flow, or the Axis card page)' }),
  })
  .meta({ id: 'Biller' });
export type Biller = z.infer<typeof Biller>;

export const BillLine = z.object({ label: z.string(), amountInr: z.number() }).meta({ id: 'BillLine' });

/** A bill fetched from the biller. */
export const Bill = z
  .object({
    id: Id,
    number: z.string().meta({ description: 'Bill number from the biller' }),
    period: z.string().meta({ example: 'Sep 2026' }),
    billDate: ISODate,
    dueOn: ISODate,
    dueInDays: z.number().int().meta({ description: 'Negative when overdue' }),
    amountInr: z.number(),
    breakup: z.array(BillLine),
    partialAllowed: z.boolean(),
  })
  .meta({ id: 'Bill' });
export type Bill = z.infer<typeof Bill>;

export const AutopayInput = z
  .object({
    enabled: z.boolean(),
    maxInr: z.number().int().min(100).max(100000).meta({ description: 'Bills above this are not paid automatically; we remind instead' }),
    payFrom: z.enum(['points', 'card', 'points_card']).meta({ description: '`points_card` = points first, the rest on the card' }),
    cardId: z.string().nullable(),
    payOn: z.enum(['on_bill', 'before_due', 'on_due']),
  })
  .meta({ id: 'AutopayInput' });
export type AutopayInput = z.infer<typeof AutopayInput>;

export const Autopay = AutopayInput.extend({ nextRunOn: ISODate.nullable() }).meta({ id: 'Autopay' });
export type Autopay = z.infer<typeof Autopay>;

export const BillAccountStatus = z.enum(['due', 'overdue', 'autopay', 'paid', 'low', 'no_bill']).meta({ id: 'BillAccountStatus' });

/** A biller the customer has saved ("your billers"). Axis credit cards appear here too (category `credit-card`). */
export const BillAccount = z
  .object({
    id: Id,
    billerId: Id,
    billerName: z.string(),
    category: BillCategoryId,
    categoryName: z.string(),
    nickname: z.string().nullable(),
    consumer: z.string().meta({ description: 'Masked consumer / account number', example: 'CA •••• 0482' }),
    customerName: z.string(),
    logo: z.string().nullable(),
    icon: z.string(),
    status: BillAccountStatus,
    bill: Bill.nullable().meta({ description: 'The unpaid bill, if any' }),
    balanceInr: z.number().nullable().meta({ description: 'Prepaid balance (FASTag)' }),
    lowBalanceInr: z.number().nullable().meta({ description: 'Balance below this is "low"' }),
    autopay: Autopay.nullable(),
    lastPayment: z.object({ id: Id, amountInr: z.number(), paidAt: ISODateTime }).nullable(),
    nextBillOn: ISODate.nullable().meta({ description: 'When the next bill is expected (after paying)' }),
    mode: z.enum(['fetch', 'recharge']),
    href: Href,
  })
  .meta({ id: 'BillAccount' });
export type BillAccount = z.infer<typeof BillAccount>;

/** BBPS payment receipt. */
export const BillReceipt = z
  .object({
    id: Id,
    kind: z.enum(['bill', 'card_bill']),
    accountId: Id,
    billerName: z.string(),
    category: BillCategoryId,
    categoryName: z.string(),
    logo: z.string().nullable(),
    icon: z.string(),
    consumer: z.string(),
    customerName: z.string(),
    period: z.string().nullable(),
    amountInr: z.number(),
    paid: z.object({ points: z.number().int(), inr: z.number(), cardLast4: z.string().nullable() }),
    via: z.string().meta({ example: 'Points + Burgundy Credit Card •••• 4521' }),
    earnedPoints: z.number().int(),
    bbpsRef: z.string().meta({ description: 'Bharat BillPay transaction reference', example: 'AX0QK7M2D9TZ4' }),
    txnId: z.string(),
    paidAt: ISODateTime,
    status: Status,
    autopay: z.boolean().meta({ description: 'Paid by autopay' }),
  })
  .meta({ id: 'BillReceipt' });
export type BillReceipt = z.infer<typeof BillReceipt>;

/** An Axis Bank credit card statement that can be paid with points. */
export const CardBill = z
  .object({
    cardId: Id,
    accountId: Id.meta({ description: 'Matching BillAccount id, e.g. card-burgundy' }),
    name: z.string(),
    network: z.string(),
    last4: z.string(),
    art: z.enum(['burgundy', 'magnus', 'atlas', 'select', 'debit']),
    statementInr: z.number().meta({ description: 'Total of the latest statement' }),
    totalDueInr: z.number().meta({ description: 'Still due after payments' }),
    minDueInr: z.number(),
    paidInr: z.number(),
    statementOn: ISODate,
    dueOn: ISODate,
    dueInDays: z.number().int(),
    lastPayment: z.object({ id: Id, amountInr: z.number(), paidAt: ISODateTime }).nullable(),
  })
  .meta({ id: 'CardBill' });
export type CardBill = z.infer<typeof CardBill>;

export const TimelineItem = z
  .object({
    accountId: Id,
    name: z.string(),
    icon: z.string(),
    logo: z.string().nullable(),
    on: ISODate,
    inDays: z.number().int(),
    amountInr: z.number(),
    state: z.enum(['due', 'overdue', 'autopay', 'paid']),
    href: Href,
  })
  .meta({ id: 'BillTimelineItem' });
export type TimelineItem = z.infer<typeof TimelineItem>;

export const BillsOverview = z
  .object({
    due: z.object({
      totalInr: z.number(),
      count: z.number().int(),
      next: TimelineItem.nullable(),
      paidThisMonthInr: z.number(),
      paidCount: z.number().int(),
    }),
    timeline: z.array(TimelineItem).meta({ description: 'Bills from 7 days ago to 30 days ahead' }),
    accounts: z.array(BillAccount),
    payByRewards: z
      .object({ cardId: Id, name: z.string(), last4: z.string(), dueInr: z.number(), coverInr: z.number().meta({ description: 'Rupees the current points balance can pay' }) })
      .nullable(),
    autopayCount: z.number().int(),
    recent: z.array(BillReceipt),
  })
  .meta({ id: 'BillsOverview' });
export type BillsOverview = z.infer<typeof BillsOverview>;

export const BillDraft = z
  .object({ id: Id, kind: z.enum(['bill', 'card_bill']), accountId: Id, title: z.string(), amountInr: z.number(), totalPoints: z.number().int(), expiresAt: ISODateTime })
  .meta({ id: 'BillDraft' });
export type BillDraft = z.infer<typeof BillDraft>;

const T = 'Bills';

export const overview = endpoint({
  id: 'bills.overview',
  method: 'GET',
  path: '/bills',
  tag: T,
  summary: 'Bill Pay home: what is due, timeline, saved billers, recent payments',
  response: BillsOverview,
});

export const categories = endpoint({
  id: 'bills.categories',
  method: 'GET',
  path: '/bills/categories',
  tag: T,
  summary: 'BBPS categories',
  response: z.array(BillCategory),
});

export const billers = endpoint({
  id: 'bills.billers.list',
  method: 'GET',
  path: '/bills/billers',
  tag: T,
  summary: 'Billers in a category (filter by state for utilities, search by name)',
  description: 'Errors: 404 `unknown_category`.',
  query: z.object({
    category: BillCategoryId,
    state: z.string().optional().meta({ description: "Utilities only. Defaults to the customer's state; `all` shows every state." }),
    q: z.string().optional(),
  }),
  response: z.object({
    category: BillCategory,
    states: z.array(z.string()),
    defaultState: z.string().nullable(),
    state: z.string().nullable().meta({ description: 'The state filter that was applied' }),
    items: z.array(Biller),
  }),
});

export const biller = endpoint({
  id: 'bills.billers.get',
  method: 'GET',
  path: '/bills/billers/{id}',
  tag: T,
  summary: 'One biller and the fields it needs',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Biller.extend({ category: BillCategory, savedAccountId: Id.nullable().meta({ description: 'Set when this biller is already saved' }) }),
});

export const fetchBill = endpoint({
  id: 'bills.billers.fetch',
  method: 'POST',
  path: '/bills/billers/{id}/fetch',
  tag: T,
  summary: 'Fetch the current bill (or balance) for a consumer number',
  description: 'Errors: 404 `consumer_not_found`, 422 `invalid_field`, 409 `already_added` (details.accountId).',
  params: z.object({ id: Id }),
  body: z.object({ fields: z.record(z.string(), z.string()) }),
  response: z.object({ customerName: z.string(), consumer: z.string(), bill: Bill.nullable(), balanceInr: z.number().nullable() }),
});

export const addAccount = endpoint({
  id: 'bills.accounts.add',
  method: 'POST',
  path: '/bills/accounts',
  tag: T,
  summary: 'Save a biller',
  description: 'Errors: 409 `already_added`, 404 `consumer_not_found`.',
  body: z.object({ billerId: Id, fields: z.record(z.string(), z.string()), nickname: z.string().max(24).optional() }),
  response: BillAccount,
});

export const account = endpoint({
  id: 'bills.accounts.get',
  method: 'GET',
  path: '/bills/accounts/{id}',
  tag: T,
  summary: 'A saved biller with payment history',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: BillAccount.extend({
    history: z.array(BillReceipt),
    usage: z.array(z.object({ month: z.string(), amountInr: z.number() })).meta({ description: 'Last 6 bills, oldest first' }),
    tolls: z.array(z.object({ id: Id, plaza: z.string(), amountInr: z.number(), at: ISODateTime })).meta({ description: 'FASTag only' }),
  }),
});

export const removeAccount = endpoint({
  id: 'bills.accounts.remove',
  method: 'DELETE',
  path: '/bills/accounts/{id}',
  tag: T,
  summary: 'Remove a saved biller (turns off its autopay)',
  params: z.object({ id: Id }),
  response: Ok,
});

export const updateAutopay = endpoint({
  id: 'bills.autopay.update',
  method: 'PUT',
  path: '/bills/accounts/{id}/autopay',
  tag: T,
  summary: 'Turn autopay on or off and set its limits',
  description: 'Errors: 404 `not_found`, 422 `card_required` when paying from card without a card.',
  params: z.object({ id: Id }),
  body: AutopayInput,
  response: BillAccount,
});

export const createDraft = endpoint({
  id: 'bills.drafts.create',
  method: 'POST',
  path: '/bills/drafts',
  tag: T,
  summary: 'Hold a bill payment or recharge before checkout',
  description: 'Errors: 404 `not_found`, 409 `already_paid`, 422 `amount_out_of_range`.',
  body: z.object({ accountId: Id, amountInr: z.number().positive() }),
  response: BillDraft,
});

export const cardBills = endpoint({
  id: 'bills.cards.list',
  method: 'GET',
  path: '/bills/cards',
  tag: T,
  summary: 'Axis Bank credit card statements you can pay with points',
  response: z.array(CardBill),
});

export const createCardDraft = endpoint({
  id: 'bills.cards.draft',
  method: 'POST',
  path: '/bills/cards/drafts',
  tag: T,
  summary: 'Hold a credit card bill payment before checkout',
  description: 'Errors: 404 `not_found`, 409 `nothing_due`, 422 `amount_out_of_range` (more than the total due, or under ₹100).',
  body: z.object({ cardId: Id, amountInr: z.number().positive() }),
  response: BillDraft,
});

export const payments = endpoint({
  id: 'bills.payments.list',
  method: 'GET',
  path: '/bills/payments',
  tag: T,
  summary: 'All bill payments, newest first',
  query: Cursor.extend({ category: BillCategoryId.optional(), q: z.string().optional() }),
  response: page(BillReceipt).extend({
    totals: z.object({ paidInr: z.number(), pointsUsed: z.number().int(), earnedPoints: z.number().int() }),
    categories: z.array(z.object({ id: BillCategoryId, name: z.string(), count: z.number().int() })),
  }),
});

export const receipt = endpoint({
  id: 'bills.payments.get',
  method: 'GET',
  path: '/bills/payments/{id}',
  tag: T,
  summary: 'One BBPS receipt',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: BillReceipt,
});
