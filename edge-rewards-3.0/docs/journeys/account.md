# My Points, My orders, Account, Help, Sign-in, Notifications, Search, Legal (SCREENS.md §0.2–0.6, §11, §13.1, §14)

Everything around the member: the points wallet and its history, every order in one list, the account (profile,
addresses, travellers, cards, memberships, preferences), sign-in with OTP, notifications, global search, the help
centre with service requests, and the legal pages.

Owned files

| What | Where |
|---|---|
| Contracts | `packages/api/src/contract/help.ts` (new), `packages/api/src/contract/search.ts` (added `search.trending`) |
| Mock back end | `packages/mocks/src/domains/help.ts`, `packages/mocks/src/domains/search.ts` (auth/account/wallet/orders/notifications handlers are the shared ones) |
| UI | `apps/web/features/{points,orders,account,auth,notifications,search,help,legal}/*` |
| Routes | `app/points/**`, `app/orders/page.tsx` (list only), `app/account/**`, `app/login/**`, `app/notifications`, `app/search`, `app/help/**`, `app/legal/[doc]` |

## Routes

| # | Route | What's on it |
|---|---|---|
| 11.1 | `/points` | "My *Points*". Hero card: the live **BurgundyCard** (imported from `features/home`), three numbers (worth, EDGE Miles, earned this month) and four quick actions with the 3D EDGE icons (Redeem → `/store`, Transfer → `/miles`, Vouchers → `/vouchers`, Ask AHA! → `/aha?q=…`). Earnings chart (see below), Recent activity (5 lines, real brand logos), right rail: Expiring soon (amber, days left), Milestone bonus (progress with knob), Ways to earn + one AHA! tip. Phone: card is zoomed to fit, the second app bar is hidden because the tab root already shows the Axis top bar. |
| — | Earnings chart | `wallet.earnings`. One series, so no legend; the header carries the selected month's number and the change vs the month before. Columns ≤ 24px, 4px rounded caps, one hairline grid on clean ticks (0 / 1k / 2k …), selected month burgundy, others a lighter step of the same hue, value label on the selected cap only. Hover (mouse) shows a dark tooltip with points + rupee value; tap / arrow keys select a month. Whole column slot is the hit target. Bars grow in with a spring. |
| 11.2 | `/points/history` | Search (debounced), category select, kind chips (All · Earned · Redeemed · Transferred · Expired · Refunded · Bonus), all **in the URL** (`?q=&kind=&cat=`, nuqs). Expiring-soon strip, month groups with sticky headers and labelled totals ("+2,346 earned · −1,250 used"), infinite scroll (`useApiPages(wallet.history)`, 8 per page) with a Load more fallback, empty / no-match / error states. Web rail: balance + Redeem / Earn more, "Points missing?" help. |
| 11.3 | `/points/history/[id]` | `wallet.txn`. Title "Points *earned / redeemed / moved*", logo, big signed amount (green for credits), rupee value, badges, When / Type / Reference / Rupee value, **Balance after**, link to the related trip / voucher / order / transfer (`ref.href`). "Something not right?" → `/help/contact?order=<ref>`. 404 state. |
| 11.4 | `/points/expiring` | `wallet.expiring`. Total + worth, first batch countdown, batches with date tiles and days left, "Good ways to use them" (suggestion cards), "Or put them to work" (card bill, miles), AHA! tip, "How expiry works". Nothing-expiring empty state. |
| 11.5 | `/points/earn` | `wallet.waysToEarn` as cards (rate badge, CTA). Referral card (`#refer`): photo band, copy-able code (clipboard with fallback toast), Share (Web Share API, falls back to copy), 3-step how it works. |
| 11.6 | `/points/tier` | Tier band (Axis mark, "Burgundy", member since, tier ladder Classic → Burgundy Private), benefits grid, milestone ring (burgundy → pink with the knob at the end), "₹1.2L to go", days left, monthly pace needed, links to cards and card-spend history. |
| 13.1 | `/orders` | Tabs All · Travel · Store · Vouchers · Bills · Transfers · Subscriptions (`?tab=`). Single-kind tabs page with `useApiPages(orders.listOrders)`; Travel (flight+hotel+experience) and Bills (bill+card_bill) merge one query per kind. Month groups; rows show thumbnail (logo / voucher art cropped to the logo / product cut-out), title, subtitle, date, what was paid (pts, ₹ or both), status badge (tone from the API) → the order's `href`. Per-tab empty states with the right CTA. Web rail: help + AHA! tip. |
| 14.1 | `/account` | Profile summary (initials, name, tier badge, member since, masked mobile/email) + Points / Worth / EDGE Miles; three groups: Your activity (orders with count, trips, vouchers, points history, notifications with unread badge), Your details, Help and legal (open requests badge). Sign out → `auth.logout` → `/login`. |
| 14.2 | `/account/profile` | Read-only bank data with lock icons + how to change it (Axis Mobile / branch). |
| 14.3 | `/account/addresses` | Cards (default ringed and first), Edit / Delete (toast with **Undo**) / Set as default, dashed "Add a new address" tile. Sheet form: Home/Work/Other, name, +91 mobile, pincode (auto-fills city + state for common prefixes), lines, city, state select, default checkbox. Inline validation on submit, errors clear as you type. |
| 14.4 | `/account/travellers` | Cards with title + name, You / Adult / Child / Infant, born + age, passport (masked) + expiry, flyer number. Sheet: type (Adult 12+ / Child 2–11 / Infant <2) — picking a DOB switches the type, titles follow the type (Mr/Ms/Mrs or Mstr/Miss), names letters-only "as on ID", DOB must match the type, optional passport (A1234567 format, not expired, 6-month warning). Remove with Undo (not for yourself). |
| 14.5 | `/account/cards` | CSS card art per product (Burgundy, Atlas with contour lines, Burgundy Debit), real Axis mark, chip, last 4, network; earn rate, primary badge, bill due + "Pay with points" → `/bills/card?card=<id>`. |
| 14.6 | `/account/memberships` | Linked programmes with real logo tiles, masked number, linked date, Transfer miles → `/miles/<partner>`, Unlink (confirm sheet → `account.memberships.unlink`). "Link another programme" → `/miles/<partner>/link`. |
| 14.7 | `/account/preferences` | Push / SMS / email / WhatsApp switches, language (English / हिन्दी), reduce motion, personalised offers — every change saves at once with a "Saved" tick (rolls back on error). Reset demo data → confirm sheet → `demo.reset`, clears `edge3.*` local/session storage, reloads home. |
| — | Account web layout | Every account sub-page has a sticky left nav on web (Account home + the six sections). |
| 0.2 | `/login` | Bare page (no shell). Web: brand panel (banner photo, Axis + open EDGE REWARDS, "Welcome to the *EDGE World*", three value props) + form. Phone: Axis bar + brand band + form. Mobile number (+91, 6–9 start, 10 digits) or Customer ID (6–12 digits) segmented; "Login with Axis" → `auth.sendOtp`. Visiting `/login` calls `auth.logout` (the header's Sign out links here). |
| 0.3 | `/login/otp` | `OtpInput` (autocomplete one-time-code) + WebOTP SMS autofill on Android Chrome, auto-submit on 6 digits, resend countdown (from `resendInSec`), expiry (from `expiresInSec`), wrong OTP: shake + haptic + "2 tries left", locks after 3 until resend. Success tick "Welcome back, *Aarav*", invalidates all queries, then `?next=` (same-site paths only) or home. Pending request lives in `sessionStorage` — no phone number in the URL. Missing request → "Let's start again". |
| 0.4 | `/login?expired=1` | Amber "Your session ended" note above the form, eyebrow "Sign in again". |
| 0.5 | `/search?q=&type=` | Pill input with as-you-type suggestions (`search.suggest`, 140ms debounce, keyboard ↑ ↓ Enter Esc, matched text bold, terms + top hits). Results (`search.query`) grouped by type with chips + counts (`?type=` narrows), visual groups (products, vouchers, hotels, experiences, deals) as tiles, others as rows. Before typing: recent searches (localStorage, remove one / clear all), trending terms, Jump to shortcuts (`search.trending`). No results: suggestions + Ask AHA!. Header search lands here. |
| 0.6 | `/notifications` | All / Unread segmented, groups Today · Yesterday · Earlier this week · Earlier, kind visuals (AHA! orb, logo/image, coin for points, icons), unread = blush row + dot + bold. Tap marks read (optimistic) and opens `href`. Mark all read (optimistic, rolls back on error). Web rail: AHA! is watching + notification settings. |
| 14.8 | `/help` | "How can we *help?*" with live FAQ search (`help.search`), 9 topics, popular questions, rail: help with a recent order (→ contact with the order picked), your requests (`#requests`), talk to us (raise a request, chat with AHA!, tel:, mailto:). |
| 14.9 | `/help/[topic]` | FAQ accordion (Radix, animated height), `?faq=<id>` opens and scrolls to one, follow-up link chips, "Was this helpful?" (`help.faq.feedback`), rail: still need help + other topics. 404 state. |
| 14.10 | `/help/contact?order=` | Three numbered steps: pick the order (radio cards from `orders.listOrders`, or "Something else"), issue type (`help.issues` for that order kind), message (20–1000 chars) + contact by phone/email. Web summary rail with ticks + submit; phone sticky submit bar. 409 duplicate → link to the open request. |
| 14.11 | `/help/requests/[id]` (`?new=1`) | `?new=1`: SuccessTick + confetti. Status-led title ("We're *on it*" / "Request *resolved*"), subject + order link, conversation (agent left in lavender, you right in burgundy, typing hint), reply box while open, progress `Timeline`, reference / raised / resolve-by. Polls every 15s while open — the agent's first reply lands ~45s after raising. 404 state. |
| 14.12 | `/legal/terms`, `/legal/privacy` | Static, 68ch measure, 18px body on web, sticky "On this page" nav, link to the other doc. Unknown doc → 404. |

## Endpoints

### `help.*` (tag `Help`, new)

| id | Method & path | Notes |
|---|---|---|
| `help.home` | `GET /help` | `{ topics: HelpTopic[], popular: Faq[], contact }` |
| `help.topic` | `GET /help/topics/{id}` | `{ topic, faqs, related }`. 404 `not_found`. |
| `help.search` | `GET /help/search?q=` | Ranked FAQ matches (every word must match; title hits score higher). |
| `help.faq.feedback` | `POST /help/faqs/{id}/feedback` `{ helpful }` | |
| `help.issues` | `GET /help/issues?kind=` | Issue types for an `OrderKind` (or account-level when no kind). |
| `help.tickets.list` | `GET /help/requests` | `TicketSummary[]` newest first. |
| `help.tickets.get` | `GET /help/requests/{id}` | `Ticket` = summary + `resolveBy`, `timeline[]` (done/current/todo), `messages[]`. 404. |
| `help.tickets.create` | `POST /help/requests` `{ orderId?, issue, message, contactBy }` | 404 `order_not_found`, 409 `duplicate` (`details.id` = open request). SLA by kind (24–72h). |
| `help.tickets.reply` | `POST /help/requests/{id}/messages` `{ body }` | 409 `closed` when resolved. |

Mock: topics + 33 FAQs, two resolved sample requests (Domino's code, damaged Milton bottle). Ticket status and
timeline are computed from time (assigned after 1 minute; agent replies arrive 30–45s after you write). Provides
`search.help` (topics + FAQ hits → `/help/<topic>?faq=<id>`).

### `search.*`

| id | Notes |
|---|---|
| `search.query` `GET /search?q&type` | Merges every `providers('search.')` result (each wrapped in try/catch) with 30 built-in "Go to" pages, scores, de-duplicates by type+href, groups in a fixed type order, sorts groups by their best hit. 8 per group, 50 when `type` is set. |
| `search.suggest` `GET /search/suggest?q` | Up to 6 terms (vocabulary + hit titles) and 5 hits; trending terms when `q` is empty. |
| `search.trending` `GET /search/trending` | **New.** Trending terms + 4 shortcuts for the empty state. |

### Shared endpoints used (unchanged)

`wallet.get`, `points.history|txn|expiring|earnings|waysToEarn|tier`, `orders.list`, `account.*` (me, addresses,
travellers, cards, memberships, preferences, `demo.reset`), `auth.session|sendOtp|verifyOtp|logout`,
`notifications.list|read|readAll`.

## Demo walkthrough

1. **Sign in** — avatar menu → Sign out (or open `/login?expired=1&next=/points`). Enter `9820043210` → Login with
   Axis. On the OTP screen type `000000` (shake, "2 tries left"), then any other 6 digits → "Welcome back, Aarav" →
   lands on `/points`.
2. **My Points** — hover / tap the chart columns; open Recent activity → IndiGo booking → "View trip"; back, open
   Expiring soon → pick a suggestion. `/points/history`: type "voucher", tap Redeemed, change category; scroll for
   more. `/points/earn` → Copy the referral code. `/points/tier` → ring + monthly pace.
3. **Orders** — `/orders`, switch tabs (Travel merges flights/hotels; empty tabs show the right CTA), open any row.
4. **Help** — `/help` → search "expire" → open the answer (accordion opens and scrolls) → "No" → Raise a request.
   Pick the IndiGo order → "Change my booking" → write 20+ characters → Submit → request page with confetti; wait
   ~45s and the agent's reply arrives (15s polling). Submit the same order + issue again → duplicate notice.
5. **Account** — Addresses: Add (try Save empty → errors; pincode 560001 fills Bengaluru/Karnataka), delete one →
   Undo. Travellers: add a child, pick a 2024 DOB → type switches to Infant and the title to Mstr/Miss. Cards,
   Memberships (Unlink → confirm), Preferences (toggle → "Saved"; Reset demo → reloads with seed data).
6. **Notifications** — bell → Unread filter → tap one (opens it, marked read) → Mark all read.
7. **Search** — header search "goa" → grouped results (flights, hotels, experiences from other journeys + built-in
   pages); `/search` shows recent + trending.

## Notes for other journeys

- Search: register `provide('search.<domain>', (q) => SearchHit[])` and return your best hits first; give `image`
  for products/vouchers/hotels so they render as tiles.
- Help: link "Get help" on any order page to `/help/contact?order=<orderId>`; the order kind picks the issue list.
- Memberships link to `/miles/<partnerId>` and `/miles/<partnerId>/link` with the partner ids used by
  `account.memberships.link` (`krisflyer`, `air-india-maharaja`, `indigo-bluchip`, `etihad-guest`, `flying-blue`,
  `marriott-bonvoy`, `hilton-honors`).
- Cards page links "Pay with points" to `/bills/card?card=<cardId>`.

## 10/10 polish round (what changed)

- One art per brand: every thumbnail goes through the kit's `BrandLogo`/`brandArt` map (`Thumb` in
  `features/points/visuals.tsx`); product cut-outs sit on the soft field; photos fill. One list-thumb size: 44px.
- Green only for done: credits are ink with a "+"; "Confirmed"/upcoming order states use the brand tone
  (`statusTone` in `features/orders/orders-page.tsx`); amber only when ≤ 90 days.
- Hydration: data the header also fetches (wallet, notifications) renders only after hydration (`useHydrated`),
  so a cached response can never mismatch the server HTML.
- My Points hero shows numbers the card doesn't (this month, expiring, saved this year); chart columns grow with a
  CSS transition that survives resizes. Txn detail is a label-over-value grid; transfers show "−5,000 Miles".
- Search: two-column web layout (sticky band inside the main column, rail with recent searches + AHA! + help),
  header search hidden on /search, whole-row tile groups with "See all N", labelled suggestions in display case.
- Account: 3 × 6 rows with sub-lines (equal cards), Sign out as a row, phone email on its own line; "+" icon in the
  phone app bar and a dashed tile on web for Add address / traveller; link-style row actions; card rows on web.
- Login: recomposed brand panel (member photo, scale-class headline), "Log in", neutral placeholder; OTP starts at
  the top on phone. Help: duplicate notice in the rail above Submit (warning tone), order row inside the request
  card, AHA! tip after "No". Legal: three columns with scroll-spy TOC and a Questions rail.

## Round 3 (what changed)

- Points lines use their order's art (`useOrderArt` in `features/points/visuals.tsx`), so the food walk and the
  hotel show the same photos as My orders; titles clamp to 2 lines; times join with non-breaking spaces.
- Numbers use the `t-stat-*` scale and text uses the type scale only (no ad-hoc `text-[NNpx]` left in these features).
- Done = green everywhere (Delivered, Completed, Credited, Resolved); order subtitles no longer repeat the status.
- Destructive confirms (Reset demo, Unlink) use the kit `destructive` button. "Saved" sits next to its switch and
  shows at once (rolls back on error). Request Send is a kit Button with the neutral disabled state.
- /help/contact: step errors sit under the step title and the page scrolls to the step start, so the message is on
  screen on phone; an odd last issue card spans both columns.
- /search keeps its back arrow on phone (kit rule); the sticky band sits under the app bar.

## Round 4 (what changed)

- /points/earn: self-hosted 1600w referral photo; the headline sits on a solid `burgundy-deep` panel (white ≈ 10:1).
- /points: hero shows Saved this year, Expiring (links to /points/expiring) and Your tier; the duplicate Expiring card
  and the chart cap label are gone, so each number appears once.
- Preferences: "Saved" cross-fades over the sub-line on phone and floats beside the switch on web; rows never reflow.
- Points lines: subtitles wrap to 2 lines (numbers never cut) and use house style ("Grab Deals", "5X points", "Burgundy card").
- Search: the sticky band is full-bleed and opaque with a hairline once stuck; list subtitles wrap.
- Request: human phone title, composer and Send share top and bottom, one 24-hour time format (mock `fmtWhen`).
- Login/OTP: "+91" with a divider and gap, Customer ID placeholder "6–12 digits", OTP boxes fill the column.
- Account: EDGE Miles replaces "Open requests 0"; profile stacks label over value on phone; date fields use a Lucide
  calendar over the native picker; card-face labels ≥12px; no amber corner stripes.
- Help: "Transfers to partners" with a transfer icon; brand names never split (`keepBrand`); curly quotes and an
  unbroken phone number in legal copy; a locked contact step shows only its hint.
- /account, /orders, /help, /notifications point back to Home (no tab bar on these pages now).

## Final round

- Mobile fields use the kit `TextField prefix="+91"` (login and address sheet look identical).
- Phone search suggestions sit in the flow under the box (no overlap), sized to whole rows: phone 4 terms + 2 hits,
  web 5 + 3, so the list never scrolls or cuts a row.
- Phone login: the brand band and the form share the 16px gutter.
- One link wording ("See all"); help rail request sub-lines wrap to 2 lines.

## Known gaps

- The Etihad tile is hard to read at 48px (shared asset in `/assets/logos`).
- `Txn` has no `image`: the UI maps well-known brand names in the title to logo files (`features/points/visuals.tsx`).
  Suggest adding `image` to `Txn` in `contract/wallet.ts`.
- `/search` hides the header search with a page-scoped style; a `hideSearch` option on the shared header is cleaner.
- Reduce motion is saved and applied for the current session (a style override); a shared hook in `Providers`
  (`MotionConfig`) is needed to apply it on every load and to JS (Motion) animations.
- Language preference is stored only; there is no Hindi copy yet.
- The app does not gate pages on `auth.session`; session expiry → `/login?expired=1` needs a shared 401 handler.
- `wallet.expiring` / `wallet.tier` milestone values are fixed in the shared mock (2,400 pts on 31 Dec, ₹2.8L of ₹4L).
- Orders tab counts are not shown (would need a counts endpoint); grouped tabs (Travel, Bills) load up to 100 per kind.
- Pincode → city/state uses a small prefix table; production should call a pincode service.
