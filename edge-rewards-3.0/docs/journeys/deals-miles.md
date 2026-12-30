# Grab Deals and Points/Miles Transfer (SCREENS.md §7, §8)

Grab Deals: partner offers for Axis card holders. Pick cashback or 5X EDGE REWARD Points, activate, shop on the
partner site (or in store), and follow the purchase from tracked to credited.
Points/Miles Transfer: move EDGE Miles to 7 airline and hotel programmes at 1 : 2. Link once, confirm with OTP,
watch it land.

Owned files

| What | Where |
|---|---|
| Contracts | `packages/api/src/contract/deals.ts`, `packages/api/src/contract/miles.ts` |
| Mock back end | `packages/mocks/src/domains/deals.ts`, `packages/mocks/src/domains/miles.ts` |
| UI | `apps/web/features/deals/*` (kit, hero, home, category, deal, go, saved, tracker), `apps/web/features/miles/*` (kit, hub, link, amount, verify, transfer, history) |
| Routes | `app/deals/**`, `app/miles/**` |
| Assets | `public/assets/deals/logos/*.png`, `public/assets/deals/wordmarks/*.png`. All logos render through the shared `BrandLogo`, whose `brandArt()` maps each brand to its one canonical mark, so most of these resolve to the shared art; Amazon Prime, Joyalukkas and Pai International still use these files |

## Routes

| # | Route | What's on it |
|---|---|---|
| 7.1 | `/deals` | "Dil Se *Deals*" with the open\|GRAB DEALS wordmark as eyebrow; Saved and Deal tracker in the header (labelled buttons on web, icon buttons with a count on phone). One filter bar: category chips + brand search (search swaps the page for a results grid). Hero carousel: deep wine card, photo bleeding in from the right (top on phone), split headline (Black Italic + Light), a real white button, live "Ends in" countdown, autoplay + dots. Shop by brand (`BrandBubble`, 10 brands, real logo tiles, offer under the name). Top deals: 3 columns on web (9), 2 on phone (6). Saved + tracker entry rows. In-store offers rail. AHA! tip (saved this year, from `useWallet`). |
| 7.2 | `/deals/c/[category]` | fashion, electronics, beauty, mobiles, travel, gifting, food, grocery. Category chips, All / Online / In store, sort Best value / Ending soon / New — both in the URL (`?mode=&sort=`, nuqs). Count line, grid, empty state per filter, unknown category state. |
| 7.3 | `/deals/[id]` | Title is the brand ("*Myntra*"). Brand card: photo band (`ViewTransition deal-<id>` from the tile), logo overlapping, split headline, about line, chips (live countdown — amber under 24h, cards, stores, min order), "Activated · GD-…" when live. Choose your reward (`RadioCards`, cashback vs 5X EDGE REWARD Points) or the single reward; spend calculator (slider, animated result in burgundy, cap / min-order notes, honest compare line with the rupee value of points). How it works (numbered 3-up on web, vertical on phone). Where to use it (in store). Terms accordion. Sticky right rail on web (reward, result, countdown, Activate & shop, save, tracker, AHA! tip); sticky action bar on phone. Similar deals (4 across on web). 404 → "This deal has ended". |
| 7.4 | `/deals/[id]/go?a=<activation>` | "Taking you to *Myntra*": coin → travelling dots → partner logo, phase text, progress bar, then "Deal activated". Tracking ID (copy), reward, coupon code for discount deals (copy), card, valid until. "Continue to Myntra" opens an explainer sheet (would open the partner site in a new tab) with **Add a demo purchase** (order value chips) → tracker. Checklist "So your reward tracks". Missing/expired activation → empty state. |
| 7.5 | `/deals/saved` | Ending soon (≤ 3 days, amber count) + more saved; unsave with Undo toast; empty state. |
| 7.6 | `/deals/tracker?new=<id>` | On the way / Credited totals, All / In progress / Credited filter, one card per purchase with a 4-stage track (tracked → pending → confirmed → credited) and dates, current note, expected-by. `?new=` rings and scrolls to the new one. Web rail: totals, how tracking works, help tip. |
| 8.1 | `/miles?partner=<id>` | "Points/Miles *Transfer*". Wine balance card (EDGE Miles, partner-miles equivalent, EDGE REWARD Points, yearly limit bar). Airlines / Hotels tiles with real logo tiles and Linked state (from `account.memberships.list`); selection = ring + tick, no scale, kept in the URL. Web sticky rail: the selected partner (photo, what your miles become, ratio, ETA, membership, CTA). Phone: floating bar above the tab bar. How it works, recent transfers. |
| 8.2 | `/miles/[partner]/link` | Stepper (Partner · Link · Amount · Verify) inside the card. Membership number (partner-specific label, hint, placeholder) + last name; client validation; **409 `name_mismatch`** shows a field error plus a friendly explanation. Already linked → linked card + "Link a different account" (unlink). Success → toast → amount page. |
| 8.3 | `/miles/[partner]?miles=` | Not linked → redirects to link. Big amount input (Indian grouping), quick chips + Max, slider, live "KrisFlyer gets" (animated), min 1,000 / balance / yearly limit errors, membership row with Change. Web rail summary; phone bar. Below-minimum balance → explainer state. |
| 8.4 | `/miles/[partner]/verify?miles=` | From → to visual, summary rows, can't-be-reversed note. "Get OTP to confirm" → `miles.transfers.create` (requires_otp) → OTP section (autofill, auto-submit, wrong / expired errors, resend timer). Invalid amount → state with a way back. |
| 8.5 | `/miles/transfers/[id]?new=1` | SuccessTick + confetti when new (only within 10 min of creation). Hero number, live status (progress bar + `Timeline`, polls every 2s until credited; confetti + toast when it credits while you watch), details, EDGE Miles left, what's next. 404 state. |
| 8.6 | `/miles/transfers` | All / In progress / Credited, month groups, status badges, totals in the header, empty states, web rail with balance. |

## Endpoints

### `deals.*` (tag `Deals`)

| id | Method & path | Notes |
|---|---|---|
| `deals.home` | `GET /deals/home` | promos, categories (with counts), brands, top (9), instore (8), savedCount, tracker summary |
| `deals.list` | `GET /deals?category=&mode=&sort=best\|ending\|new&q=` | `page(DealCard)` + `category`. best = highest reward value (points valued at ₹0.20) |
| `deals.get` | `GET /deals/{id}` | `Deal`: rewards, defaultReward, credit timelines, steps, terms, stores, live `activation`, similar. 404 |
| `deals.activate` | `POST /deals/{id}/activations` `{ reward }` | `Activation` (tracking id `GD-XXXXXX`, 24h validity, card, coupon code). 404, 410 `deal_ended`, 422 `reward_unavailable` |
| `deals.activations.get` | `GET /deals/activations/{id}` | 404 |
| `deals.activations.purchase` | `POST /deals/activations/{id}/purchase` `{ amountInr }` | **Demo only** (production: affiliate network webhook). Creates a tracked purchase + notification |
| `deals.saved.list` / `.add` / `.remove` | `GET /deals/saved`, `PUT|DELETE /deals/saved/{id}` | ending soonest first |
| `deals.tracker` | `GET /deals/tracker` | summary (pending / credited ₹ + points) + `TrackedPurchase[]` with per-stage dates |

### `miles.*` (tag `Miles`)

| id | Method & path | Notes |
|---|---|---|
| `miles.overview` | `GET /miles` | partners, limits (min 1,000, yearly cap 1,20,000, used), recent 3 |
| `miles.partners.get` | `GET /miles/partners/{id}` | `{ partner, limits }`. 404 |
| `miles.transfers.create` | `POST /miles/transfers` `{ partnerId, miles }` | → `requires_otp`. 402 `insufficient_miles`, 409 `not_linked`, 422 `below_minimum` / `over_yearly_limit` |
| `miles.transfers.confirm` | `POST /miles/transfers/{id}/confirm` `{ otp }` | 401 `otp_invalid` (`000000`), 410 `otp_expired` (3 min), 409 `already_confirmed`. Spends miles, records the order, notifies |
| `miles.transfers.resendOtp` | `POST /miles/transfers/{id}/otp` | 429 `too_soon` (30s) |
| `miles.transfers.get` | `GET /miles/transfers/{id}` | live state: submitted → sent_to_partner (+6s in the demo) → credited (+18s) |
| `miles.transfers.list` | `GET /miles/transfers?state=in_progress\|credited` | confirmed transfers + totals |

Linking uses the shared `account.memberships.link` / `.list` / `.unlink`.

## Cross-journey hooks

- `spendMiles` on confirm (shows in points history as "Transfer to KrisFlyer").
- `recordOrder` kind `transfer`, href `/miles/transfers/<id>?new=1`; `updateOrder` sets it to Credited when the partner credits.
- `notify`: transfer submitted, miles credited, deal purchase tracked.
- `provide('search.deals')` (deals + category pages) and `provide('search.miles')` (partners + the hub).
- Seeds match the shared ones: the Myntra purchase that earned 920 points ~6 days ago (wallet `txn_3`), `tr_SQ1` 5,000 EDGE Miles → 10,000 KrisFlyer ~63 days ago, Air India + KrisFlyer linked.

## Demo walkthrough

1. `/deals` → tap the Myntra hero → pick 5X points, drag the calculator → **Activate & shop**.
2. Go screen: watch it activate → **Continue to Myntra** → **Add a demo purchase** → tracker opens with the new order ringed.
3. `/deals/croma` → **Activate offer** (in store, stays on the page). `/deals/samsung` → coupon code on the go screen.
4. Heart a deal → `/deals/saved` (ending soon section) → remove → Undo.
5. `/miles?partner=krisflyer` → Transfer to KrisFlyer → 2,500 → Continue → **Get OTP to confirm** → `000000` (wrong) → any other 6 digits → live tracker credits in ~18s with confetti. It is in My orders and notifications.
6. `/miles/etihad-guest` → redirected to link → any 12-digit number + last name "Sharma" → name-mismatch error → "Kapoor" → linked → amount page.

Verified end to end in Chrome at 1440×900 and 390×844 (scripts drove both flows), zero console errors; `pnpm --filter web typecheck` has no errors in these files.

## Known gaps

- Partner hand-off never leaves the app (by design); purchase tracking only advances for demo purchases at "Tracked" — later stages are seeded.
- Saved-deal reminders are copy only (no scheduled notification).
- Activations expire after 24h; there is no list of past activations.

## Polish round (10/10 review)

- One logo footprint (rounded square via shared `BrandLogo`); tiles end on a meta row (countdown · In store); hero/tile photos never repeat on one screen; offers say "back", not "CB".
- `/deals`: phone actions sit on the title row (`phoneActions`), readable wordmark eyebrow, one-line phone sub, hero CTA clears the tab bar, in-store offers as a 4×2 grid on web (rail on phone), wallet tip rendered after mount (no hydration mismatch).
- Category: phone keeps one mode control + a "Sort" chip that opens a sheet.
- Deal page: one focal number on web (rail), credit timelines never break, in-store activation shows an "Offer active" success panel (rail and phone bar) instead of a disabled button.
- Go: two-column composition (facts grid + sticky checklist rail with the CTA, phone bar), expired state titled "Link *expired*".
- Saved: one list for small sets with an inline "n ending soon" badge.
- Miles: hub partner bar sits above the tab bar (`--tabbar-h`), one 4-up partner grid, flat balance card, short transfer rows; amount shows the below-minimum error as you type; verify uses an EDGE Miles mark (not the points coin), scrolls the OTP into view and collapses the summary on phone, CTA in the rail on every web step; transfer detail has a horizontal hero, "Status" for past transfers, date/time on their own line, human reference `EM-…`.
- Round 5: tracker stage badges carry an icon (Tracked eye, Pending clock, Confirmed tick, Credited double tick); tile copy never repeats the brand and never breaks at a hyphen; "Axis Bank card" never splits; even step copy; name mismatch is said once, at the field; the live transfer page opens at the top after the OTP step.
- Final round: tracker tones follow the colour rule (Tracked/Pending neutral, Confirmed brand, Credited success; icons tell them apart); go route fallback is the go skeleton; activated online chip shows the tracking ID only on phone; Samsung uses a Galaxy photo (self-hosted) and "Phones, watches and home appliances."; partner references use partner codes (SQ, AI, 6E, EY, AF, MB, HH) and read "Shown when sent" until sent; phone header icons carry count badges off the glyph.
