# Flights, Travel hub and My trips (SCREENS.md §2, §2.1, §4)

Search flights with a fare calendar, pick a fare family, add travellers, seats and add-ons, and pay with points,
card or both through the shared checkout (`useCheckout`, kind `flight`). The booking becomes a Trip with a
boarding-pass e-ticket in **My trips**, where you can change the date or cancel. My trips also renders the stays and
experiences that the hotels/experiences journey creates.

Owned files

| What | Where |
|---|---|
| Contract | `packages/api/src/contract/flights.ts` |
| Mock back end | `packages/mocks/src/domains/flights.ts` (handlers, drafts, `onPaid('flight')`, date changes, `search.flights`) + `domains/flights/data.ts` (airports, airlines, demo route, meals) + `domains/flights/engine.ts` (deterministic schedules, pricing, fare families, seat maps) |
| UI | `apps/web/features/travel/*` (hub), `apps/web/features/flights/*` (search, results, booking), `apps/web/features/trips/*` (list, detail, cancel, change) |
| Routes | `apps/web/app/travel/page.tsx`, `app/travel/flights/{page, book/[offer]/{page, travellers, seats, addons, pay}}`, `app/trips/{page, [ref], [ref]/cancel, [ref]/change}` |

## Routes

| # | Route | What's on it |
|---|---|---|
| 2.1 | `/travel` | Hero: open \| TRAVEL EDGE wordmark and "Your next trip, *sorted.*" over a high-res wing-above-the-clouds photo (Unsplash, sharp at 2x; the 328px cut-out was too small). Search panel: Flights · Hotels · Experiences, 56px fields and button. Recent searches (edge fade), "Your next trip" card (countdown and check-in/meeting note on web), perks, trending destinations, offers. |
| 2.2 | sheet | Airport picker: search by city / code / airport / country, Recent (from your searches), Popular. Also used as the city picker for Hotels / Experiences. |
| 2.3 | sheet | Date picker: month grids with one weekday header, lowest fare per adult under each day (compact "19.4k"), one highlight per month (burgundy text + dot). Round trip picks a range; return fares switch to the return direction. Hotels use the same sheet as a stay range without fares. |
| 2.4 | sheet | Adults / children / infants (≤ 9 seats, one infant per adult) + cabin (Economy, Premium economy, Business). |
| 2.5 | `/travel/flights?from&to&date[&ret]&pax[&chd&inf&cabin]` | No `date` → next Saturday ≥ 14 days out, computed in the browser and written back into the URL. Title "Mumbai to *Goa*", Modify (inline panel on web, sheet on phone). Date strip with fares (7 equal cells + week arrows on web; full-bleed scroller centred on the day on phone). Sort tabs with live values (Best value · Cheapest · Earliest · Fastest). Filters (prices in points or ₹, stops, departure time, airlines with logos + lowest price, live counts): sticky left rail on web, sheet on phone with "Show N flights". Sort, filters and unit live in the URL (`nuqs`). AHA! tip (cheaper day nearby → Switch). Flight cards: real logos, one tag style (only Best value is solid), "N seats left", sold-out cards greyed at the end, Flight details. Skeletons, empty route, filtered-empty, error states. |
| 2.6 | `…&ret=…[&out=<offer>]` | Two steps: 1 Onward → 2 Return (the onward choice lives in `out=` so refresh works), sticky bottom bar with both flights and the combined total → Continue. |
| 2.8 | sheet | Flight details: legs with terminals and aircraft, layovers (and terminal changes), baggage, fare rules. |
| 2.9 | `/travel/flights/book/[offer]?pax&chd&inf[&ret][&d]` | Stepper (Fare → Travellers → Seats → Add-ons → Pay). Flight summary card (morphs from the result card: `flight-<offerId>`). Saver / Flexi / Flexi Plus cards (price per adult, + vs Saver, included vs not), Saver sold-out state, fare rules. Rail: summary + Continue; phone: sticky total + Continue (Details opens the breakdown). Continue creates the **draft** (`?d=<draftId>` from here on). Expired / sold-out / not-found states. |
| 2.10 | `…/travellers?d=` | Saved travellers (account.travellers) as tickable rows with counts per type ("1 of 2 adults"); you are pre-ticked. Add a new traveller (sheet: title, names, DOB checked against the travel date, save to my travellers). Contact from the bank profile, or different mobile/email. Optional GST. |
| 2.11 | `…/seats?d=` | Seat map per flight (tabs on multi-leg / round trips): nose, column letters, EXIT rows, free / paid / XL / taken / your pick legend; traveller chips — tap a seat to seat the active traveller, auto-advance; exit rows refused for children. Live summary. Skip → seats at check-in. |
| 2.12 | `…/addons?d=` | Meals per flight (photos, Veg / Non-veg, qty ≤ travellers; included on Flexi Plus and long international flights), extra check-in baggage per direction, Trip Secure insurance (burgundy switch). Live summary. |
| 2.13 | `…/pay?d=` | Review (flights, travellers + seats per leg, add-ons, contact, fare-rule tip with Edit links), price breakdown, `CheckoutPanel` in the web rail, inline + `CheckoutBar` on phone. Already-paid draft → "This booking is done" + View your trip. |
| 2.15 | `/trips/[ref]?new=1` | Works for flights, stays and experiences. Confetti + SuccessTick, "You're going to *Goa*", points used (+ ₹ on card) and live balance left. Boarding pass per flight (clipped rounded corners, cut-through notches, dashed perforation, barcode; 2×2 details on phone, 4 across on web). What's next: add a stay in the city (hotels URL with the arrival → return dates), airport cab, Grab Deals. |
| 4.1 | `/trips` | Upcoming / Past / Cancelled tabs with counts, AHA! "while you slept" line (latest alert on an upcoming trip), trip cards (photo morphs `trip-<ref>`, type, status, dates, PNR/ref, airline logo, "In 17 days"). Rail: plan your next trip, help. Empty state per tab. |
| 4.2 / 4.3 | `/trips/[ref]` | Renders every trip type from `Trip.details`: flight → boarding passes (Onward / Return groups), web check-in (opens 48 h before; then a link to the airline), travellers + seats per leg, fare and baggage, payment; hotel → voucher (check-in/out, nights, rooms, confirmation, directions, call); experience → voucher with QR code, slot, tickets, meeting point, directions. Rail: Change date (flights), Add to calendar (.ics), Help, Cancel booking; AHA! alerts. Cancelled / past / 404 states, `?changed=1` toast + note. |
| 4.4 / 4.5 | `/trips/[ref]/cancel[?done=1&pts&inr&fee]` | Pick travellers / rooms / tickets (all = whole trip), reason chips, live refund quote (`trips.cancelQuote`): fee, points back now, ₹ to card. Confirm sheet → `trips.cancel` → done page with refund timeline. AHA! nudges to change the date instead. Not-cancellable state. |
| 4.6 | `/trips/[pnr]/change` | Onward / Return switch on round trips, fare calendar showing what a move costs per day (same airline and route), the day's flights with "to pay", review card (old → new, fare difference, change fee). Nothing to pay → Confirm; otherwise the shared checkout (kind `flight`). Lands on `/trips/[pnr]?changed=1`. |

## Endpoints (`flights.*`, tag `Flights`)

| id | Method & path | Notes |
|---|---|---|
| `flights.hub` | `GET /flights/hub` | Origin airport, trending destinations (lowest fare in the next 2 months), promos. |
| `flights.airports` | `GET /flights/airports` | All airports + popular codes + recent codes (from searches). |
| `flights.searches.recent` | `GET /flights/searches/recent` | Recent searches with a future date. |
| `flights.calendar` | `GET /flights/calendar?from&to&start&days&cabin` | Lowest adult fare per day (`null` = none). 404 `airport_not_found`, 422 `same_airport`. |
| `flights.search` | `GET /flights/search?from&to&date&cabin&adults&children&infants` | Offers (sorted by departure, tagged best_value / cheapest / fastest, seatsLeft, soldOut), airlines summary, AHA! line with a cheaper date. 422 `date_in_past`, `date_too_far`, `too_many_infants`. Records the search. |
| `flights.offer` | `GET /flights/offers/{id}?ret&adults&children&infants` | Offer (+ return) with fare families and fare rules. 404 `offer_not_found`, 410 `offer_expired`, 409 `sold_out`, 422 `return_before_onward`. |
| `flights.drafts.create` | `POST /flights/drafts {offerId, returnOfferId?, fareId, pax}` | The draft id is the `refId` for `payments.create` (kind `flight`). 409 `fare_sold_out`. |
| `flights.drafts.get` | `GET /flights/drafts/{id}` | Draft with the live price breakdown (`lines`, `total`). 404 `draft_not_found`. |
| `flights.drafts.update` | `PATCH /flights/drafts/{id}` | Any of fareId, travellers, contact, gst, seats, meals, baggage, insurance. 409 `draft_paid`, `seat_taken`; 422 `travellers_mismatch`, `exit_row_adults_only`, `too_many_meals`. |
| `flights.drafts.seats` | `GET /flights/drafts/{id}/seats` | Seat map per leg (keys `out-0`, `ret-0`…), prices after fare benefits. |
| `flights.drafts.addons` | `GET /flights/drafts/{id}/addons` | Meals per leg, baggage per direction, insurance. |
| `flights.change.calendar` | `GET /flights/trips/{ref}/change/calendar?dir&start&days` | Cheapest "to pay" per day, change fee, airline. 409 `not_changeable`. |
| `flights.change.options` | `GET /flights/trips/{ref}/change/options?dir&date` | Same-airline flights with fare difference + fee. |
| `flights.change.create` | `POST /flights/trips/{ref}/change {dir, offerId}` | Change draft. If `toPay` > 0 pay it via payments (kind `flight`, refId = change id). |
| `flights.change.confirm` | `POST /flights/changes/{id}/confirm` | For changes with nothing to pay. 402 `payment_required`. |

**Fulfilment** — `onPaid('flight')`: a draft id (`fd_…`) becomes a Trip (`addTrip`, PNR from `newRef`, legs, travellers
with seats per leg as `"3D · 9C"`, fare, baggage incl. extra, check-in opens 48 h before, an AHA! alert),
`recordOrder` (kind `flight`, href `/trips/<pnr>`), `notify` (travel), and returns `/trips/<pnr>?new=1`. A change id
(`fc_…`) moves the legs, resets seats on the moved flight, adds an AHA! alert, updates the order, notifies, and
returns `/trips/<pnr>?changed=1`. Cancellation uses the shared `trips.cancelQuote` / `trips.cancel`.

**Search** — `provide('search.flights')`: routes ("Mumbai to Goa", "bom goi", "goa" → from Mumbai) with the lowest
fare, and flight trips by PNR / city.

**Data** — schedules, prices, seats and "seats left" are seeded by route + date, so an offer id
(`6E5102_BOMGOI_20261024_Y`) always rebuilds the same flight after a refresh. 1 pt = ₹0.20. Mumbai → Goa is hand-made:
IndiGo 6E 5102 07:05 → 08:20, Akasa QP 1311 09:40, 6E 6157 always sold out, QP 1314 with 2 seats left (Saver sold out),
a one-stop Air India via Bengaluru, ~18–22k points per adult on a Saturday. 26 airports incl. Dubai, Singapore, Bali,
Malé, Bangkok, London, Paris (direct and one-stop on IndiGo, Air India, Akasa, Air India Express, Singapore Airlines,
Etihad, Air France). Seed trip K4T7QM gets one "while you slept" alert.

## Demo walkthrough

1. `/travel` → Search flights (Mumbai → Goa, next long weekend, round trip, 2 travellers). Open Depart to see the fare
   calendar.
2. Results: pick IndiGo 6E 5102 as onward, any return → Continue. (One way: tap a card.)
3. Fare: pick Flexi → Continue. Travellers: you're ticked; tick Riya. Seats: tap two seats (front rows cost points,
   standard seats are free on Flexi). Add-ons: one meal + Trip Secure.
4. Pay: the default split is points + card (total > 90% of 48,250). Slide to pay → card sheet: CVV `123`, OTP
   `000000` shows the wrong-OTP error, any other 6 digits pays. CVV `000` = declined. All-points payments ≥ 50,000
   ask for an OTP.
5. Lands on `/trips/<pnr>?new=1` (confetti, points used, balance left, boarding pass, What's next). `/trips` lists it.
6. Change date on K4T7QM (Saver: ₹2,250 fee, slide to pay in points) → `?changed=1`. Cancel any trip → refund timeline.

## Verified

`tsc --noEmit` clean for web, `@edge/api` and `@edge/mocks`. Every route at 1440×900 and 390×844: hub and its
sheets (dates with fares, airport search, travellers), results (one way, round-trip return step, filters sheet,
filtered-empty, no-route, bad-search, international), fare (incl. Saver sold out, expired flight), expired draft,
travellers, seats, add-ons, pay, success, My trips (all tabs), trip detail for flight / past / cancelled / 404 and for
hotel and experience trips (injected in the shape the hotels journey writes, also with `?new=1`), cancel + done,
change (paid via checkout on Saver K4T7QM, free on a Flexi booking). Full journeys walked in the browser — one way and
round trip: search → fare → travellers → seats → add-ons → points + card with a wrong then right bank OTP → success →
My trips → cancel / change. Zero console errors on both sizes.

## Design rules used

- One selected style for cards/rows/options: `SELECTED` in `features/flights/lib.ts` (`bg-blush/50 ring-2 ring-inset ring-burgundy`); chips stay solid burgundy.
- Hand-built phone scrollers use `EDGE_FADE` (same file).
- Trip status colour comes from `tripTone(status.code)` in `features/trips/lib.ts` (confirmed = brand, completed = neutral, cancelled = danger).
- Every booking step uses `BookingSummary` (one title, one sub, same line order).

## Known gaps

- Cancellation fee is the shared flat ₹1,500 per traveller (`trips.cancelQuote`), so fare rules quote the same fee for
  every fare family; Flexi / Flexi Plus differ on change fee, baggage, seats and meals.
- The draft isn't time-limited (no fare-hold countdown) and prices aren't re-checked at payment.
- Seats per traveller are stored in the shared `Trip` as one string per traveller (`"3D · 9C"`, leg order) because
  the trip schema has a single `seat` field.
- One fare family applies to both directions of a round trip; changes stay on the same airline.
- No live flight status, web check-in or boarding pass download (check-in links out to the airline).
- "Airport cab" in What's next goes to the Grab Deals travel category (no cab-booking journey yet).
