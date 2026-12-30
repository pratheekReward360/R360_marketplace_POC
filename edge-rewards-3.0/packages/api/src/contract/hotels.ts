import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Href, Id, Image, ISODate, ISODateTime, Price } from './common';

/**
 * Hotels — search, detail, rooms & rates, quote and booking draft.
 * Prices are all-inclusive (taxes in, zero convenience fee). 1 pt = ₹0.20.
 * Payment goes through the shared payments flow with purpose kind `hotel` and the draft id.
 */

export const Amenity = z
  .enum(['pool', 'spa', 'beach', 'wifi', 'gym', 'breakfast', 'restaurant', 'bar', 'parking', 'airport-shuttle', 'kids-club', 'pet-friendly', 'butler', 'ev-charging'])
  .meta({ id: 'HotelAmenity' });
export type Amenity = z.infer<typeof Amenity>;

export const MapPoint = z
  .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
  .meta({ id: 'MapPoint', description: 'Position on the stylised city map, in % from the top-left corner' });
export type MapPoint = z.infer<typeof MapPoint>;

export const GuestRating = z
  .object({
    score: z.number().min(0).max(5).meta({ example: 4.7 }),
    label: z.string().meta({ example: 'Excellent' }),
    count: z.number().int().nonnegative(),
  })
  .meta({ id: 'GuestRating' });
export type GuestRating = z.infer<typeof GuestRating>;

export const HotelCity = z
  .object({
    code: z.string().meta({ description: 'IATA city code', example: 'GOI' }),
    name: z.string().meta({ example: 'Goa' }),
    country: z.string(),
    image: z.string(),
    hotels: z.number().int().nonnegative().meta({ description: 'Stays we have in this city' }),
    tz: z.string().meta({ description: 'UTC offset', example: '+05:30' }),
  })
  .meta({ id: 'HotelCity' });
export type HotelCity = z.infer<typeof HotelCity>;

const CityRef = z.object({ code: z.string(), name: z.string() });

/** One stay in the results list. Prices are for the searched dates, rooms and guests. */
export const HotelCard = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Cliffside Resort' }),
    area: z.string().meta({ example: 'Vagator' }),
    city: CityRef,
    stars: z.number().int().min(1).max(5),
    rating: GuestRating,
    images: z.array(Image).min(1).meta({ description: 'First image is the lead photo' }),
    highlights: z.array(z.string()).max(3).meta({ description: 'Short selling points shown on the card' }),
    amenities: z.array(Amenity),
    distance: z.string().meta({ example: '4 min walk to Ozran Beach' }),
    map: MapPoint,
    freeCancellation: z.boolean().meta({ description: 'The cheapest available rate can be cancelled for free' }),
    breakfastIncluded: z.boolean().meta({ description: 'The cheapest available rate includes breakfast' }),
    nightly: Price.meta({ description: 'Lowest available price per night (for all rooms)' }),
    total: Price.meta({ description: 'Lowest available price for the whole stay' }),
    nights: z.number().int().min(1),
    badge: Badge.nullable(),
    roomsLeft: z.number().int().nullable().meta({ description: 'Set when 3 or fewer rooms are left at this price' }),
    soldOut: z.boolean(),
    saved: z.boolean(),
    href: Href,
  })
  .meta({ id: 'HotelCard' });
export type HotelCard = z.infer<typeof HotelCard>;

export const Board = z.enum(['room_only', 'breakfast', 'half_board', 'full_board']).meta({ id: 'HotelBoard' });

export const Rate = z
  .object({
    id: Id,
    board: Board,
    boardLabel: z.string().meta({ example: 'Breakfast included' }),
    cancellation: z.object({
      free: z.boolean(),
      until: ISODate.nullable().meta({ description: 'Last day to cancel for free' }),
      label: z.string().meta({ example: 'Free cancellation until 21 Oct' }),
    }),
    perks: z.array(z.string()),
    nightly: Price.meta({ description: 'Per night for all rooms' }),
    total: Price.meta({ description: 'Whole stay for all rooms' }),
    left: z.number().int().nullable().meta({ description: 'Rooms left at this rate when low' }),
    soldOut: z.boolean(),
  })
  .meta({ id: 'HotelRate' });
export type Rate = z.infer<typeof Rate>;

export const Room = z
  .object({
    id: Id,
    name: z.string().meta({ example: 'Deluxe Sea View Room' }),
    image: Image,
    sizeSqm: z.number().int(),
    beds: z.string().meta({ example: '1 king bed' }),
    view: z.string().nullable(),
    sleeps: z.number().int().min(1).meta({ description: 'Max guests per room' }),
    features: z.array(z.string()),
    badge: Badge.nullable(),
    fits: z.boolean().meta({ description: 'False when the searched guests do not fit in the searched rooms' }),
    rates: z.array(Rate).min(1),
  })
  .meta({ id: 'HotelRoom' });
export type Room = z.infer<typeof Room>;

export const Review = z
  .object({
    id: Id,
    name: z.string(),
    from: z.string().meta({ example: 'Pune' }),
    date: ISODate,
    score: z.number().min(1).max(5),
    trip: z.enum(['Couple', 'Family', 'Friends', 'Solo', 'Business']),
    title: z.string(),
    body: z.string(),
  })
  .meta({ id: 'HotelReview' });
export type Review = z.infer<typeof Review>;

export const Stay = z
  .object({ checkIn: ISODate, checkOut: ISODate, nights: z.number().int().min(1), rooms: z.number().int().min(1), guests: z.number().int().min(1) })
  .meta({ id: 'HotelStay' });
export type Stay = z.infer<typeof Stay>;

export const Hotel = HotelCard.extend({
  description: z.string(),
  address: z.string(),
  phone: z.string(),
  gallery: z.array(Image).min(1).meta({ description: 'All photos, lead first' }),
  features: z.array(z.object({ icon: z.string(), title: z.string(), body: z.string() })).meta({ description: 'Why guests pick this stay' }),
  facilities: z.array(z.object({ id: z.string(), label: z.string() })),
  location: z.object({
    summary: z.string(),
    landmarks: z.array(z.object({ name: z.string(), distance: z.string(), kind: z.enum(['beach', 'airport', 'sight', 'food', 'transit', 'shopping']), map: MapPoint })),
  }),
  reviews: z.object({
    rating: GuestRating,
    breakdown: z.array(z.object({ label: z.string(), score: z.number().min(0).max(5) })),
    items: z.array(Review),
  }),
  policies: z.object({
    checkIn: z.string().meta({ example: '14:00' }),
    checkOut: z.string().meta({ example: '11:00' }),
    items: z.array(
      z.object({
        id: z.enum(['times', 'id', 'children', 'pets', 'payment']),
        title: z.string(),
        /** The one-line answer ("Not allowed", "Under 6 stay free"). */
        summary: z.string(),
        /** The full rule, when it says more than the summary. */
        body: z.string().nullable(),
      }),
    ),
  }),
  stay: Stay,
  rooms: z.array(Room),
  bestRateId: Id.nullable().meta({ description: 'Cheapest rate that is available and fits the guests' }),
}).meta({ id: 'Hotel' });
export type Hotel = z.infer<typeof Hotel>;

export const Sort = z.enum(['recommended', 'price_asc', 'price_desc', 'rating', 'stars']);
export type Sort = z.infer<typeof Sort>;

const StayQuery = z.object({
  in: ISODate.meta({ description: 'Check-in date' }),
  out: ISODate.meta({ description: 'Check-out date' }),
  rooms: z.coerce.number().int().min(1).max(5).default(1),
  guests: z.coerce.number().int().min(1).max(12).default(2),
});

export const SearchTip = z
  .object({
    text: z.string(),
    action: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('dates'), label: z.string(), in: ISODate, out: ISODate }),
        z.object({ kind: z.literal('filter'), label: z.string(), filter: z.enum(['freeCancellation', 'breakfast']) }),
      ])
      .nullable(),
  })
  .meta({ id: 'HotelSearchTip' });

const T = 'Hotels';

export const cities = endpoint({
  id: 'hotels.cities',
  method: 'GET',
  path: '/hotels/cities',
  tag: T,
  summary: 'Cities you can search for stays',
  response: z.array(HotelCity),
});

export const search = endpoint({
  id: 'hotels.search',
  method: 'GET',
  path: '/hotels',
  tag: T,
  summary: 'Search stays in a city for dates, rooms and guests',
  description: 'Filters narrow `items`; `facets` always describe the whole city so counts stay stable. Errors: 404 `unknown_city`, 422 `invalid_dates`.',
  query: StayQuery.extend({
    city: z.string().min(3).max(3).meta({ example: 'GOI' }),
    sort: Sort.default('recommended'),
    maxPoints: z.coerce.number().int().positive().optional().meta({ description: 'Max price per night in points' }),
    stars: z.array(z.coerce.number().int().min(1).max(5)).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    amenities: z.array(Amenity).optional().meta({ description: 'Stay must have all of these' }),
    freeCancellation: z.stringbool().optional(),
    breakfast: z.stringbool().optional(),
  }),
  response: z.object({
    city: HotelCity,
    stay: Stay,
    items: z.array(HotelCard),
    total: z.number().int(),
    facets: z.object({
      price: z.object({ min: z.number().int(), max: z.number().int() }).meta({ description: 'Nightly points across the city' }),
      stars: z.array(z.object({ value: z.number().int(), count: z.number().int() })),
      ratings: z.array(z.object({ value: z.number(), label: z.string(), count: z.number().int() })),
      amenities: z.array(z.object({ value: Amenity, label: z.string(), count: z.number().int() })),
      freeCancellation: z.number().int(),
      breakfast: z.number().int(),
    }),
    tip: SearchTip.nullable(),
  }),
});

export const getHotel = endpoint({
  id: 'hotels.get',
  method: 'GET',
  path: '/hotels/{id}',
  tag: T,
  summary: 'One stay with rooms and rates for the dates',
  description: 'Errors: 404 `not_found`, 422 `invalid_dates`.',
  params: z.object({ id: Id }),
  query: StayQuery,
  response: Hotel,
});

export const StayQuote = z
  .object({
    hotel: z.object({
      id: Id,
      name: z.string(),
      area: z.string(),
      city: CityRef,
      image: Image,
      stars: z.number().int(),
      rating: GuestRating,
      address: z.string(),
      checkInTime: z.string(),
      checkOutTime: z.string(),
    }),
    room: z.object({ id: Id, name: z.string(), image: Image, beds: z.string(), sleeps: z.number().int() }),
    rate: Rate,
    stay: Stay,
    lines: z.array(z.object({ label: z.string(), value: z.string(), points: z.number().int().nullable() })),
    total: Price,
    cancellation: z.object({ free: z.boolean(), until: ISODate.nullable(), label: z.string(), body: z.string() }),
  })
  .meta({ id: 'HotelStayQuote' });
export type StayQuote = z.infer<typeof StayQuote>;

export const quote = endpoint({
  id: 'hotels.quote',
  method: 'GET',
  path: '/hotels/{id}/quote',
  tag: T,
  summary: 'Price and policy for one room rate, ready to book',
  description: 'Errors: 404 `not_found`, 409 `sold_out` (rate no longer available), 422 `too_many_guests`, 422 `invalid_dates`.',
  params: z.object({ id: Id }),
  query: StayQuery.extend({ roomId: Id, rateId: Id }),
  response: StayQuote,
});

export const LeadGuest = z
  .object({
    travellerId: Id.optional().meta({ description: 'Saved traveller, if picked' }),
    title: z.enum(['Mr', 'Ms', 'Mrs', 'Dr']),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
  })
  .meta({ id: 'LeadGuest' });
export type LeadGuest = z.infer<typeof LeadGuest>;

export const createBooking = endpoint({
  id: 'hotels.bookings.create',
  method: 'POST',
  path: '/hotels/bookings',
  tag: T,
  summary: 'Hold a room and create a booking draft to pay for',
  description: 'Returns a draft id for `payments.create` (purpose kind `hotel`). The hold lasts 15 minutes. Errors: 409 `sold_out`, 422 `too_many_guests`, 422 `invalid_dates`.',
  body: z.object({
    hotelId: Id,
    roomId: Id,
    rateId: Id,
    checkIn: ISODate,
    checkOut: ISODate,
    rooms: z.number().int().min(1).max(5),
    guests: z.number().int().min(1).max(12),
    leadGuest: LeadGuest,
    requests: z.array(z.string()).max(8).default([]),
    note: z.string().max(300).optional(),
  }),
  response: z.object({ id: Id, title: z.string(), total: Price, expiresAt: ISODateTime }),
});

export const save = endpoint({
  id: 'hotels.save',
  method: 'PUT',
  path: '/hotels/{id}/saved',
  tag: T,
  summary: 'Save or unsave a stay',
  params: z.object({ id: Id }),
  body: z.object({ saved: z.boolean() }),
  response: z.object({ id: Id, saved: z.boolean() }),
});
