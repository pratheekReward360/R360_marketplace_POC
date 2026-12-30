# Marketplace completion plan

Started 27 December 2026. The marketplace is finished only when every line below says **Proven**. A line is proven by the check named beside it. Checked again on 27 December 2026. What cannot be done here, or waits for Amit, is listed at the end.

## What decides the design

From everything Amit has asked for, and the approved EDGE REWARDS 3.0 app.

1. **A cardholder comes to shop with points, cash or both.** Every product shows its points and the cash left to pay, and the member sets how many points to use. The balance is always in sight.
2. **It is commerce, not a catalogue.** Find, compare, choose, pay, track, return and buy again all work to the end, on web and phone.
3. **Built for 500,000 products.** A menu that shows the whole store, fast search, real filters, and pages that never load everything.
4. **It must look complete.** Full shelves, 20 to 24 products in each place shown, and no dead ends.
5. **It must be exciting.** Banners, columns and offers, with crisp imagery at every size.
6. **Real products, brand photos.** No library photos and nothing made up.
7. **The approved look, finished better.** Burgundy, Lato, one shape system, one icon set. No ivory, brown or orange. Nothing from another bank's demo.
8. **Few words.** Short, simple English that is easy to read at phone size.
9. **Each department fits what it sells.** Food, furniture, fashion and books are not chosen the same way. See `DEPARTMENT-DESIGN.md`.
10. **Every new page is compared side by side with an approved page**, on web and phone, before the next one starts.

## 1. Shelves

| Item | Finished means | Proof | State |
|---|---|---|---|
| Departments | All 19 stocked | `scripts/prove-store.mjs` | **Proven**: 19 of 19 |
| Categories | Every category shown has at least 20 real products | same | **Proven**: 80 of 80 |
| Sub-categories | Shown only with 20 or more products. The full list of 491 stays in the structure and appears as it is stocked | same | **Proven**: 239 shown |
| Nothing empty reachable | Menu, phone browser, search, brand pages, breadcrumbs, filters and direct links never lead to an empty place | same: 3,151 links and 571 direct addresses | **Proven** |
| Real products | Name, variant, facts, price and photo from the page recorded in `source`. No duplicates | tool checks, contact sheets, second reader | **Proven**: 5,645 products, 8,724 photos. About 1,700 take their facts and photos from Indian shops' pages, not the brand's own site |
| Prices | Marked `brand`, `seller` or `sample` in the data; samples listed in `PRICE-SAMPLES.md` | `scripts/prove-store.mjs` | **Proven**: 3,525 brand, 1,933 seller, 187 sample |

## 2. Photos

| Item | Finished means | Proof | State |
|---|---|---|---|
| Library photos | None in use, none left in the folder | `scripts/prove-store.mjs` | **Proven**: none |
| Replacements | Each place's or brand's own photo. No generated picture shown as real | `LIBRARY-PHOTOS.md` | **Proven** |
| Brand product photos | Source recorded for each; rights list by brand | `PHOTO-RIGHTS.md` | **Proven**; permission waits (below) |

## 3. Nothing made up

| Item | Finished means | Proof | State |
|---|---|---|---|
| Store | Rating numbers removed from product data | same | **Proven** |
| Claims | Every other claim traced to a source or removed | copy review, twice | **Proven**, except the items for Amit below |

## 4. Shopping journey

| Item | Finished means | Proof | State |
|---|---|---|---|
| Delivery slot | Chosen at checkout, shown on the order | journey, web and phone | **Proven** |
| Gift wrap | Added per order with a message, shown on the order | same | **Proven** |
| Filters by specification | On each category with enough facts to filter | same | **Proven** |
| Customer reviews, several sellers | Need real data. Left out, with no blank area | page check | **Proven**: left out |

## 5. Pages and states

158 page addresses, every page type, at 320 and 390 (Chromium) and 768 and 1440 (Safari's engine): no missing file, no broken picture, no script error and no sideways scroll. Journeys to the end at 390 and 1440 in both engines: store order and its return, and AHA! State: **Proven**.

## 5a. Department design

| Item | Finished means | Proof | State |
|---|---|---|---|
| Study | How good shopping sites present each kind of department, used as reference and never copied | `DEPARTMENT-DESIGN.md` | **Proven** |
| Build | Cards, filters and department fronts suit what is sold | side by side with approved pages, web and phone | **Proven** |

## 6. Expert reviews

Six separate reviewers, each looking twice: merchandising, visual design, photography, copy, accessibility and speed, adversarial testing. All serious faults are fixed. Faults from the second look were fixed and checked with the reviewers' own scripts; the reviewers did not look a third time. State: **Proven**.

Small points left as they are: some products show on a styled background instead of white, and a few neighbouring cards use close shades.

## 7. Final checks

| Check | Result |
|---|---|
| Typecheck, lint, production build | Pass |
| `scripts/prove-store.mjs` | No faults |
| Speed at 500,000 products | Slowest first request 0.21 s, one user at a time on a Mac Studio (`STORE-SCALE.md`) |
| Phone loading on a slow connection (1.6 Mbps, slowed processor) | 1.4 to 2.6 s on 15 of 16 pages. My orders takes 4.8 s, because the demo keeps orders in the browser |
| Money | Part and full cancellations add up to the exact rupee paid |

## Waits for Amit

- Axis Bank's real 10X and 5X rates. The demo assumes 40 and 20 points per ₹100.
- Permission to use the brands' photos in public. Nobody has been contacted.
- The support number 1860 419 5555 and its 24×7 hours.
- A legal check on selling DJI Osmo cameras. The BIS mark on the toys is not confirmed.
- Live hosting for 500,000 products needs a paid database.

## Cannot be done here

- Testing on an iPhone simulator: this Mac has no Xcode simulator. Safari's engine is tested instead.
- Testing with a real screen reader. Names, focus order and announcements are checked by script.
