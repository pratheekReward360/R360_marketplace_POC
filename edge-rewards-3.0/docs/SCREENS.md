# EDGE 3.0 — every journey, every screen

One responsive website (Next.js) that is also the app experience on phones. Every screen below works on
**web (≥1024px)** and **phone (<1024px, app-style with bottom tabs)**. An Expo app can reuse the same data,
logic and design tokens later.

Each journey lists its screens in order. "States" are the extra versions every screen must handle.

---

## 0. Shell, sign-in and system

| # | Screen | Route | What's on it |
|---|---|---|---|
| 0.1 | Header (web) / top bar + tab bar (phone) | all | Axis + open EDGE REWARDS lockup, search, live points pill, cart, Ask AHA!, avatar menu; phone tabs Home · Travel · AHA! · Deals · Points |
| 0.2 | Sign in | `/login` | Mobile number or Customer ID, "Login with Axis" (SSO hand-off) |
| 0.3 | OTP | `/login/otp` | 6-digit OTP with autofill, resend timer, wrong-OTP state |
| 0.4 | Session expired | `/login?expired=1` | Friendly note + sign in again |
| 0.5 | Global search | `/search?q=` | Instant suggestions (overlay) → full results grouped: trips, products, vouchers, deals, help |
| 0.6 | Notifications | `/notifications` | AHA! alerts, order updates, expiring points, offers; read/unread, mark all read |
| 0.7 | Not found | any bad URL | 404 with search + shortcuts |
| 0.8 | Error | on crash | "Something went wrong" + retry |
| 0.9 | Offline | when offline | Offline banner + cached content |

## 1. Home

| # | Screen | Route | What's on it |
|---|---|---|---|
| 1.1 | Home | `/` | Hero (Burgundy card, AHA! bar), worlds grid, Your EDGE at a glance, Travel search, AHA! teaser, Redeem (products / vouchers / partners), Miles, Grab Deals, Bills & subscriptions, footer |

## 2. Travel — flights

| # | Screen | Route | What's on it |
|---|---|---|---|
| 2.1 | Travel hub | `/travel` | Hero, search panel (Flights · Hotels · Experiences), perks, trending trips, promos |
| 2.2 | Airport picker | sheet | Search airports, popular, recent |
| 2.3 | Date picker + fare calendar | sheet | Month grid with lowest points fare per day, one-way / return |
| 2.4 | Travellers & class | sheet | Adults / children / infants, cabin class |
| 2.5 | Flight results (one-way) | `/travel/flights?…` | Date strip, sort, filters (stops, times, airlines, points vs ₹), AHA! tip, flight cards |
| 2.6 | Flight results (round trip) | `/travel/flights?…&ret=` | Pick onward then return, sticky combined total |
| 2.7 | Filters | sheet (phone) | Full filter set, live count |
| 2.8 | Flight details | sheet / panel | Legs, layovers, baggage, fare rules, cancellation |
| 2.9 | Fare options | `/travel/flights/book/[offer]` | Saver / Flexi / Flexi Plus comparison |
| 2.10 | Traveller details | `…/travellers` | Pick saved travellers or add new, contact details, GST optional |
| 2.11 | Seat map | `…/seats` | Aircraft seat map per leg, free / paid seats, legend |
| 2.12 | Add-ons | `…/addons` | Meals, extra baggage, travel insurance |
| 2.13 | Review & pay | `…/pay` | Trip summary, fare breakdown, pay your way (points + card), slide to pay |
| 2.14 | Payment (card part) | `/pay/[intent]` | Axis card picker, CVV, bank OTP (mock), processing |
| 2.15 | Booking confirmed | `/trips/[pnr]?new=1` | Confetti, boarding pass, points used, what's next |
| 2.16 | Payment failed | `/pay/[intent]?failed=1` | Reason, nothing charged, retry |

## 3. Travel — hotels and experiences

| # | Screen | Route | What's on it |
|---|---|---|---|
| 3.1 | Hotel search | in hub / sheet | City, dates, rooms & guests |
| 3.2 | Hotel results | `/travel/hotels?…` | List + map toggle, sort, filters, AHA! tip |
| 3.3 | Hotel filters | sheet | Price, rating, star, amenities, free cancellation |
| 3.4 | Hotel detail | `/travel/hotels/[id]` | Gallery, highlights, rooms & rates, amenities, location, reviews, policies |
| 3.5 | Photo gallery | overlay | Full-screen swipe gallery |
| 3.6 | Room selection | `…/[id]/rooms` | Room types, board, cancellation, price in points |
| 3.7 | Guest details | `…/[id]/book/guests` | Lead guest, special requests |
| 3.8 | Review & pay | `…/[id]/book/pay` | Stay summary, pay your way, slide to book |
| 3.9 | Stay confirmed | `/trips/[ref]?new=1` | Voucher card, check-in info, add to calendar |
| 3.10 | Experiences | `/travel/experiences` | Categories, city filter, cards |
| 3.11 | Experience detail | `/travel/experiences/[id]` | Gallery, what's included, pick date & slot, tickets |
| 3.12 | Experience pay + confirmed | `…/[id]/book` → `/trips/[ref]` | Same pay + success pattern |

## 4. My trips (manage)

| # | Screen | Route | What's on it |
|---|---|---|---|
| 4.1 | My trips | `/trips` | Upcoming / past / cancelled, AHA! "while you slept" alerts |
| 4.2 | Trip detail (flight) | `/trips/[pnr]` | E-ticket, status, web check-in link, change / cancel |
| 4.3 | Trip detail (hotel / experience) | `/trips/[ref]` | Voucher, directions, contact, cancel |
| 4.4 | Cancel trip | `/trips/[ref]/cancel` | Pick travellers / rooms, refund breakdown (points back + ₹), confirm |
| 4.5 | Cancellation done | `/trips/[ref]/cancel?done=1` | Refund timeline |
| 4.6 | Change date | `/trips/[pnr]/change` | New date fare calendar, difference to pay |

## 5. Reward Store

| # | Screen | Route | What's on it |
|---|---|---|---|
| 5.1 | Store home | `/store` | Hero, balance, categories, collections, "fits your balance", bestsellers |
| 5.2 | Category / listing | `/store/c/[category]` | Grid, sort, filters (brand, points range, delivery), infinite scroll |
| 5.3 | Store filters | sheet | Full filters, live count |
| 5.4 | Product detail | `/store/p/[id]` | Gallery, variants, price in points, pay your way, delivery by pincode, specs, reviews, similar |
| 5.5 | Wishlist | `/store/wishlist` | Saved products, move to cart |
| 5.6 | Cart | `/cart` | Lines, qty, remove, save for later, pay your way, totals |
| 5.7 | Checkout — address | `/checkout/address` | Saved addresses, add / edit address |
| 5.8 | Checkout — review & pay | `/checkout/pay` | Order summary, delivery dates, slide to redeem |
| 5.9 | Order placed | `/orders/[id]?new=1` | Success, delivery estimate |

## 6. Gift cards & vouchers

| # | Screen | Route | What's on it |
|---|---|---|---|
| 6.1 | Vouchers home | `/vouchers` | Hero, categories, online / in-store, brand grid, AHA! tip |
| 6.2 | Category | `/vouchers/c/[category]` | Brand grid with filters |
| 6.3 | Voucher detail | `/vouchers/[brand]` | Card art, amounts, qty, self / gift toggle, how to use, terms |
| 6.4 | Gift details | `/vouchers/[brand]/gift` | Recipient name, email / mobile, message, card design, send now / schedule |
| 6.5 | Review & pay | `/vouchers/[brand]/pay` | Summary, pay your way, slide to redeem |
| 6.6 | Voucher ready | `/vouchers/orders/[id]?new=1` | Scratch to reveal code + PIN, copy, share |
| 6.7 | My vouchers | `/vouchers/wallet` | Active / used / expired, search |
| 6.8 | Voucher code | `/vouchers/wallet/[id]` | Code, PIN, barcode / QR for in-store, balance, expiry, mark used |

## 7. Grab Deals

| # | Screen | Route | What's on it |
|---|---|---|---|
| 7.1 | Deals home | `/deals` | Hero carousel, categories, shop by brand, top deals, in-store |
| 7.2 | Category | `/deals/c/[category]` | Deal grid, sort (best cashback, ending soon) |
| 7.3 | Brand / deal detail | `/deals/[id]` | Offer, choose cashback or 5X points, spend calculator, how it works, terms |
| 7.4 | Taking you to partner | `/deals/[id]/go` | Interstitial with tracking ID, "deal activated" |
| 7.5 | Saved deals | `/deals/saved` | Saved list, expiring soon |
| 7.6 | Deal tracker | `/deals/tracker` | Each purchase: tracked → pending → confirmed → credited |

## 8. Points / Miles transfer

| # | Screen | Route | What's on it |
|---|---|---|---|
| 8.1 | Transfer hub | `/miles` | Partners (airlines, hotels), ratios, balance |
| 8.2 | Link membership | `/miles/[partner]/link` | Membership number, name match check |
| 8.3 | Amount | `/miles/[partner]` | Amount in, live miles out, limits |
| 8.4 | Verify | `/miles/[partner]/verify` | Summary + OTP |
| 8.5 | Transfer submitted | `/miles/transfers/[id]?new=1` | Live tracker (submitted → sent → credited) |
| 8.6 | Transfer history | `/miles/transfers` | All transfers with status |

## 9. Bill Pay

| # | Screen | Route | What's on it |
|---|---|---|---|
| 9.1 | Bill Pay home | `/bills` | Due this month, timeline, your billers, categories, Pay by Rewards |
| 9.2 | Category billers | `/bills/c/[category]` | Search billers (by state for utilities) |
| 9.3 | Add biller | `/bills/add/[biller]` | Consumer number etc., nickname, fetch bill |
| 9.4 | Bill detail | `/bills/[id]` | Amount, due date, history, autopay status |
| 9.5 | Pay bill | `/bills/[id]/pay` | Pay your way, slide to pay |
| 9.6 | Receipt | `/bills/receipts/[id]` | BBPS reference, download |
| 9.7 | Autopay | `/bills/[id]/autopay` | Turn on, max amount, pay from points / card |
| 9.8 | Pay credit card bill with points | `/bills/card` | Pick card, total / minimum / custom, points split |
| 9.9 | Payment history | `/bills/history` | All bill payments, filters |

## 10. Subscriptions

| # | Screen | Route | What's on it |
|---|---|---|---|
| 10.1 | Subscriptions hub | `/subscriptions` | Monthly total, chart, active subs, next 30 days, AHA! insight |
| 10.2 | Subscription detail | `/subscriptions/[id]` | Plan, renewals, pay with points toggle, pause / cancel |
| 10.3 | Pause / cancel | sheet | Reason, effective date, confirm |
| 10.4 | Discover plans | `/subscriptions/discover` | OTT / music / news plans you can buy with points |
| 10.5 | Buy a plan | `/subscriptions/buy/[plan]` | Plan options, pay your way, slide to subscribe → success |
| 10.6 | Add existing subscription | `/subscriptions/add` | Detected from card spends, confirm to track |

## 11. My Points

| # | Screen | Route | What's on it |
|---|---|---|---|
| 11.1 | My Points | `/points` | Points card, quick actions, expiring, earn chart, recent history |
| 11.2 | Points history | `/points/history` | Filters (earned / redeemed / transferred / expiring), search, month groups |
| 11.3 | Transaction detail | `/points/history/[id]` | What, when, where, related order |
| 11.4 | Expiring points | `/points/expiring` | Batches by date, best ways to use them |
| 11.5 | Ways to earn | `/points/earn` | Card spend, Grab Deals, referrals, milestones |
| 11.6 | Your tier | `/points/tier` | Burgundy benefits, milestone progress |

## 12. AHA! agent

| # | Screen | Route | What's on it |
|---|---|---|---|
| 12.1 | AHA! chat | `/aha` | Streaming answers, step checklists, plan cards, action buttons, voice, chips |
| 12.2 | Conversation | `/aha/[id]` | Resume a past chat |
| 12.3 | History | `/aha/history` | Past conversations |
| 12.4 | Watching for you | `/aha/watch` | What AHA! is tracking (flights, renewals, expiring points), alerts log |
| 12.5 | AHA! settings | `/aha/settings` | What AHA! may do on its own, limits, confirmations |

## 13. Orders (everything bought)

| # | Screen | Route | What's on it |
|---|---|---|---|
| 13.1 | My orders | `/orders` | All / store / vouchers / bills / transfers / subscriptions |
| 13.2 | Order detail (store) | `/orders/[id]` | Items, tracking timeline, address, invoice, cancel / return |
| 13.3 | Cancel / return | `/orders/[id]/return` | Pick items, reason, refund to points, pickup slot |

## 14. Account and help

| # | Screen | Route | What's on it |
|---|---|---|---|
| 14.1 | Account | `/account` | Profile summary, shortcuts |
| 14.2 | Profile | `/account/profile` | Name, mobile, email (from bank, read-only) |
| 14.3 | Addresses | `/account/addresses` | List, add / edit / delete, default |
| 14.4 | Saved travellers | `/account/travellers` | List, add / edit (name as on ID, DOB, passport) |
| 14.5 | Cards | `/account/cards` | Axis cards that earn points |
| 14.6 | Loyalty memberships | `/account/memberships` | Linked airline / hotel programmes |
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

**Total: 114 screens and sheets across 15 sections (0–14).**
