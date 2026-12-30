import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Href, Id, Image, ISODate, ISODateTime, Price } from './common';
import { GuestRating, LeadGuest, MapPoint, Review } from './hotels';

/**
 * Experiences — tours, food trails, adventures, wellness and shows, bookable by date + time slot + tickets.
 * Payment goes through the shared payments flow with purpose kind `experience` and the draft id.
 */

export const Category = z.enum(['tours', 'food', 'adventure', 'wellness', 'shows']).meta({ id: 'ExperienceCategory' });
export type Category = z.infer<typeof Category>;

export const ExperienceCard = z
  .object({
    id: Id,
    title: z.string().meta({ example: 'Spice plantation tour with Goan lunch' }),
    shortTitle: z.string().meta({ description: 'Fits a phone app bar', example: 'Spice plantation tour' }),
    headline: z.object({ lead: z.string(), accent: z.string() }).meta({ description: 'Title split for the Axis light + black-italic style' }),
    city: z.object({ code: z.string(), name: z.string() }),
    area: z.string(),
    category: Category,
    categoryLabel: z.string(),
    image: Image,
    duration: z.string().meta({ example: '4 hours' }),
    rating: GuestRating,
    from: Price.meta({ description: 'Lowest adult ticket price' }),
    badge: Badge.nullable(),
    freeCancellation: z.boolean(),
    instant: z.boolean().meta({ description: 'Instant confirmation' }),
    href: Href,
  })
  .meta({ id: 'ExperienceCard' });
export type ExperienceCard = z.infer<typeof ExperienceCard>;

export const TicketType = z
  .object({
    id: Id,
    label: z.string().meta({ example: 'Adult' }),
    sub: z.string().meta({ example: '13 years and up' }),
    price: Price,
    min: z.number().int().nonnegative(),
    max: z.number().int().positive(),
  })
  .meta({ id: 'ExperienceTicketType' });
export type TicketType = z.infer<typeof TicketType>;

export const Slot = z
  .object({
    id: Id,
    time: z.string().meta({ example: '09:00' }),
    label: z.string().meta({ example: '9:00 AM' }),
    left: z.number().int().nullable().meta({ description: 'Set when 6 or fewer places are left' }),
    soldOut: z.boolean(),
  })
  .meta({ id: 'ExperienceSlot' });
export type Slot = z.infer<typeof Slot>;

export const Experience = ExperienceCard.extend({
  gallery: z.array(Image).min(1),
  summary: z.string(),
  about: z.string(),
  included: z.array(z.string()),
  excluded: z.array(z.string()),
  facts: z.object({ durationMin: z.number().int(), groupSize: z.string(), languages: z.array(z.string()), age: z.string() }),
  meetingPoint: z.object({ name: z.string(), address: z.string(), note: z.string(), map: MapPoint }),
  important: z.array(z.string()),
  cancellation: z.string(),
  provider: z.string(),
  ticketTypes: z.array(TicketType).min(1),
  availability: z.array(z.object({ date: ISODate, closed: z.boolean(), slots: z.array(Slot) })).meta({ description: 'Next 21 days' }),
  reviews: z.object({ rating: GuestRating, items: z.array(Review) }),
}).meta({ id: 'Experience' });
export type Experience = z.infer<typeof Experience>;

const T = 'Experiences';

export const list = endpoint({
  id: 'experiences.list',
  method: 'GET',
  path: '/experiences',
  tag: T,
  summary: 'Experiences, filtered by city and category',
  description: '`cities` and `categories` carry counts for the current other filter, so chips can show them.',
  query: z.object({
    city: z.string().optional().meta({ description: 'IATA city code', example: 'GOI' }),
    category: Category.optional(),
    q: z.string().optional(),
    maxPoints: z.coerce.number().int().positive().optional().meta({ description: 'Lowest ticket price at most this many points' }),
  }),
  response: z.object({
    items: z.array(ExperienceCard),
    total: z.number().int(),
    cities: z.array(z.object({ code: z.string(), name: z.string(), count: z.number().int() })),
    categories: z.array(z.object({ value: Category, label: z.string(), count: z.number().int() })),
    tip: z.object({ text: z.string(), href: Href.nullable(), label: z.string().nullable() }).nullable(),
  }),
});

export const getExperience = endpoint({
  id: 'experiences.get',
  method: 'GET',
  path: '/experiences/{id}',
  tag: T,
  summary: 'One experience with tickets and availability',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Experience,
});

export const createBooking = endpoint({
  id: 'experiences.bookings.create',
  method: 'POST',
  path: '/experiences/bookings',
  tag: T,
  summary: 'Hold places for a date and time slot and create a draft to pay for',
  description: 'Returns a draft id for `payments.create` (purpose kind `experience`). Errors: 404 `not_found`, 409 `slot_sold_out`, 422 `no_tickets`, 422 `too_many_tickets`.',
  body: z.object({
    experienceId: Id,
    date: ISODate,
    slotId: Id,
    tickets: z.array(z.object({ typeId: Id, qty: z.number().int().min(0).max(20) })).min(1),
    leadGuest: LeadGuest,
  }),
  response: z.object({ id: Id, title: z.string(), total: Price, expiresAt: ISODateTime }),
});
