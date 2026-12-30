# Bill Pay + Subscriptions (SCREENS.md §9 and §10)

Bill Pay pays utilities on Bharat BillPay (BBPS) and the customer's Axis credit card bill with EDGE REWARD Points,
card, or both. Subscriptions puts every renewal in one place: renew with points, pause, cancel, buy new plans with
points, and track subscriptions found in card spends. Both feed the home page "Bills & subscriptions" section live.

Owned files

| What | Where |
|---|---|
| Contracts | `packages/api/src/contract/bills.ts`, `packages/api/src/contract/subscriptions.ts` |
| Mock back end | `packages/mocks/src/domains/bills.ts`, `packages/mocks/src/domains/subscriptions.ts` |
| UI | `apps/web/features/bills/*`, `apps/web/features/subscriptions/*` |
| Routes | `apps/web/app/bills/**`, `apps/web/app/subscriptions/**` |

## Routes

### Bill Pay

| # | Route | What's on it |
|---|---|---|
| 9.1 | `/bills` | **Due this month** (total, next bill, paid this month in the same line, one large "Pay next" button) with a timeline: web = 112px proportional track from 3 days ago to just past the last bill (one marker style, next bill filled, paid = tick, labels stagger by distance, close markers are spread apart with a tick at the true date); phone = a rail of date cells (cells fill the width from 640px). **Your billers**: one 72px row each (logo or one icon-tile style · name · nickname + masked number — on phone nickname + last digits only · amount + one status line · fixed 104px 44px-high Pay/Recharge button on web). **Add a biller**: 12 BBPS categories (incl. Property tax). Rail: quiet **Pay by Rewards** card, Autopay summary, Recent payments ("🪙 Points + card" short form), BBPS note. Phone: Pay by Rewards is a slim 72px row after the due card. |
| 9.2 | `/bills/c/[category]` | Search billers; utilities (electricity, piped gas, water) are filtered by state, defaulting to the customer's state (Maharashtra), with "All states". Saved billers are marked and open their detail. Unknown category → not-found state. |
| 9.3 | `/bills/add/[biller]` | Biller fields (validated with the biller's pattern; set `NEXT_PUBLIC_SHOW_DEMO_HINTS=1` to show a working demo number in the hint), nickname + quick chips, **Fetch bill** (or **Check balance** for FASTag/DTH) → "Bill found" card → **Save and pay ₹X** / Save for later. Already-saved → "Open it" link. Consumer not found → field error. Axis credit card → points page. |
| 9.4 | `/bills/[id]` | Current bill (amount, due badge, breakup), or "Nothing due" with last payment, or for FASTag/DTH the balance + recharge amount chips/other amount. AHA! tip (bill vs 6-bill average; FASTag toll tip). "Your bills over time" bar chart, FASTag recent tolls, payment history, Autopay card, Biller details, Remove biller (confirm sheet). `card-burgundy` / `card-atlas` redirect to `/bills/card`. |
| 9.5 | `/bills/[id]/pay` | Review and pay: summary + `CheckoutPanel` (web rail) / `CheckoutBar` (phone). Recharge amount (`?amount=`), part payment where the biller allows it. Shows the points the card part earns. Nothing due → "All paid" state. |
| 9.6 | `/bills/receipts/[id]` | BBPS receipt: reference (tap to copy), transaction id, paid with, points used / card part / points earned, Download (print) and Share. `?new=1` adds the success header (tick + confetti + "You earned N points") and points balance now. What's next: turn on autopay, biller details, pay another bill, My orders. |
| 9.7 | `/bills/[id]/autopay` | New setup: "Set up autopay" with no switch (the CTA turns it on). Existing: "Change autopay" with the on/off switch. Pay up to (presets from the bill size), pay from (points then card / points only / card only + card picker), when (bill arrives / 3 days before / due date) with "this month we would pay on …". Recharge billers and cards → explanatory state. |
| 9.8 | `/bills/card` | Pay an Axis credit card bill with points: card art picker (`?card=`), `?amount=` from AHA! preselects the matching option or "Other amount" (clamped to ₹100–total due, "Filled in for you: ₹5,000"), statement (total / paid so far / minimum), amount: Total · **What my points cover** · Minimum · Other. Checkout is `card_bill`; any rupee part is charged to the debit card (savings account), never a credit card. Nothing due → paid state with receipt link. |
| 9.9 | `/bills/history` | All payments grouped by month (monthly total), category chips with counts, search by biller or BBPS reference, "Show older payments" paging, this-year totals rail. Empty / no-match states. |

### Subscriptions

| # | Route | What's on it |
|---|---|---|
| 10.1 | `/subscriptions` | AHA! insight (saving in bold, action opens the pause sheet), **Monthly total** with a sorted bar chart (real logos under bars, values ≥12px, hover/tap swaps the line to "Netflix · ₹649 a month · 52% of your spend"), Active subscriptions (2-column on web, no toggles in the list), Paused and cancelled, rail: **Next 30 days** (total, part paid with points, each renewal), "N more found on your card", Subscribe with points. Phone order: insight → summary strip → list → chart → next 30 days. |
| 10.2 | `/subscriptions/[id]` | `Netflix Premium` title, plan card (price, renews on, features), paused / cancelled banners with Resume / Undo, AHA! tip if unused 30+ days, **Renew with points automatically** switch, renewal history, Manage (pause / cancel / resume / buy again), details. `?new=1` = purchase success header (tick, confetti, points used, points left). `?sheet=pause` opens the pause sheet. |
| 10.3 | sheet | **Pause**: reason chips, starting (next renewal / today), 1–3 months, "You save ₹X", undo toast. **Cancel**: reason, end of period / today, "Pause instead", undo toast. |
| 10.4 | `/subscriptions/discover` | 12 plans in Video · Music & audio · Memberships (4 each); points per month, "Worth ₹X a month"; plans you own sit last with a neutral "You have this". Only products with their own logo tile are sold (no borrowed logos). |
| 10.5 | `/subscriptions/buy/[plan]` | Options labelled by length ("1 month", "12 months · Save 16%"), per-month price as the sub, "What you get" once, renew-with-points switch as the card footer, then `CheckoutPanel summary` (on phone right after the options) / `CheckoutBar` ("Slide to subscribe"), how it works, terms → `/subscriptions/<id>?new=1`. Already owned → manage card. |
| 10.6 | `/subscriptions/add` | Recurring charges found on Axis cards: pick (checkbox rows), Pick all, "Adds ₹X a month", Track N → back to hub. Already tracking list. All tracked → empty state. |

## Endpoints

### `bills.*` (tag `Bills`)

| id | Method & path | Notes |
|---|---|---|
| `bills.overview` | `GET /bills` | `{ due: { totalInr, count, next, paidThisMonthInr, paidCount }, timeline[], accounts[], payByRewards, autopayCount, recent[] }` |
| `bills.categories` | `GET /bills/categories` | 12 BBPS categories with biller counts and `byState` (electricity, piped gas, water and property tax are by state). |
| `bills.billers.list` | `GET /bills/billers?category&state&q` | Utilities default to the customer's state; `state=all` for every state. 404 `unknown_category`. |
| `bills.billers.get` | `GET /bills/billers/{id}` | Biller, its fields (label, hint, pattern, example), `mode` fetch/recharge, `savedAccountId`. |
| `bills.billers.fetch` | `POST /bills/billers/{id}/fetch` `{ fields }` | `{ customerName, consumer, bill \| null, balanceInr \| null }`. 404 `consumer_not_found`, 422 `invalid_field`, 409 `already_added` (`details.accountId`). |
| `bills.accounts.add` | `POST /bills/accounts` `{ billerId, fields, nickname? }` | Saves a biller → `BillAccount`. 409 `already_added`. |
| `bills.accounts.get` | `GET /bills/accounts/{id}` | `BillAccount` + `history[]`, `usage[]` (last 6 bills), `tolls[]` (FASTag). Card accounts (`card-burgundy`) included. |
| `bills.accounts.remove` | `DELETE /bills/accounts/{id}` | Also turns autopay off. |
| `bills.autopay.update` | `PUT /bills/accounts/{id}/autopay` | `{ enabled, maxInr, payFrom: points\|card\|points_card, cardId, payOn: on_bill\|before_due\|on_due }`. 422 `card_required`. |
| `bills.drafts.create` | `POST /bills/drafts` `{ accountId, amountInr }` | Draft for checkout kind `bill`. 409 `already_paid`, 422 `amount_out_of_range`. |
| `bills.cards.list` | `GET /bills/cards` | Axis credit card statements (from the account cards) less what was paid here. |
| `bills.cards.draft` | `POST /bills/cards/drafts` `{ cardId, amountInr }` | Draft for checkout kind `card_bill`. 409 `nothing_due`, 422 `amount_out_of_range`. |
| `bills.payments.list` | `GET /bills/payments?category&q&cursor&limit` | Paged receipts + `totals` (this year) + `categories` with counts. |
| `bills.payments.get` | `GET /bills/payments/{id}` | One `BillReceipt` (BBPS ref, txn id, split, earned points). |

Fulfilment (`onPaid('bill')`, `onPaid('card_bill')`): marks the bill paid (or partly paid, or tops up the balance),
creates the receipt with a BBPS reference, `recordOrder` (kind `bill` / `card_bill`, href `/bills/receipts/<id>`),
`notify` (kind `bill`), and `earnPoints` on the card part of utility bills at the card's rate (Burgundy: 15 per ₹200).
Card bills paid from the savings account earn nothing. Checkout navigates to `/bills/receipts/<id>?new=1`.

### `subscriptions.*` (tag `Subscriptions`)

| id | Method & path | Notes |
|---|---|---|
| `subscriptions.overview` | `GET /subscriptions` | Monthly / yearly totals, active count, paused saving, items, `next30`, `insight`, `detectedCount`. |
| `subscriptions.get` | `GET /subscriptions/{id}` | Subscription + `renewals[]` + `yearlyInr`. |
| `subscriptions.payWithPoints` | `PUT /subscriptions/{id}/pay-with-points` `{ enabled }` | Renew with points automatically (card is the fallback). |
| `subscriptions.pause` | `POST /subscriptions/{id}/pause` `{ reason, from: today\|next_renewal, months: 1–3 }` | 409 `not_active`. |
| `subscriptions.resume` | `POST /subscriptions/{id}/resume` | Resumes a pause or undoes a cancellation that hasn't ended. 409 `not_paused`. |
| `subscriptions.cancel` | `POST /subscriptions/{id}/cancel` `{ reason, effective: end_of_cycle\|today }` | 409 `already_cancelled`. |
| `subscriptions.plans.list` / `.get` | `GET /subscriptions/plans[?category]`, `GET /subscriptions/plans/{id}` | Plans with options (months, ₹, points, features, badge) and `ownedId`. |
| `subscriptions.drafts.create` | `POST /subscriptions/drafts` `{ planId, optionId, autoRenewWithPoints }` | Draft for checkout kind `subscription`. 409 `already_active`. |
| `subscriptions.detected.list` | `GET /subscriptions/detected` | Recurring charges found on Axis cards, with `tracked`. |
| `subscriptions.detected.track` | `POST /subscriptions/detected/track` `{ ids }` | Starts tracking → `{ tracked[] }`. |

Fulfilment (`onPaid('subscription')`): activates the plan (or re-activates a cancelled one), adds the first renewal,
`recordOrder` (kind `subscription`, href `/subscriptions/<id>`), `notify` (kind `order`). Checkout navigates to
`/subscriptions/<id>?new=1`.

### Cross-journey providers

- `home.bills` → `HomeFeed['bills']`: unpaid bills (due / overdue / autopay) and low-balance FASTag, soonest first, max 6;
  `dueTotalInr` = bills due within 30 days (the FASTag balance is shown but not added). Paid bills drop out.
- `home.subscriptions` → active subscriptions only (paused / cancelled drop out of the items and the monthly total) +
  the current AHA! insight (Audible → after it's handled, "Netflix renews in N days, renew with points").
- `search.bills` → saved billers, categories ("electricity" → Pay electricity bills), catalogue billers (→ add).
- `search.subscriptions` → your subscriptions, then plans you can buy with points.

Masked ids use one format everywhere: `<Label> ••<last 4>` ("Consumer no. ••4822", "Mobile ••3210", "Card ••4521");
narrow rows show just "••4822". Vehicle numbers (FASTag) are shown in full.

## Demo walkthrough

Seed: ₹22,939 due this month — Adani Electricity ₹2,340 (7 days), Airtel Postpaid ₹999 (autopay), Burgundy card
₹18,420 (13 days), ACT Fibernet ₹1,180 (14 days); FASTag balance ₹180 (low); Atlas card, Mahanagar Gas, Tata Play paid.
Subscriptions ₹1,241 / month: Netflix, Spotify (renews with points), YouTube Premium, Audible (unused 41 days), Amazon Prime.

1. `/bills` → **Pay next · ₹2,340** → slide to pay (11,700 pts, no OTP) → receipt with BBPS reference. Home's due total
   drops to ₹20,599 and Electricity leaves the list.
2. `/bills/fastag` → **Recharge ₹1,000** → slide → receipt. FASTag leaves the home "due" list.
3. `/bills/card` → "What my points cover" is preselected (₹9,650 for 48,250 pts) → slide → receipt. The card now shows
   ₹8,770 due. Pick **Total due** to see the points + savings-account split.
4. `/bills/c/electricity` → Tata Power → CA `900002481736` → Fetch bill → **Save and pay** → tap **Half** → slide →
   card sheet (any CVV / OTP; CVV `000` = declined, OTP `000000` = wrong) → receipt "You earned N points".
5. `/bills/act-fibernet` → Set up autopay → Turn on → the biller shows "Autopay".
6. `/subscriptions` → AHA! **Pause it** → reason → Pause for 1 month → toast with Undo. Monthly total drops by ₹199.
7. `/subscriptions/youtube-premium` → Cancel subscription → reason → confirm → "Cancelled · access till …", Undo.
8. `/subscriptions/discover` → Apple TV+ → 12 months → slide to subscribe → `/subscriptions/apple-tv?new=1`.
9. `/subscriptions/add` (iCloud+, Swiggy One, Uber One, Crunchyroll found on cards) → pick iCloud+ and Uber One →
   Track 2 → they appear in the hub and on home.
10. Reload `/` → Bills & subscriptions shows the new due total, list and monthly total. `/orders` lists every payment.

Reset: Account → Preferences → reset demo data (or clear `edge3.mock.v1.*` in localStorage).

## Known gaps

- The shared card sheet (CVV + bank OTP) lists credit cards first and preselects Burgundy. For card-bill payments the
  rupee part is sent with the debit card id (savings account) and the page says so, but the sheet's radio still shows
  Burgundy selected. A `defaultCardId` / `allowedKinds` option on `useCheckout` would fix this (shared file, not changed).
- Receipts "Download" uses the browser print dialog (no PDF generator in the stack).
- No news-publisher, JioHotstar, Apple One or Kindle tiles exist in `/assets/logos`, so those products are not sold in
  Discover (a brand's logo is never borrowed for another product). Amazon Prime still uses its wordmark asset
  (`/assets/brands/amazon_prime.png`) because there is no app-icon Prime tile.
- Billers without official logo tiles (Adani, MSEDCL, BEST, Torrent, Vi, BSNL…) use the icon tile at the exact size,
  22% radius and keyline of the logo tiles, so mixed lists read as one system. Drawing their marks would imitate real brands.
- Seeded receipts aren't in My orders; only payments made in the demo are (orders slice is shared).
- Autopay runs are not simulated (no scheduler): the next run date is shown and the receipt history marks past autopay
  payments.
- Manual "add a subscription I pay elsewhere" (not on an Axis card) isn't built; only detected card subscriptions.
- `bills.account` for cards returns statement info only (no usage chart); the card page is the detail for cards.
