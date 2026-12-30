# Hotels and Experiences (SCREENS.md §3)

Find a stay, see it properly (photos, rooms, map, reviews), pick a room and rate, name the lead guest and pay with
points, card or both. Same for experiences: pick a date, a time and tickets, then pay. Every booking becomes a Trip,
an order in My orders and a notification.

Owned files

| What | Where |
|---|---|
| Contracts | `packages/api/src/contract/hotels.ts`, `packages/api/src/contract/experiences.ts` |
| Mock back end | `packages/mocks/src/domains/hotels.ts` (+ `hotels.data.ts`), `packages/mocks/src/domains/experiences.ts` (+ `experiences.data.ts`) |
| UI | `apps/web/features/hotels/*`, `apps/web/features/experiences/*` |
| Routes | `app/travel/hotels/{page, [id]/page, [id]/rooms/page, [id]/book/page}.tsx`, `app/travel/experiences/{page, [id]/page, [id]/book/page}.tsx` |

## Routes

| # | Route | What's on it |
|---|---|---|
| 3.1 / 3.2 | `/travel/hotels?city=GOI&in=&out=&rooms=&guests=` | "Stays in *Goa*". Search summary bar (web: City · Check-in · Check-out · Rooms and guests + **Modify search**; phone: one pill). Web: filter rail on the left (scrolls with the page, nothing hidden), count + sort select + List/Map segmented, all 44px. Phone: sticky Filters chip (with count) · Map chip · divider · sort chips — nothing floats over the cards. AHA! tip from the API, based on the stays on screen (with filters on it never names a hidden stay) (e.g. "Check in Sun, 25 Oct instead and save 5,500 pts at Cliffside Resort" → **Shift dates**, or "4 stays have free cancellation" → **Show them**). Hotel cards: swipeable photos with dots (arrows on hover on web), save heart, one badge, name + area, hotel class stars, distance, guest rating, highlights, inclusions in plain ink with a burgundy tick, "Only 2 left" (amber), price per night **and** total for the stay in points (same unit on both lines), "Pay with points" badge when your balance covers the stay, "Points + Pay" when it doesn't. Sold-out cards are greyed with **Try other dates**. Missing dates default in the browser to the next Saturday ≥ 14 days out, 3 nights. All state lives in the URL (nuqs). |
| — | Map view (`&view=map`) | Stylised SVG city map drawn per city (coast, rivers, lakes, parks, ring roads, area labels — no map library). Price pins (coin + "47k" / "1.8L"); a sold-out stay is a small hollow grey dot with no pill (its card in the list / carousel says why; selected = burgundy ring). Marker layout (`city-map.tsx` `solve`/`layout`): the fit uses each marker's full box (pill, icon + label, hotel disc + name), so everything sits at least 12px inside the frame and the drawn cluster is centred; pins never touch (14px between pills) — a crowded pill steps sideways or up (never below its dot, never over another marker's spot, its leader line never running under another marker) with a leader line back to a dot on the real spot; landmarks never move and never get a leader line: icon on its own spot with the label towards the centre, away, above or below, else the icon alone; the nearest place a ride away is always drawn (if it won't fit beside the hotel, the map zooms in on the two of them). The hotel disc is treated as a circle, kept 8px clear. The phone results map fits the area between the search pill and the carousel and turns the drawing when that fills it 10%+ better (e.g. Kolkata's wide spread in a tall frame); area names under the pill or carousel are hidden. Area names under a marker or cut by the edge are hidden. With filters that leave no stays, the count, Sort and List/Map (phone: Map + sort chips) are hidden, and the empty state names each filter that's on as a chip with × (the price filter reads the same everywhere via `priceLabel()` in `lib.ts`: "Under 17,000 pts" below the cheapest stay, else "Up to 20,000 pts") (one tap removes just that one) plus Clear all; with a single filter it says "“Under 10,000 pts” hides all 6 stays in Goa." and offers **Show all 6 stays**. Web cards end in one footer under a rule: inclusions left, price right. Web: the filter rail steps aside (Filters button opens the sheet), the toolbar sticks under the site header and the page scrolls so the map fills the screen; 400px compact list + map taking the rest (~60%). Long, thin cities (Goa, Mumbai, Chennai, Singapore, Bali, Delhi) are drawn turned in landscape frames so the stays run corner to corner — hovering a card lights its pin, clicking a pin highlights and scrolls to its card. Phone: full-height map, search pill on top, snap carousel of cards at the bottom in sync with the selected pin, floating **List** pill. |
| 3.3 | Filters | Price per night (slider, points; an out-of-range max reads "Under 17,000 pts"), hotel class ("5-star 2"), guest rating, free cancellation, breakfast included, amenities (6 + show all) — each with counts from `facets`. Web rail applies live (slider debounced); phone sheet keeps a draft and shows **Show N stays** from a live count query. Clear all. |
| 3.1 | Modify sheet | City chips (with stay counts), two-month range calendar on the app's one convention (Sunday first, "Sun Mon … Sat" headers, today ringed, ends solid burgundy, range blush, past days off, max 30 nights), rooms and guests steppers. Web: rooms and guests side by side so the sheet fits 900px without scrolling. The subtitle adds something the title doesn't (results: weekend nights cost more / your filters stay on; detail and rooms: prices and rooms update for the new dates). Also used on the detail and rooms pages without the city. |
| 3.4 | `/travel/hotels/[id]` | "Cliffside Resort, *Vagator*" with stars, rating (jumps to reviews), distance (jumps to map), save + share. Gallery: one DOM — 1 + 4 mosaic on web with "Show all N photos", full-bleed swipe with a counter on phone; the lead photo morphs from the results card (`hotel-<id>`). Why guests pick it (3 icon rows), About (680px measure; read more on phone), **Choose your room** (all rooms and rates, see 3.6; each rate is its own rounded tile, so the selected ring never meets the card's edge; on phone the stay total sits under the nightly price), What this place offers (6 + show all), Where you'll be (places under 1 km are a quiet "Walk to" line under the map — "Kapaleeshwarar Temple · 5 min walk" — never pins; the map shows the hotel and the places a ride away; airports are listed only; the list beside/below shows the ride-away places with distances), What guests say (score, 4 bars, 3 reviews), Good to know (check-in/out tiles, ID, children, pets, payment, contact). Web: sticky booking panel (dates/guests as plain rows with Change → modify sheet, selected room + rate + cancellation, total for the stay as the hero, per-night line, "your points cover 34%" bar, **Reserve**). Phone: save + share in the app bar; sticky bar with the total, the selected room (tap → rooms) and **Reserve**. The cheapest bookable rate is pre-selected; the choice lives in the URL (`?room=&rate=`). |
| 3.5 | Photo gallery | Full-screen overlay (Radix dialog): swipe on phone, arrows + ← → keys on web, thumbnails, counter, Esc closes. |
| 3.6 | `/travel/hotels/[id]/rooms` | "Choose your *room*": each room as a card (photo, m², beds, view, sleeps, up to 3 features, "Most booked" as a solid pill on the title line) with its rates as radio rows: board + price per night on line one, then cancellation, perks and the stay total — never truncated, stacked on phone. A room sold out for the dates collapses to one line with **Try other dates**; a room that can't fit the guests says so. Same booking rail / phone bar as the detail page. |
| 3.7 + 3.8 | `/travel/hotels/[id]/book?in&out&rooms&guests&room&rate` | "Confirm your *stay*". Stay card (photo morphs from the hero, dates with check-in/out times, nights, room + board + Change, then the cancellation terms across the card's full width in a soft panel). **Who's checking in?** — saved adult travellers as chips (you first) or Someone else (title + first + last name); confirmation goes to the bank mobile/email. **Special requests** chips + note (300). Price card: the receipt lines, then `CheckoutPanel bare` with the kit's `summary` "Total" header, pay your way and the slide (web rail) / inline + `CheckoutBar` (phone): "Slide to book · 33,780 pts + ₹35,844". Guests and pay are one page (the two SCREENS rows), so there is one less step. |
| 3.9 | `/trips/<ref>?new=1` | Owned by the flights/trips journey. We create the Trip; that page renders it. |
| 3.10 | `/travel/experiences?city=&cat=&max=` | "Things to do in *Goa*" (or "Experiences *worth the trip*"). City chips with counts, category tabs with icons and counts (empty categories hidden), AHA! tip, always with an action ("Your 48,250 pts cover 3 of these for two" → **Show them** sets `max`, shown as a removable chip and no second tip; when nothing fits: "Lightest on points here: … from 4,500 pts each. Your card can pay the rest." → **See it**); with `max` on, the tab and city counts count only what's shown, 3-column cards (photo morphs into the detail hero `experience-<id>`, category · city, title, rating + review count, duration, free cancellation / instant, "from 8,000 pts per person"). |
| 3.11 | `/travel/experiences/[id]` | Headline in the Axis style ("Desert safari *with BBQ dinner*"), gallery + overlay, 6 quick facts, summary + about, what's included / not, meeting point on the city map, good to know, reviews (each experience has its own three reviews in `EXP_OWN_REVIEWS`; the category pool is only a fallback). Booking widget (web sticky rail; phone inline + sticky bar): 21-day date strip (closed / full days struck through; every chip reads weekday · date (the month lives in the label: "Date · October 2026"; a 1st-of-month chip says "Nov" underneath); web fades + ‹ › arrows in the Date label row, never over a card, paging 4 days; the picked day scrolls to the middle), time slots (sold out, "3 left"), tickets with `QtyStepper` (capped by places left), live total. First open date and slot are pre-selected; selection lives in the URL (`?date=&slot=&t=adult.2,child.1`). |
| 3.12 | `/travel/experiences/[id]/book` | "Confirm your *booking*": summary (date + time, tickets, meeting point, cancellation), lead guest, price card + checkout → Trip type `experience` → `/trips/<ref>?new=1`. |

States: skeletons with the real layout on every page; a city with no stays or an unknown city (404 `unknown_city`)
gets "Find a *stay*" (no accent on bad news, no search bar) and a full-width empty state with city chips; bad dates (422 `invalid_dates` → Change dates); no
filter matches (Clear all filters); hotel / experience not found; book page without a room ("Pick a room first");
room sold out at quote time (409 → Pick another room); time slot gone; error with retry everywhere else.

## Endpoints

| Id | Method + path | Notes |
|---|---|---|
| `hotels.cities` | GET `/hotels/cities` | 10 cities (IATA code, name, tz, image, stay count) |
| `hotels.search` | GET `/hotels?city&in&out&rooms&guests&sort&maxPoints&stars[]&minRating&amenities[]&freeCancellation&breakfast` | Cards + `facets` (always for the whole city) + `tip`. Errors 404 `unknown_city`, 422 `invalid_dates` |
| `hotels.get` | GET `/hotels/{id}?in&out&rooms&guests` | Detail with rooms and rates for the stay, `bestRateId`. 404 `not_found` |
| `hotels.quote` | GET `/hotels/{id}/quote?…&roomId&rateId` | Price lines, total, cancellation policy text. 409 `sold_out`, 422 `too_many_guests` |
| `hotels.bookings.create` | POST `/hotels/bookings` | Holds the room (15 min) → draft id for `payments.create` (kind `hotel`) |
| `hotels.save` | PUT `/hotels/{id}/saved` | Heart on cards and detail |
| `experiences.list` | GET `/experiences?city&category&q&maxPoints` | Cards + city and category counts + tip (with an optional `href` action) |
| `experiences.get` | GET `/experiences/{id}` | Detail, ticket types, 21 days of availability |
| `experiences.bookings.create` | POST `/experiences/bookings` | → draft id for `payments.create` (kind `experience`). 409 `slot_sold_out`, 422 `no_tickets` / `too_many_tickets` |

Pricing: all-inclusive, 1 pt = ₹0.20, Fri/Sat nights +12%, non-refundable rates 8% cheaper. A ₹9,800 Goa room is
49,000 pts a night. Fulfilment (`onPaid('hotel' | 'experience')`): `addTrip` (full `HotelTripDetails` /
`ExperienceTripDetails`, image = the hotel's lead photo, AHA! alert line when there are special requests),
`recordOrder` (kind `hotel` / `experience`, `href /trips/<ref>`), `notify` (travel), returns `/trips/<ref>?new=1`.
Search: `provide('search.hotels')` (city "Stays in Goa" hits + hotels) and `provide('search.experiences')`.

Data: 48 hotels in all 10 cities the home search offers (Goa 6 incl. `cliffside-resort-vagator` and
`seaview-villa-candolim`, Mumbai 5, Delhi 5, Bengaluru 4, Chennai 4, Hyderabad 5, Kolkata 5, Dubai 5, Singapore 4,
Bali 5), 24 experiences (every hotel city has at least one). **386 photos, every one unique** (no hotel shares a
photo with another hotel, an experience, or another journey), all verified HTTP 200 on `images.unsplash.com`.
The only cross-journey reuse is deliberate: AHA! and the home teaser show Cliffside / Seaview / Palm Grove with
those hotels' own photos.

## Demo walkthrough

1. Home → Travel search → Hotels → Goa, or open `/travel/hotels?city=GOI`.
2. Tap **Shift dates** on the AHA! tip (prices drop; Fort View, sold out on the weekend, comes back). Toggle Map.
3. Open **Cliffside Resort, Vagator** (photo morphs). Cliff Pool Villa is sold out on weekend stays.
4. Pick *Deluxe Sea View · Breakfast included · Free cancellation* → **Reserve**.
5. Keep Aarav as lead guest, add **High floor** → slide. The stay costs more than the 48,250-point balance, so the
   split is points + card: card sheet → any CVV + any 6-digit OTP (CVV `000` = declined, OTP `000000` = wrong).
6. Lands on `/trips/<ref>?new=1`; the stay is also in My orders, Points history and Notifications.
7. Experiences: `/travel/experiences?city=GOI` → Spice plantation → pick a date, add a child → Continue → slide.
   20,500 pts fits the balance and is under 50,000, so it confirms with no OTP.

## Known gaps

- `recordOrder` uses `href: /trips/<ref>` (the order's detail page); the `?new=1` link is only the post-payment redirect.
- The AHA! mock (`domains/aha.ts`) quotes its own nightly prices for Cliffside / Seaview / Palm Grove that differ from
  `hotels.search`; AHA! should read prices from the hotels endpoints.
- Maps are stylised, not geographic; pins come from the API as % positions on each city's drawing.
- Hotel cancellation uses the shared `trips.cancel` (whole stay); no per-room cancel or change-dates for hotels.
- No saved-stays list page (the heart persists via `hotels.save`); no price-change (409) simulation at draft time.
- Some city "food" photos are representative dishes rather than shot in that exact city; heritage hotels in Kolkata
  and Hyderabad use colonial / palace-style photos that are not of those exact buildings.
