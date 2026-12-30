# Reward Store — catalogue, cart, checkout and store orders (SCREENS.md §5, §13.2–13.3)

A points + cash marketplace: browse 501 real products, save them, add to cart, pick an address, pay with points, card or both, then track,
cancel or return the order. Built on the shared checkout (`useCheckout`, kind `store_order`), so the points/card
split, OTP and card authentication behave exactly like every other journey.

Owned files

| What | Where |
|---|---|
| Contract | `packages/api/src/contract/store.ts` |
| Mock back end | `packages/mocks/src/domains/store.ts` (handlers) + `store-catalogue.ts` + `store-catalogue-range.ts` (products, categories, reviews) + `store-photos.ts` (photo counts, written by the importer; photos are WebP in `/assets/products/catalog`, hand picks in `docs/photo-picks.json`) |
| UI | `apps/web/features/store/*` |
| Routes | `apps/web/app/store/{page, c/[category], p/[id], wishlist}`, `app/cart`, `app/checkout/{page, address, pay}`, `app/orders/[id]/{page, return/page}` |

## Points + cash

- **Every price is a real split.** Cards, listing, product, cart and checkout show `33,780 pts + ₹23,234` with the full price under it. The split comes from `shareFor(mode, total, balance)` in `@edge/core`: the wallet's default share, keeping some points aside. If points cover the item it says "No cash needed".
- **Prices** start from 10,000 points on each item, and the rest in rupees (`DEFAULT_POINTS_PER_ITEM`, `components/commerce/price.tsx`). There is no setting for this: members choose their points on the product page, in the cart and at checkout.
- **Pay your way** has a slider and a points box you can type in. 300 points is the least you can use, or none. The exact points travel from product to cart to checkout.
- **Order of sums**: coupon comes off the full price first, then points, then cash. Rupees are always total minus points value, so the parts add up to the full price.
- **On the cash part** (`packages/core/src/card-offers.ts`): 10% cashback up to ₹1,500 on credit cards, and EMI over 3, 6, 9 or 12 months from ₹5,000. **Sample terms, not Axis Bank offers.**
- **Coupons** (sample): `EDGE10`, `FIRST500`, `HOME15`. One per order.
- **Demo control** on the order page moves an order (or its return) one stage at a time. It is labelled as a demo control.

## Routes

| # | Route | What's on it |
|---|---|---|
| 5.1 | `/store` | Web: the category bar sits right under the site header, which has the search box and the balance. Phone: title, search and balance on the page. Then a moving ticker, 6 rotating banners beside **Pick of the day** (changes at midnight, with a countdown) and Little luxuries, category tiles, offers, **shop by points** (2,500 to 50,000), **banner wall** (8 sub-categories with live lowest prices), **Top 10**, six **aisles** (a tall banner column beside a product rail), Big wishes, Fits your balance with an AHA! tip, shop by idea, **brand wall**, points + cash and gift idea banners, New in, recently viewed. The new sections live in `showcase.tsx`; banners show line art until a product has a photo, then the photo. Motion stops on hover, focus and for reduced motion. Web: category bar with a drop-down per category. Phone: floating cart pill above the tab bar; Store is a bottom tab. |
| 5.2 | `/store/c/[category]` | `mobile`, `electronics`, `home-kitchen`, `fashion`, `beauty-wellness`, `travel-gear`, `kids`, `sports-fitness`, or `all` (search results, collections). Sort (Popular · Low to high · High to low · Newest), filters (Fits my balance, points range, delivery time, brand with counts). **URL-synced with nuqs**: `?q=&sub=&sort=&brands=Sony,boAt&min=&max=&days=&fits=1&collection=`. Infinite scroll (`useApiPages`, 12 per page). Web: left filter rail + segmented sort + removable active-filter chips. Phone: sticky chip bar (Filters · Sort · Fits my balance · top brands, fade on the right edge). |
| 5.3 | filters sheet (phone) | Same filter set as a draft, with a live "Show N products" count; Clear / Show. Sort is its own sheet. |
| 5.4 | `/store/p/[id]` | One breadcrumb row on web. Gallery (swipe + thumbnails on phone, thumbnails + arrows on web, sticky on web; one photo shows no controls, and a second view is always a different picture), shared-element morph `product-<id>` from any product card, wishlist heart, brand, name, rating, stock badge, price in points + "Worth ₹" + Points + Pay chip, variants (colour swatches with per-colour gallery, sizes, shades; out-of-stock options struck through), quantity, **Pay your way** preview (defaults to `defaultShare`, never drains the balance), Add to cart / Redeem now (sticky bar on phone), delivery date by pincode (defaults to the default address), one borderless trust row, highlights, about + specifications, ratings breakdown + 3 reviews, You may also like. |
| 5.5 | `/store/wishlist` | Saved products with Move to cart / Choose size / Out of stock and remove. Empty state + Popular right now. |
| 5.6 | `/cart` | Lines (thumb, brand, name, variant, line total + "each", arrives-by date, qty stepper, Save for later, Remove with Undo), Saved for later list (Move to cart / Remove), order summary with Pay your way (the chosen share is carried into checkout), checkout stepper. Phone: sticky bar with the real total split ("33,780 pts + ₹3,733") + Checkout; line controls (qty, Save, Remove) run full width under each item. Empty: one empty state, your saved items, From your wishlist and Popular rails. Out-of-stock lines block checkout. |
| 5.7 | `/checkout/address` | Saved addresses as radio cards (Edit on each), Add new (sheet with validation, pincode → city/state hint, default toggle), live delivery estimate per address, unserviceable pincodes explained. Summary rail + Deliver here (sticky on phone). |
| 5.8 | `/checkout/pay?address=` | Web: delivery address, items with arrival dates and three promises on the left; sticky right rail with the standard `CheckoutPanel` ("You pay" summary, Pay your way, "Slide to redeem · 33,780 pts + ₹3,733") and an AHA! note quoting the live split when points don't cover it. Phone: the pay card first, `CheckoutBar` pinned. |
| 5.9 / 13.2 | `/orders/[id]` (`?new=1`) | Status-led title ("Arriving *Fri, 9 Oct*", "Delivered *on 30 Sept*", "Order *cancelled*"). `?new=1`: SuccessTick + Confetti, paid split, balance left (live), What's next. Tracking `Timeline` (placed → packed → shipped → out for delivery → delivered) with courier + AWB copy, cancellation / return cards with refunds, items (state badges, Buy it again), Manage order (Cancel items / Return items / Get help), payment (points, card, refunds, email invoice), delivery address. |
| 13.3 | `/orders/[id]/return` | One page, three numbered steps: pick items, reason (+ note), pickup slot (returns only, next 3 days × 2 windows). Live refund preview (points now, card part 5–7 days). Cancel mode before shipping, return mode within the window after delivery, "Returns closed" otherwise. Done state at `?done=<returnId>`: SuccessTick, refunded points, new balance, refund timeline. |

`/checkout` redirects to `/checkout/address`. "Redeem now" skips the cart: `/checkout/address?buy=<id>&v=<variant>&qty=&points=` — only that item is ordered and the cart is left alone. The cart and product page carry the exact points chosen (`points=33780`, not a rounded share), so every step shows the same split.

## Endpoints (`store.*`, tag `Store`)

| id | Method & path | Notes |
|---|---|---|
| `store.cart.get` | `GET /store/cart` | `Cart { lines, count, subtotal, saved, deliveryBy }`. **Header badge uses `count`.** |
| `store.cart.add` | `POST /store/cart/lines` `{ productId, variantId?, qty }` | Merges with the same product + variant, capped at `maxQty`. 409 `out_of_stock`, 422 `variant_required` (size). |
| `store.cart.update` | `PATCH /store/cart/lines/{lineId}` `{ qty }` | 409 `max_qty`. |
| `store.cart.remove` | `DELETE /store/cart/lines/{lineId}` | |
| `store.cart.saveForLater` | `POST /store/cart/lines/{lineId}/save-for-later` | |
| `store.cart.moveToCart` | `POST /store/cart/saved/{lineId}/move-to-cart` | 409 `out_of_stock`. |
| `store.cart.removeSaved` | `DELETE /store/cart/saved/{lineId}` | |
| `store.home` | `GET /store/home` | Categories (with counts / hand-off href) + collections (bestsellers, under-10k, new). |
| `store.products.list` | `GET /store/products?category&q&sort&brands&minPoints&maxPoints&maxDeliveryDays&collection&cursor&limit` | `page(ProductSummary) + facets { brands[], points{min,max}, delivery[] }`. Facet counts ignore their own filter. Out-of-stock sinks to the end. |
| `store.products.get` | `GET /store/products/{id}` | `Product`: gallery, variants (`colour` / `size` / `shade`, per-option gallery and stock), highlights, specs, warranty, `returnDays`, `maxQty`, reviews summary. 404 `not_found`. |
| `store.products.similar` | `GET /store/products/{id}/similar` | Same category by nearest price, then popular. |
| `store.delivery.check` | `GET /store/products/{id}/delivery?pincode=` | `{ serviceable, city, deliverBy, label, note }`. Metro pincodes are faster; 744/790–799/193–194 are not serviceable in the demo. |
| `store.wishlist.get` / `.add` / `.remove` | `GET /store/wishlist`, `PUT`/`DELETE /store/wishlist/{productId}` | Returns `{ ids, items }`; the UI updates optimistically. |
| `store.checkout.quote` | `GET /store/checkout/quote?addressId&productId?&variantId?&qty?` | Lines with per-line arrival dates, totals, `deliveryBy`. 409 `cart_empty` / `out_of_stock` / `not_serviceable`, 404 `address_not_found`. |
| `store.checkout.createDraft` | `POST /store/checkout/drafts` `{ addressId, buyNow? }` | Freezes the order for 15 minutes; its `id` is the `refId` for `payments.create` with kind `store_order`. |
| `store.orders.get` | `GET /store/orders/{id}` | `StoreOrder`: status, lines (with state), tracking, courier, payment (paid / refunded / card), invoice, `actions { canCancel, canReturn, returnBy, note }`, returns. |
| `store.orders.returnOptions` | `GET /store/orders/{id}/return-options` | `mode: cancel | return | closed`, eligible lines, reasons, pickup slots. |
| `store.coupons.*` | see `docs/openapi.json` | List, apply and remove a coupon on the cart. |
| `store.orders.advance` | see `docs/openapi.json` | Demo only: moves an order or return to its next stage. |
| `store.orders.requestReturn` | `POST /store/orders/{id}/returns` `{ lineIds, reasonId, comment?, slotId? }` | Refunds the points share at once (`refundPoints`), card share "5–7 working days". 409 `not_eligible`, 422 `slot_required`. |

**Fulfilment** — `onPaid('store_order')` turns the draft into an order, removes the paid lines from the cart (cart
checkouts only), calls `recordOrder` (kind `store`, href `/orders/<id>`), `notify` ("Order placed"), and returns
`/orders/<id>?new=1`. Cancel/return calls `refundPoints`, `recordOrder` (status update) and `notify`.

**Order progress** — new orders move with time: packed after an hour, shipped the next day, out for delivery from
9 AM on the delivery day, delivered after it. Cancel is allowed until it ships; returns within `returnDays` of delivery.

**Search** — `provide('search.store', q => SearchHit[])` returns up to 8 products (type `product`).

## Demo walkthrough (balance starts at 48,250 pts)

1. `/store` → Fits your balance, AHA! tip. Tap **Electronics** → filter "In 2 days", sort "High to low".
2. Open **Fujifilm Instax Mini 12** (39,995 pts) — the image morphs into the gallery. **Add to cart** → header bag shows 1.
3. `/cart` → Checkout → Home address (arrives in ~3 days) → **Deliver here**.
4. Review and pay: all points (39,995 < 50,000 and within 90% of the balance), **slide to redeem** → no OTP →
   `/orders/<id>?new=1` with confetti, "Balance left 8,255". The order is in My orders and Notifications.
5. Order page → **Cancel items** → "I changed my mind" → points come straight back (done state shows the new balance).
6. Split + OTP: open **Sony WH-1000XM5** (1,49,950 pts) — "Need 1,01,700 more" on the card, AHA! note on the page.
   **Redeem now** → address → pay: Pay your way keeps ~30% of your points aside by default; slide → card sheet →
   any CVV + any 6-digit OTP (CVV `000` = declined, OTP `000000` = wrong) → order placed.
   For a points-only OTP, put 50,000+ points on an order you can cover (e.g. Sony WH-CH720N × 2 after earning).
7. Returns: `/orders/ord_PMA3` (Puma Softride, delivered 3 days ago) → **Return items** → reason "Size or fit" →
   pick a slot → 17,995 pts refunded at once. `/orders/ord_MLT1` (Milton bottle, delivered a month ago) shows
   "Return window closed".
8. States to show: `/store/p/lego-minifigures-series` (out of stock → Notify me), `/store/p/nike-air-max-1` (size
   required, UK 11 out of stock), `/store/c/all?q=xyz` (no results), empty `/cart`, `/store/wishlist`.

## Known gaps

- **Range**: real products in all 19 departments (`packages/mocks/src/catalogue/range/*.json` plus the two hand-written files). Prices are from the page recorded with each product; the unconfirmed ones are in `docs/PRICE-SAMPLES.md` and `docs/PRICE-CHECK.md`. Stock is a sample. There are no ratings or reviews.
- **Photos**: every product has a real photo from the brand's or an Indian shop's own product page. No permission has been asked for yet: `docs/PHOTO-RIGHTS.md` and `docs/PHOTO-RIGHTS-BRANDS.csv`. To add products, see `docs/STOCKING.md`.

- One product card everywhere: `ProductCard` in `components/commerce/cards.tsx` now carries per-image `fit`, the
  wishlist heart, stock and "Need N more" states, and keeps "+" in the price row, off the photo. `features/store/product-card.tsx`
  only maps store data onto it.
- The morph plays when the product page can render its image on the first frame (we seed it from the query cache);
  on a cold load it falls back to the page enter animation.
- The seeded Puma order (`ord_PMA3`) has no matching line in the shared points history seed.
- Invoice is "emailed" (toast) — no PDF.
- Exchanges, partial-quantity returns (return 1 of 2 of the same line) are not modelled.
