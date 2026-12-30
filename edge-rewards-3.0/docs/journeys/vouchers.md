# Gift cards & e-vouchers (SCREENS.md §6)

Turn points into instant e-gift cards from 26 brands, for yourself or as a gift (email or SMS, now or on a date).
Pay with points, card or both through the shared checkout (`useCheckout`, kind `voucher`), scratch to reveal the
code, and keep every code in **My vouchers** with a QR / barcode for the store counter.

Owned files

| What | Where |
|---|---|
| Contract | `packages/api/src/contract/vouchers.ts` |
| Mock back end | `packages/mocks/src/domains/vouchers.ts` (catalogue, drafts, orders, wallet, `onPaid('voucher')`, `search.vouchers`) |
| UI | `apps/web/features/vouchers/*` |
| Routes | `apps/web/app/vouchers/{page, c/[category], [brand], [brand]/gift, [brand]/pay, orders/[id], wallet, wallet/[id]}` |
| Brand marks | `apps/web/public/assets/vouchers/marks/<id>.png` (wide 1160×600) and `<id>-thumb.png` (640×400); `apps/web/public/assets/brands/vouchers/<id>.png` (square 512×512) |

### Brand marks (design-critique fix)
Every logo was rebuilt from the existing assets (`/assets/vouchers`, `/assets/brands`, `/assets/partners`, glyphs from
`/assets/logos`) into one set: clean logo, transparent background, no black slabs or yellow blocks (Croma and
Nature's Basket slabs inverted to dark type; Marks & Spencer replaced by Joyalukkas, whose real mark we have; Absolute Barbecues dropped — only a low-res raster existed), **optically normalised** (equal ink area, corrected for density, with a
few by-eye tweaks). So every card in the grid carries a mark of the same visual weight. The square set lives under
`/assets/brands/` so shared list thumbnails (My orders, notifications, search) show it padded on white, not cropped.

## Routes

| # | Route | What's on it |
|---|---|---|
| 6.1 | `/vouchers` | Title band (Curated *for you*), live balance card with expiring points, brand search (`?q=` — results replace the page), 9 category tiles, AHA! tip (expiring points → Domino's from 1,250 pts), brand grid of `VoucherCard`s with Online / In-store segmented filter (live counts) + sort (`?mode=&sort=`), "Send a gift card in 30 seconds" promo, **Pay with points in store** partner tiles → how-it-works sheet. Phone: wallet icon with count in the app bar, tab bar. |
| 6.2 | `/vouchers/c/[category]` | `shopping, food, fuel, electronics, fashion, grocery, travel, entertainment, wellness`. Category chips to switch, same filter + sort, empty state for an empty filter (e.g. Fuel + Online), 404 state. |
| 6.3 | `/vouchers/[brand]` | Brand card art (logo on the soft field, brand-colour glow + foot band, live amount), shared-element morph from the grid card (`voucher-<id>`). Facts row, amount chips ₹250…₹10,000 with points under each (Popular badge), quantity (1–5), For me / As a gift, How to use (Online / In-store tabs), Validity · Terms · About accordion, More in this category. Web: 3 columns + sticky summary (points needed, balance after, short-by + AHA! note). Phone: sticky bar with total, balance after, Continue. Selection lives in the URL (`?amt=&qty=&for=gift`). |
| 6.4 | `/vouchers/[brand]/gift?amt=&qty=` | Stepper, recipient name, Email / SMS (+91) with validation, message with quick chips (a chip picks the matching design until you choose one), From (prefilled), 4 card designs, Send now / Schedule (date, tomorrow…+90 days, 9:00 AM). In-kit date chooser: Schedule preselects Tomorrow; Tomorrow / coming-weekend chips + a one-month calendar sheet (Sunday-first, "Sun … Sat", the app's one calendar convention; no native date input). Live gift-card preview (sticky rail from tablet up, top on phone). Form kept in sessionStorage so Back from Pay restores it. |
| 6.5 | `/vouchers/[brand]/pay?draft=` | Review (voucher, delivery or recipient + timing, validity, no-cancel note, Edit links), gift preview, To pay card, `CheckoutPanel` (web rail) / inline + `CheckoutBar` (phone). Expired / missing draft → "Let’s start that again". |
| 6.6 | `/vouchers/orders/[id]` (`?new=1`) | `?new=1`: Confetti, a full-width success card (80px SuccessTick, paid split, live balance), and the scratch card straight under it, above the fold on web and phone. Gift orders: preview, Paid → Sent/Scheduled → Opened timeline, Resend. Each code on its own card under a `ScratchCard` (first reveal bursts confetti and is saved), then code + PIN with copy, Use on <brand> (opens the site), Show in store (QR / barcode sheet), Share. Order summary + What's next. 404 state. |
| 6.7 | `/vouchers/wallet` | Active / Gifted / Used / Expired tabs with counts, search by brand or code, `₹ to spend` total. Web: a wallet of card art; phone: compact list. Expiring ≤ 30 days in amber, "From Ananya" / New / Delivered tags, an empty state per tab. |
| 6.8 | `/vouchers/wallet/[id]` | Order: card art + code, Use it in store (QR / barcode; a clear placeholder until scratched), gift message, details, Mark as used, How to use. Card art with balance, details, gift message, code under scratch foil if not yet revealed, QR / Code 128 barcode for the counter (in-store brands), Use online, Share, Mark as used (toast with Undo) / Move back to Active, How to use, gift status for gifts you sent. 404 state. |

## Endpoints (`vouchers.*`, tag `Vouchers`)

| id | Method & path | Notes |
|---|---|---|
| `vouchers.home` | `GET /vouchers/home` | Categories with counts, in-store partners, AHA! tip (from `wallet.expiring`), wallet counts. |
| `vouchers.brands.list` | `GET /vouchers/brands?category&mode&q&sort&cursor&limit` | `page(VoucherBrand) + category + counts {all, online, instore}`. `mode=online` also matches `both`. 404 for an unknown category. |
| `vouchers.brands.get` | `GET /vouchers/brands/{id}` | `VoucherBrandDetail`: denominations (price = ₹ × 5 pts), maxQty 5, validity, partial use, PIN, redeem (online site / in-store reach), how to use, terms, similar. 404 `not_found`. |
| `vouchers.giftDesigns` | `GET /vouchers/gift-designs` | celebrate · birthday · thanks · festive. |
| `vouchers.drafts.create` | `POST /vouchers/drafts {brandId, inr, qty, gift}` | Holds the order 30 min; its id is the `refId` for `payments.create` (kind `voucher`). 422 `invalid_amount`, `qty_limit`, `invalid_recipient`, `invalid_send_date`. |
| `vouchers.drafts.get` | `GET /vouchers/drafts/{id}` | 404 / 410 `draft_expired`. |
| `vouchers.orders.get` | `GET /vouchers/orders/{id}` | Order + its codes + gift info. |
| `vouchers.orders.resend` | `POST /vouchers/orders/{id}/resend` | 409 `not_a_gift`, `scheduled`. |
| `vouchers.wallet.list` | `GET /vouchers/wallet?tab&q` | Items + counts + active balance. Active sorted by soonest expiry. |
| `vouchers.wallet.get` | `GET /vouchers/wallet/{id}` | One code. |
| `vouchers.wallet.reveal` | `POST /vouchers/wallet/{id}/reveal` | Records the scratch. |
| `vouchers.wallet.markUsed` | `POST /vouchers/wallet/{id}/used {used}` | 409 `not_yours` (gift you sent), `expired`. |

**Fulfilment** — `onPaid('voucher')` turns the draft into an order with one generated code (+ PIN where the brand uses
one) per voucher, in the brand's own format (Flipkart 16 digits + PIN, Amazon `AQ7K-4M9XPT-2HJW`, Domino's `DPZ-…`).
It calls `recordOrder` (kind `voucher`, href `/vouchers/orders/<id>`, status Delivered / Gift sent / Scheduled),
`notify` ("Your Flipkart e-voucher is ready" / "Your gift is on its way to Riya"), and returns
`/vouchers/orders/<id>?new=1`. The shared checkout spends the points and writes the points-history line.

**Seeds** — `vo_DOM1` (Domino's ₹250 × 1, 9 days ago, active) and `vo_BB1` (bigbasket ₹500 × 1, 44 days ago, used),
both referenced from points history and My orders. Plus two vouchers received as gifts (no order): Starbucks ₹500
from Ananya (expires in 12 days, still under scratch foil) and BookMyShow ₹500 from Rohan (expired).

**Search** — `provide('search.vouchers')` returns up to 8 brands matching name, category or tagline.

## Demo walkthrough (≈ 2 minutes)

1. `/vouchers` — note the even logo grid, the AHA! tip about 2,400 expiring points, and filter In-store.
2. Click **Flipkart** — the card morphs into the brand art. Pick **₹2,000**, choose **As a gift**, **Add gift details**.
3. Name **Riya Kapoor**, email **riya.kapoor@gmail.com**, tap the **Happy birthday** chip (design switches to Birthday),
   try **Schedule** then back to **Send now**. **Continue to pay**.
4. Review, slide to pay 10,000 pts (web rail or phone bar). Lands on **Gift sent** with confetti.
5. Scratch the card (or press Reveal) → code + PIN, copy, Share, Use on Flipkart.
6. **My vouchers → Gifted** shows it; **Active** shows Domino's and Ananya's Starbucks gift (scratch to open it,
   then QR / Barcode and Mark as used with Undo). My orders and the bell show the new order.
7. Not enough points: `/vouchers/kalyan-jewellers?amt=10000` (50,000 pts) → short-by note → Points + Pay with the
   card sheet (CVV `000` = declined, OTP `000000` = wrong).

## Notes

- Chips on gift cards use the kit's app-icon tile when one exists (`brandArt`); grids and card art use the wide marks.
- Grid logos sit slightly low in their field on every card, so a corner badge never touches a mark (BPCL stands taller as a compact block).
- Phone code actions: the main action is full width, the others share one row in equal halves.

- Wallet numbers (balance, short-by) render only after hydration (`useWalletAfterHydration`): the header reads the same
  query, so it can resolve before a page's Suspense boundary hydrates and cause a mismatch.
- One-brand categories (Fuel, Wellness…) continue with "Popular in other categories".

## Known gaps

- Gift delivery is simulated: scheduled gifts flip to "sent" on their date, "opened" is never reached for new gifts.
- No partial-balance tracking from real merchants — the balance only changes when you mark a voucher used.
- Card designs are drawn in CSS (on-brand), not uploaded artwork; no photo/video message.
- Home (`home.vouchers`) and seeded orders still use the original voucher-face images; the home team can switch
  to `/assets/vouchers/marks/<id>.png` for the same even logos.
- Redemption links open the brand's public site; no deep links into brand apps.
