import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, ISODate, ISODateTime, Price } from './common';
import { Trip } from './trips';

/**
 * Flights on Travel EDGE: airports, fare calendar, search, fare families, a booking draft
 * (travellers → seats → add-ons) that is paid through the shared checkout (`payments`, kind `flight`),
 * and date changes on booked trips.
 *
 * Prices are in EDGE REWARD Points with their rupee value (1 pt = ₹0.20). Times are local to the airport
 * and carry their UTC offset (e.g. `2026-10-24T07:05:00+05:30`).
 */

const T = 'Flights';

export const Iata = z.string().regex(/^[A-Z]{3}$/).meta({ description: 'IATA airport code', example: 'BOM' });

export const Cabin = z.enum(['economy', 'premium_economy', 'business']).meta({ id: 'Cabin' });
export type Cabin = z.infer<typeof Cabin>;

export const Airport = z
  .object({
    code: Iata,
    city: z.string(),
    name: z.string().meta({ example: 'Chhatrapati Shivaji Maharaj Intl' }),
    country: z.string(),
    countryCode: z.string().length(2),
  })
  .meta({ id: 'Airport' });
export type Airport = z.infer<typeof Airport>;

export const Airline = z
  .object({ code: z.string().meta({ example: '6E' }), name: z.string(), logo: z.string().meta({ description: 'Square logo tile URL' }) })
  .meta({ id: 'Airline' });
export type Airline = z.infer<typeof Airline>;

/** Same shape as a trip leg's place, so a booked offer becomes a trip without mapping. */
export const Place = z.object({ code: Iata, city: z.string(), airport: z.string(), terminal: z.string().optional() }).meta({ id: 'FlightPlace' });

export const Leg = z
  .object({
    flightNo: z.string().meta({ example: '6E 5102' }),
    airline: Airline,
    from: Place,
    to: Place,
    departAt: ISODateTime,
    arriveAt: ISODateTime,
    durationMin: z.number().int(),
    aircraft: z.string(),
  })
  .meta({ id: 'FlightLeg' });
export type Leg = z.infer<typeof Leg>;

export const Pax = z
  .object({
    adults: z.number().int().min(1).max(9),
    children: z.number().int().min(0).max(8).meta({ description: 'Age 2–11' }),
    infants: z.number().int().min(0).max(4).meta({ description: 'Under 2, on an adult’s lap' }),
  })
  .meta({ id: 'Pax' });
export type Pax = z.infer<typeof Pax>;

export const OfferTag = z.enum(['best_value', 'cheapest', 'fastest']);

export const FlightOffer = z
  .object({
    id: Id.meta({ description: 'Stable offer id: flight numbers, route, date and cabin', example: '6E5102_BOMGOI_20261024_Y' }),
    airline: Airline,
    legs: z.array(Leg).min(1),
    layovers: z.array(z.object({ code: Iata, city: z.string(), durationMin: z.number().int() })),
    stops: z.number().int().min(0),
    durationMin: z.number().int(),
    departAt: ISODateTime,
    arriveAt: ISODateTime,
    dayShift: z.number().int().meta({ description: 'Arrives this many days after the departure date (local time)' }),
    cabin: Cabin,
    price: Price.meta({ description: 'Lowest fare for one adult' }),
    total: Price.meta({ description: 'Lowest fare for all travellers in the search' }),
    seatsLeft: z.number().int().nullable().meta({ description: 'Shown when 5 or fewer are left; 0 = sold out' }),
    soldOut: z.boolean(),
    baggage: z.object({ cabin: z.string(), checkin: z.string() }).meta({ description: 'Baggage on the lowest fare' }),
    refundable: z.boolean().meta({ description: 'Lowest fare is partly refundable' }),
    tags: z.array(OfferTag),
  })
  .meta({ id: 'FlightOffer' });
export type FlightOffer = z.infer<typeof FlightOffer>;

export const FareId = z.enum(['saver', 'flexi', 'flexi_plus']);
export type FareId = z.infer<typeof FareId>;

export const FareOption = z
  .object({
    id: FareId,
    name: z.string().meta({ example: 'Flexi' }),
    tagline: z.string(),
    perAdult: Price,
    total: Price.meta({ description: 'This fare for all travellers (both directions on a round trip)' }),
    extra: Price.meta({ description: 'Difference to the Saver fare for the whole booking' }),
    baggage: z.object({ cabin: z.string(), checkin: z.string() }),
    benefits: z.array(z.object({ kind: z.enum(['baggage', 'change', 'cancel', 'seat', 'meal', 'priority']), label: z.string(), included: z.boolean() })),
    changeFeeInr: z.number().meta({ description: 'Per traveller, plus any fare difference' }),
    cancelFeeInr: z.number().meta({ description: 'Per traveller' }),
    soldOut: z.boolean(),
    popular: z.boolean(),
  })
  .meta({ id: 'FareOption' });
export type FareOption = z.infer<typeof FareOption>;

const Promo = z.object({ id: Id, eyebrow: z.string(), title: z.string(), body: z.string(), image: z.string(), href: Href, cta: z.string(), terms: z.boolean() });

export const Destination = z
  .object({ id: Id, code: Iata, city: z.string(), sub: z.string(), tag: z.string(), image: z.string(), from: Price.meta({ description: 'Lowest one-way fare per adult from the customer’s city' }), href: Href })
  .meta({ id: 'Destination' });
export type Destination = z.infer<typeof Destination>;

export const RecentSearch = z
  .object({ from: Airport, to: Airport, date: ISODate, ret: ISODate.nullable(), pax: Pax, cabin: Cabin, at: ISODateTime })
  .meta({ id: 'RecentFlightSearch' });
export type RecentSearch = z.infer<typeof RecentSearch>;

const n = (min: number, max: number, def: number) => z.coerce.number().int().min(min).max(max).default(def);
const PaxQuery = { adults: n(1, 9, 1), children: n(0, 8, 0), infants: n(0, 4, 0) };

/* ---------------- Discovery ---------------- */

export const hub = endpoint({
  id: 'flights.hub',
  method: 'GET',
  path: '/flights/hub',
  tag: T,
  summary: 'Travel hub content: trending destinations and offers',
  response: z.object({ origin: Airport, trending: z.array(Destination), promos: z.array(Promo) }),
});

export const airports = endpoint({
  id: 'flights.airports',
  method: 'GET',
  path: '/flights/airports',
  tag: T,
  summary: 'Airports we fly to, with popular and recent picks',
  response: z.object({ airports: z.array(Airport), popular: z.array(Iata), recent: z.array(Iata) }),
});

export const recentSearches = endpoint({
  id: 'flights.searches.recent',
  method: 'GET',
  path: '/flights/searches/recent',
  tag: T,
  summary: 'The customer’s recent flight searches (newest first)',
  response: z.array(RecentSearch),
});

export const calendar = endpoint({
  id: 'flights.calendar',
  method: 'GET',
  path: '/flights/calendar',
  tag: T,
  summary: 'Lowest fare per day (per adult) for a route',
  description: 'Errors: 404 `airport_not_found`, 422 `same_airport`.',
  query: z.object({ from: Iata, to: Iata, start: ISODate, days: n(1, 180, 60), cabin: Cabin.default('economy') }),
  response: z.object({ from: Iata, to: Iata, days: z.array(z.object({ date: ISODate, lowest: Price.nullable().meta({ description: 'null = no flights or all sold out' }) })) }),
});

export const search = endpoint({
  id: 'flights.search',
  method: 'GET',
  path: '/flights/search',
  tag: T,
  summary: 'Flights for one direction on one date',
  description: 'Errors: 404 `airport_not_found`, 422 `same_airport`, 422 `date_in_past`.',
  query: z.object({
    from: Iata,
    to: Iata,
    date: ISODate,
    cabin: Cabin.default('economy'),
    ...PaxQuery,
    ret: ISODate.optional().meta({ description: 'Return date when this is the onward search of a round trip (saved with recent searches)' }),
    notBefore: ISODate.optional().meta({ description: 'Earliest date the AHA! tip may suggest (e.g. after the onward flight on a return search)' }),
    notAfter: ISODate.optional().meta({ description: 'Latest date the AHA! tip may suggest (e.g. before the return date on an onward search)' }),
  }),
  response: z
    .object({
      from: Airport,
      to: Airport,
      date: ISODate,
      pax: Pax,
      cabin: Cabin,
      offers: z.array(FlightOffer),
      airlines: z.array(Airline.extend({ count: z.number().int(), from: Price })),
      aha: z.object({ text: z.string(), date: ISODate.nullable().meta({ description: 'A cheaper date to switch to' }) }).nullable(),
    })
    .meta({ id: 'FlightSearch' }),
});

export const offer = endpoint({
  id: 'flights.offer',
  method: 'GET',
  path: '/flights/offers/{id}',
  tag: T,
  summary: 'One flight (and the return flight on a round trip) with fare options',
  description: 'Errors: 404 `offer_not_found`, 410 `offer_expired` (departed or no longer sold), 409 `sold_out`.',
  params: z.object({ id: Id }),
  query: z.object({ ret: Id.optional().meta({ description: 'Return offer id' }), ...PaxQuery }),
  response: z
    .object({
      offer: FlightOffer,
      returnOffer: FlightOffer.nullable(),
      pax: Pax,
      fares: z.array(FareOption),
      rules: z.array(z.object({ title: z.string(), summary: z.string().meta({ description: 'One-line key fact, e.g. "₹1,500 per traveller kept"' }), body: z.string() })),
    })
    .meta({ id: 'FlightOfferDetail' }),
});

/* ---------------- Booking draft ---------------- */

export const TravellerType = z.enum(['adult', 'child', 'infant']);

export const DraftTraveller = z
  .object({
    key: z.string().meta({ description: 'Slot key, e.g. adult-1' }),
    type: TravellerType,
    travellerId: Id.nullable().meta({ description: 'Saved traveller (account.travellers) or null for a one-off name' }),
    title: z.enum(['Mr', 'Ms', 'Mrs', 'Mstr', 'Miss']),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    dob: ISODate.nullable(),
  })
  .meta({ id: 'FlightDraftTraveller' });
export type DraftTraveller = z.infer<typeof DraftTraveller>;

export const DraftLineKey = z.enum(['fare', 'taxes', 'seats', 'meals', 'baggage', 'insurance', 'fee']);
export type DraftLineKey = z.infer<typeof DraftLineKey>;

export const FlightDraft = z
  .object({
    id: Id,
    status: z.enum(['open', 'paid']),
    tripRef: z.string().nullable().meta({ description: 'PNR once paid' }),
    offer: FlightOffer,
    returnOffer: FlightOffer.nullable(),
    pax: Pax,
    fare: FareOption,
    travellers: z.array(DraftTraveller),
    contact: z.object({ mobile: z.string(), email: z.string(), fromBank: z.boolean() }),
    gst: z.object({ number: z.string(), company: z.string() }).nullable(),
    seats: z.array(z.object({ leg: z.string(), travellerKey: z.string(), seat: z.string(), price: Price })),
    meals: z.array(z.object({ leg: z.string(), mealId: Id, name: z.string(), qty: z.number().int().min(1), price: Price.meta({ description: 'Each' }) })),
    baggage: z.array(z.object({ dir: z.enum(['out', 'ret']), optionId: Id, label: z.string(), price: Price })),
    insurance: z.boolean(),
    lines: z.array(z.object({ key: DraftLineKey, label: z.string(), sub: z.string().nullable(), price: Price })),
    total: Price,
    createdAt: ISODateTime,
  })
  .meta({ id: 'FlightDraft' });
export type FlightDraft = z.infer<typeof FlightDraft>;

export const createDraft = endpoint({
  id: 'flights.drafts.create',
  method: 'POST',
  path: '/flights/drafts',
  tag: T,
  summary: 'Hold a flight (and return) with a fare family — the booking draft',
  description: 'Errors: 404 `offer_not_found`, 410 `offer_expired`, 409 `fare_sold_out`.',
  body: z.object({ offerId: Id, returnOfferId: Id.optional(), fareId: FareId, pax: Pax }),
  response: FlightDraft,
});

export const getDraft = endpoint({
  id: 'flights.drafts.get',
  method: 'GET',
  path: '/flights/drafts/{id}',
  tag: T,
  summary: 'A booking draft with its live price',
  description: 'Errors: 404 `draft_not_found`.',
  params: z.object({ id: Id }),
  response: FlightDraft,
});

export const updateDraft = endpoint({
  id: 'flights.drafts.update',
  method: 'PATCH',
  path: '/flights/drafts/{id}',
  tag: T,
  summary: 'Change fare, travellers, contact, seats or add-ons on a draft',
  description: 'Only the fields sent are changed. Errors: 404 `draft_not_found`, 409 `draft_paid`, 409 `fare_sold_out`, 409 `seat_taken`, 422 `travellers_mismatch`.',
  params: z.object({ id: Id }),
  body: z.object({
    fareId: FareId.optional(),
    travellers: z.array(DraftTraveller).optional(),
    contact: z.object({ mobile: z.string().min(10), email: z.string().min(5), fromBank: z.boolean().meta({ description: 'Use the mobile and email on the bank profile' }) }).optional(),
    gst: z.object({ number: z.string().regex(/^[0-9A-Z]{15}$/), company: z.string().min(2) }).nullable().optional(),
    seats: z.array(z.object({ leg: z.string(), travellerKey: z.string(), seat: z.string() })).optional(),
    meals: z.array(z.object({ leg: z.string(), mealId: Id, qty: z.number().int().min(0).max(9) })).optional(),
    baggage: z.array(z.object({ dir: z.enum(['out', 'ret']), optionId: Id })).optional(),
    insurance: z.boolean().optional(),
  }),
  response: FlightDraft,
});

export const Seat = z.object({
  id: z.string().meta({ example: '14A' }),
  status: z.enum(['free', 'paid', 'taken']),
  price: Price.nullable().meta({ description: 'For paid seats, after any fare benefit' }),
  kind: z.enum(['window', 'middle', 'aisle']),
  xl: z.boolean().meta({ description: 'Extra legroom' }),
});
export type Seat = z.infer<typeof Seat>;

export const SeatMap = z
  .object({
    legs: z.array(
      z.object({
        key: z.string().meta({ description: 'Leg key used in draft seats/meals, e.g. out-0' }),
        dir: z.enum(['out', 'ret']),
        flightNo: z.string(),
        airline: Airline,
        from: Iata,
        to: Iata,
        aircraft: z.string(),
        columns: z.array(z.string()).meta({ description: 'Seat letters left to right; "" is an aisle' }),
        rows: z.array(z.object({ number: z.number().int(), exit: z.boolean(), seats: z.array(Seat.nullable()).meta({ description: 'Aligned with columns; null at aisles' }) })),
        note: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: 'SeatMap' });
export type SeatMap = z.infer<typeof SeatMap>;

export const seatMap = endpoint({
  id: 'flights.drafts.seats',
  method: 'GET',
  path: '/flights/drafts/{id}/seats',
  tag: T,
  summary: 'Seat maps for every flight in the draft (prices reflect the chosen fare)',
  params: z.object({ id: Id }),
  response: SeatMap,
});

export const Meal = z.object({ id: Id, name: z.string(), desc: z.string(), veg: z.boolean(), image: z.string(), price: Price });
export type Meal = z.infer<typeof Meal>;

export const Addons = z
  .object({
    meals: z.array(z.object({ leg: z.string(), flightNo: z.string(), from: Iata, to: Iata, included: z.boolean().meta({ description: 'A meal is included in the fare on this flight' }), options: z.array(Meal) })),
    baggage: z.array(z.object({ dir: z.enum(['out', 'ret']), label: z.string(), options: z.array(z.object({ id: Id, label: z.string(), price: Price })) })),
    insurance: z.object({ title: z.string(), perTraveller: Price, total: Price, covers: z.array(z.string()) }),
  })
  .meta({ id: 'FlightAddons' });
export type Addons = z.infer<typeof Addons>;

export const addons = endpoint({
  id: 'flights.drafts.addons',
  method: 'GET',
  path: '/flights/drafts/{id}/addons',
  tag: T,
  summary: 'Meals, extra baggage and insurance for the draft',
  params: z.object({ id: Id }),
  response: Addons,
});

/* ---------------- Changes to a booked flight ---------------- */

const Dir = z.enum(['out', 'ret']);

export const changeCalendar = endpoint({
  id: 'flights.change.calendar',
  method: 'GET',
  path: '/flights/trips/{ref}/change/calendar',
  tag: T,
  summary: 'What a date change costs on each day (same airline, same route)',
  description: 'Errors: 404 `not_found`, 409 `not_changeable`.',
  params: z.object({ ref: Id }),
  query: z.object({ dir: Dir.default('out'), start: ISODate, days: n(1, 120, 60) }),
  response: z.object({
    ref: Id,
    dir: Dir,
    hasReturn: z.boolean(),
    from: Airport,
    to: Airport,
    airline: Airline,
    current: ISODate,
    travellers: z.number().int(),
    fare: z.string(),
    changeFeeInr: z.number().meta({ description: 'Per traveller' }),
    days: z.array(z.object({ date: ISODate, toPay: Price.nullable().meta({ description: 'Lowest amount to pay; null = no flights' }) })),
  }),
});

export const ChangeOption = z
  .object({ offer: FlightOffer, fareDiff: Price, fee: Price, toPay: Price })
  .meta({ id: 'FlightChangeOption' });

export const changeOptions = endpoint({
  id: 'flights.change.options',
  method: 'GET',
  path: '/flights/trips/{ref}/change/options',
  tag: T,
  summary: 'Flights you can move to on a date, with the difference to pay',
  params: z.object({ ref: Id }),
  query: z.object({ dir: Dir.default('out'), date: ISODate }),
  response: z.object({ date: ISODate, options: z.array(ChangeOption) }),
});

export const FlightChange = z
  .object({
    id: Id,
    ref: Id,
    dir: Dir,
    status: z.enum(['open', 'done']),
    offer: FlightOffer,
    fareDiff: Price,
    fee: Price,
    toPay: Price,
  })
  .meta({ id: 'FlightChange' });
export type FlightChange = z.infer<typeof FlightChange>;

export const createChange = endpoint({
  id: 'flights.change.create',
  method: 'POST',
  path: '/flights/trips/{ref}/change',
  tag: T,
  summary: 'Start a date change. If `toPay` > 0 pay it via payments (kind `flight`, refId = change id); otherwise confirm it.',
  description: 'Errors: 404 `not_found`, 409 `not_changeable`, 409 `sold_out`.',
  params: z.object({ ref: Id }),
  body: z.object({ dir: Dir, offerId: Id }),
  response: FlightChange,
});

export const confirmChange = endpoint({
  id: 'flights.change.confirm',
  method: 'POST',
  path: '/flights/changes/{id}/confirm',
  tag: T,
  summary: 'Confirm a date change that has nothing to pay',
  description: 'Errors: 404 `not_found`, 402 `payment_required` when `toPay` > 0.',
  params: z.object({ id: Id }),
  response: Trip,
});
