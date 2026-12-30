import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Id, ISODate, ISODateTime, Price, Status } from './common';

/** Trips are shared by flights, hotels and experiences. Domains create them; /trips shows them. */

const Place = z.object({ code: z.string(), city: z.string(), airport: z.string(), terminal: z.string().optional() });

export const FlightTripDetails = z.object({
  type: z.literal('flight'),
  pnr: z.string(),
  airline: z.object({ code: z.string(), name: z.string(), logo: z.string() }),
  legs: z.array(
    z.object({
      flightNo: z.string(),
      from: Place,
      to: Place,
      departAt: ISODateTime,
      arriveAt: ISODateTime,
      durationMin: z.number().int(),
      aircraft: z.string(),
    }),
  ),
  travellers: z.array(z.object({ id: Id, name: z.string(), type: z.enum(['adult', 'child', 'infant']), seat: z.string().nullable() })),
  fare: z.string().meta({ example: 'Flexi' }),
  baggage: z.object({ cabin: z.string(), checkin: z.string() }),
  checkInOpensAt: ISODateTime,
});

export const HotelTripDetails = z.object({
  type: z.literal('hotel'),
  hotelId: Id,
  name: z.string(),
  address: z.string(),
  phone: z.string(),
  checkIn: ISODate,
  checkOut: ISODate,
  nights: z.number().int(),
  rooms: z.array(z.object({ id: Id, name: z.string(), board: z.string(), guests: z.string() })),
  leadGuest: z.string(),
  confirmation: z.string(),
  checkInTime: z.string(),
  checkOutTime: z.string(),
});

export const ExperienceTripDetails = z.object({
  type: z.literal('experience'),
  experienceId: Id,
  name: z.string(),
  date: ISODate,
  slot: z.string(),
  tickets: z.array(z.object({ id: Id, label: z.string(), qty: z.number().int() })),
  meetingPoint: z.string(),
  voucherCode: z.string(),
});

export const Trip = z
  .object({
    ref: Id,
    type: z.enum(['flight', 'hotel', 'experience']),
    status: Status,
    title: z.string().meta({ example: 'Mumbai → Goa' }),
    subtitle: z.string(),
    city: z.string(),
    image: z.string(),
    startAt: ISODateTime,
    endAt: ISODateTime,
    paid: z.object({ points: z.number().int(), inr: z.number() }),
    createdAt: ISODateTime,
    canCancel: z.boolean(),
    canChange: z.boolean(),
    alerts: z.array(z.object({ at: ISODateTime, text: z.string() })).meta({ description: 'AHA! updates on this trip' }),
    details: z.discriminatedUnion('type', [FlightTripDetails, HotelTripDetails, ExperienceTripDetails]),
  })
  .meta({ id: 'Trip' });
export type Trip = z.infer<typeof Trip>;

const T = 'Trips';

export const listTrips = endpoint({
  id: 'trips.list',
  method: 'GET',
  path: '/trips',
  tag: T,
  summary: 'My trips',
  query: z.object({ status: z.enum(['upcoming', 'past', 'cancelled']).optional() }),
  response: z.array(Trip),
});

export const getTrip = endpoint({ id: 'trips.get', method: 'GET', path: '/trips/{ref}', tag: T, summary: 'One trip', params: z.object({ ref: Id }), response: Trip });

const Selection = z.object({ selection: z.array(Id).meta({ description: 'Traveller, room or ticket ids to cancel; empty = whole trip' }) });

export const cancelQuote = endpoint({
  id: 'trips.cancelQuote',
  method: 'POST',
  path: '/trips/{ref}/cancel/quote',
  tag: T,
  summary: 'What a cancellation would refund',
  params: z.object({ ref: Id }),
  body: Selection,
  response: z.object({ refund: Price, fee: Price, refundCardInr: z.number(), timeline: z.string() }),
});

export const cancelTrip = endpoint({
  id: 'trips.cancel',
  method: 'POST',
  path: '/trips/{ref}/cancel',
  tag: T,
  summary: 'Cancel a trip (or part of it)',
  params: z.object({ ref: Id }),
  body: Selection.extend({ reason: z.string().optional() }),
  response: Trip,
});
