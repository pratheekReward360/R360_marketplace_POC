# EdgeStore — every journey, every screen

One responsive website (Next.js) that is also the app experience on phones. Every screen below works on
**web (≥1024px)** and **phone (<1024px, app-style with bottom tabs)**. An Expo app can reuse the same data,
logic and design tokens later.

Each journey lists its screens in order. "States" are the extra versions every screen must handle.

---

## 0. Shell, sign-in and system

| # | Screen | Route | What's on it |
|---|---|---|---|
| 0.1 | Header (web) / top bar + tab bar (phone) | all | Axis + open EDGE REWARDS lockup, search, live points pill, cart, Ask AHA!, avatar menu; phone tabs Store · AHA! · Orders · Points |
| 0.2 | Sign in | `/login` | Mobile number or Customer ID, "Login with Axis" (SSO hand-off) |
| 0.3 | OTP | `/login/otp` | 6-digit OTP with autofill, resend timer, wrong-OTP state |
| 0.4 | Session expired | `/login?expired=1` | Friendly note + sign in again |
| 0.5 | Global search | `/search?q=` | Instant suggestions (overlay) → full results grouped: products, pages, help |
| 0.6 | Notifications | `/notifications` | AHA! alerts, order updates, expiring points, offers; read/unread, mark all read |
| 0.7 | Not found | any bad URL | 404 with search + shortcuts |
| 0.8 | Error | on crash | "Something went wrong" + retry |
| 0.9 | Offline | when offline | Offline banner + cached content |

## 5. Reward Store

| # | Screen | Route | What's on it |
|---|---|---|---|
| 5.1 | Store home (landing page: `/` opens it) | `/store` | Search with suggestions, balance, full category menu (web), categories, collections, "covered by your points", our picks |
| 5.1a | All categories | `/store/categories`, `/store/categories/[id]` | Department → category → sub-category, one level at a time on phone; empty ones say so |
| 5.1b | Brands | `/store/brands` | A to Z, search, a page at a time |
| 5.1c | Buy again | `/store/buy-again` | Products from earlier orders |
| 5.1d | Compare | `/store/compare` | Up to four products side by side |
| 5.2 | Category / listing | `/store/c/[category]` | Breadcrumb, tiles one level down, sort, filters (brand search, points range, in stock, delivery), offers, compare, loads a page at a time |
| 5.3 | Store filters | sheet | Full filters, live count |
| 5.4 | Product detail | `/store/p/[id]` | Gallery, variants, price in points, pay your way, delivery by pincode, specs, compare, similar |
| 5.5 | Wishlist | `/store/wishlist` | Saved products, move to cart |
| 5.6 | Cart | `/cart` | Lines, qty, remove, save for later, pay your way, totals |
| 5.7 | Checkout — address | `/checkout/address` | Saved addresses, add / edit address |
| 5.8 | Checkout — review & pay | `/checkout/pay` | Order summary, delivery dates, slide to redeem |
| 5.9 | Order placed | `/orders/[id]?new=1` | Success, delivery estimate |

## 11. My Points

| # | Screen | Route | What's on it |
|---|---|---|---|
| 11.1 | My Points | `/points` | Points card, quick actions, expiring, earn chart, recent history |
| 11.2 | Points history | `/points/history` | Filters (earned / redeemed / expired / refunded), search, month groups |
| 11.3 | Transaction detail | `/points/history/[id]` | What, when, where, related order |
| 11.4 | Expiring points | `/points/expiring` | Batches by date, best ways to use them |
| 11.5 | Ways to earn | `/points/earn` | Card spend, referrals, milestones |
| 11.6 | Your tier | `/points/tier` | Burgundy benefits, milestone progress |

## 12. AHA! agent

| # | Screen | Route | What's on it |
|---|---|---|---|
| 12.1 | AHA! chat | `/aha` | Streaming answers, step checklists, plan cards, action buttons, voice, chips |
| 12.2 | Conversation | `/aha/[id]` | Resume a past chat |
| 12.3 | History | `/aha/history` | Past conversations |
| 12.4 | Watching for you | `/aha/watch` | What AHA! is tracking (prices, orders, expiring points), alerts log |
| 12.5 | AHA! settings | `/aha/settings` | What AHA! may do on its own, limits, confirmations |

## 13. Orders (everything bought)

| # | Screen | Route | What's on it |
|---|---|---|---|
| 13.1 | My orders | `/orders` | Every store order, by month |
| 13.2 | Order detail (store) | `/orders/[id]` | Items, tracking timeline, address, invoice, cancel / return |
| 13.3 | Cancel / return | `/orders/[id]/return` | Pick items, reason, refund to points, pickup slot |

## 14. Account and help

| # | Screen | Route | What's on it |
|---|---|---|---|
| 14.1 | Account | `/account` | Profile summary, shortcuts |
| 14.2 | Profile | `/account/profile` | Name, mobile, email (from bank, read-only) |
| 14.3 | Addresses | `/account/addresses` | List, add / edit / delete, default |
| 14.5 | Cards | `/account/cards` | Axis cards that earn points |
| 14.7 | Preferences | `/account/preferences` | Notifications, language, reduce motion, reset demo data |
| 14.8 | Help centre | `/help` | Search, topics, recent orders shortcut |
| 14.9 | Help topic | `/help/[topic]` | FAQs |
| 14.10 | Contact / raise a request | `/help/contact` | Pick order, issue, message → ticket |
| 14.11 | Request status | `/help/requests/[id]` | Ticket timeline |
| 14.12 | Terms / privacy | `/legal/[doc]` | Static text |

---

## States every screen handles
Loading (skeletons) · Empty · Error with retry · Offline · Not enough points (suggest Points + Pay) ·
OTP wrong / expired · Payment failed · Session expired · Long names and big numbers.

Sections keep the numbers of the full platform, so some are missing.
