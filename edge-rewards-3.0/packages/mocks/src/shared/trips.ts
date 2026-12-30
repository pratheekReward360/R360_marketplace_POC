import { trips, type Trip } from '@edge/api';
import { inrToPoints, pointsToInr } from '@edge/core';
import { fail, handle } from '../runtime';
import { slice } from '../slice';
import { dayIn, isoIn, unsplash } from '../util';
import { refundPoints } from './wallet';
import { updateOrder } from './orders';

/** Trips shared by flights, hotels and experiences. Domains call addTrip() from their onPaid(). */

const seed = (): Trip[] => [
  {
    ref: 'K4T7QM',
    type: 'flight',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    title: 'Mumbai → Delhi',
    subtitle: 'IndiGo 6E 2131 · Non-stop · 1 traveller',
    city: 'Delhi',
    image: unsplash('1587474260584-136574528ed5'),
    startAt: isoIn(38, 6, 10),
    endAt: isoIn(38, 8, 25),
    paid: { points: 0, inr: 6200 },
    createdAt: isoIn(-2, 19, 12),
    canCancel: true,
    canChange: true,
    alerts: [],
    details: {
      type: 'flight',
      pnr: 'K4T7QM',
      airline: { code: '6E', name: 'IndiGo', logo: '/EdgeRewards3.0/assets/logos/indigo.svg' },
      legs: [
        {
          flightNo: '6E 2131',
          from: { code: 'BOM', city: 'Mumbai', airport: 'Chhatrapati Shivaji Maharaj Intl', terminal: 'T2' },
          to: { code: 'DEL', city: 'New Delhi', airport: 'Indira Gandhi Intl', terminal: 'T1' },
          departAt: isoIn(38, 6, 10),
          arriveAt: isoIn(38, 8, 25),
          durationMin: 135,
          aircraft: 'Airbus A321neo',
        },
      ],
      travellers: [{ id: 'tr_self', name: 'Aarav Kapoor', type: 'adult', seat: '7C' }],
      fare: 'Saver',
      baggage: { cabin: '7 kg', checkin: '15 kg' },
      checkInOpensAt: isoIn(36, 6, 10),
    },
  },
  {
    ref: 'HTL4QZ',
    type: 'hotel',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    title: 'Lutyens Lodge, Chanakyapuri',
    subtitle: '2 nights · Deluxe Room · Breakfast included',
    city: 'New Delhi',
    image: unsplash('1505843513577-22bb7d21e455'),
    startAt: isoIn(38, 14, 0),
    endAt: isoIn(40, 12, 0),
    paid: { points: 63200, inr: 0 },
    createdAt: isoIn(-2, 19, 40),
    canCancel: true,
    canChange: false,
    alerts: [],
    details: {
      type: 'hotel',
      hotelId: 'lutyens-lodge-chanakyapuri',
      name: 'Lutyens Lodge',
      address: 'Sardar Patel Marg, Chanakyapuri, New Delhi 110021',
      phone: '+91 11 2611 0202',
      checkIn: dayIn(38),
      checkOut: dayIn(40),
      nights: 2,
      rooms: [{ id: 'rm_1', name: 'Deluxe Room', board: 'Breakfast included', guests: '1 adult' }],
      leadGuest: 'Aarav Kapoor',
      confirmation: 'LL-58213',
      checkInTime: '2:00 pm',
      checkOutTime: '12:00 pm',
    },
  },
  {
    ref: 'EXP7DW',
    type: 'experience',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'brand' },
    title: 'Old Delhi food walk',
    subtitle: '17:00 · 1 adult · Delhi Food Walks',
    city: 'New Delhi',
    image: unsplash('1610192244261-3f33de3f55e4'),
    startAt: isoIn(39, 17, 0),
    endAt: isoIn(39, 20, 0),
    paid: { points: 7500, inr: 0 },
    createdAt: isoIn(-2, 19, 52),
    canCancel: true,
    canChange: false,
    alerts: [],
    details: {
      type: 'experience',
      experienceId: 'old-delhi-food-walk',
      name: 'Old Delhi food walk',
      date: dayIn(39),
      slot: '17:00',
      tickets: [{ id: 'adult', label: 'Adult', qty: 1 }],
      meetingPoint: 'Chawri Bazar metro, gate 2 · Chawri Bazar, Old Delhi 110006',
      voucherCode: 'DFW-K39C',
    },
  },
  {
    ref: 'R9PL2A',
    type: 'flight',
    status: { code: 'completed', label: 'Completed', tone: 'neutral' },
    title: 'Mumbai → Bengaluru',
    subtitle: 'Air India AI 639 · Non-stop · 1 traveller',
    city: 'Bengaluru',
    image: unsplash('1596176530529-78163a4f7af2'),
    startAt: isoIn(-30, 9, 0),
    endAt: isoIn(-30, 10, 45),
    paid: { points: 0, inr: 7450 },
    createdAt: isoIn(-38, 16, 45),
    canCancel: false,
    canChange: false,
    alerts: [],
    details: {
      type: 'flight',
      pnr: 'R9PL2A',
      airline: { code: 'AI', name: 'Air India', logo: '/EdgeRewards3.0/assets/logos/air-india.svg' },
      legs: [
        {
          flightNo: 'AI 639',
          from: { code: 'BOM', city: 'Mumbai', airport: 'Chhatrapati Shivaji Maharaj Intl', terminal: 'T2' },
          to: { code: 'BLR', city: 'Bengaluru', airport: 'Kempegowda Intl', terminal: 'T2' },
          departAt: isoIn(-30, 9, 0),
          arriveAt: isoIn(-30, 10, 45),
          durationMin: 105,
          aircraft: 'Airbus A320',
        },
      ],
      travellers: [{ id: 'tr_self', name: 'Aarav Kapoor', type: 'adult', seat: '12A' }],
      fare: 'Flexi',
      baggage: { cabin: '7 kg', checkin: '20 kg' },
      checkInOpensAt: isoIn(-32, 9, 0),
    },
  },
];

export const tripsSlice = slice<Trip[]>('trips', seed);

/** Status colours mean one thing everywhere: green = done, brand = booked and upcoming. */
export function normaliseTripStatus<T extends { code: string; tone: Trip['status']['tone'] }>(s: T): T {
  const tone = s.code === 'completed' ? 'neutral' : s.code === 'cancelled' ? 'danger' : s.code === 'partly_cancelled' ? 'warning' : 'brand';
  return { ...s, tone };
}

export function addTrip(t: Trip) {
  const trip = { ...t, status: normaliseTripStatus(t.status) };
  tripsSlice.update((list) => {
    list.unshift(trip);
  });
  return trip;
}

export function getTripOrFail(ref: string) {
  const t = tripsSlice.get().find((x) => x.ref === ref);
  if (!t) fail(404, 'not_found', 'Trip not found');
  return t;
}

/** Add an AHA! alert line to a trip (e.g. "Your flight is 40 min late…"). */
export function addTripAlert(ref: string, text: string) {
  tripsSlice.update((list) => {
    const t = list.find((x) => x.ref === ref);
    if (t) t.alerts.unshift({ at: new Date().toISOString(), text });
  });
}

const isPast = (t: Trip) => new Date(t.endAt).getTime() < Date.now();

handle(trips.listTrips, ({ query }) => {
  const list = tripsSlice.get();
  const pick = (t: Trip) =>
    query.status === 'cancelled' ? t.status.code === 'cancelled' : query.status === 'past' ? t.status.code !== 'cancelled' && isPast(t) : query.status === 'upcoming' ? t.status.code !== 'cancelled' && !isPast(t) : true;
  return list.filter(pick).sort((a, b) => a.startAt.localeCompare(b.startAt));
});

handle(trips.getTrip, ({ params }) => getTripOrFail(params.ref));

function quote(t: Trip, selection: string[]) {
  const total = t.details.type === 'flight' ? t.details.travellers.length : t.details.type === 'hotel' ? t.details.rooms.length : t.details.tickets.length;
  const share = selection.length === 0 ? 1 : Math.min(1, selection.length / Math.max(1, total));
  const feeInr = t.type === 'flight' ? 1500 * Math.max(1, Math.round(share * total)) : 0;
  const paidInr = pointsToInr(t.paid.points) + t.paid.inr;
  const refundableInr = Math.max(0, paidInr * share - feeInr);
  // Refund goes back the way it came: points first, then card.
  const pointsShare = paidInr ? pointsToInr(t.paid.points) / paidInr : 0;
  const refundPts = Math.round((refundableInr * pointsShare) / 0.2 / 10) * 10;
  const refundCardInr = Math.round(refundableInr * (1 - pointsShare));
  return { refund: { points: refundPts, inr: pointsToInr(refundPts) }, fee: { points: inrToPoints(feeInr), inr: feeInr }, refundCardInr, timeline: 'Points return instantly. Card refunds take 5–7 working days.' };
}

handle(trips.cancelQuote, ({ params, body }) => {
  const t = getTripOrFail(params.ref);
  if (!t.canCancel) fail(409, 'not_cancellable', 'This trip can no longer be cancelled');
  return quote(t, body.selection);
});

handle(trips.cancelTrip, ({ params, body }) => {
  const t = getTripOrFail(params.ref);
  if (!t.canCancel) fail(409, 'not_cancellable', 'This trip can no longer be cancelled');
  const q = quote(t, body.selection);
  if (q.refund.points > 0) refundPoints(q.refund.points, { category: 'travel', title: `Refund · ${t.title}`, subtitle: 'Trip cancelled', ref: { kind: 'trip', id: t.ref, href: `/trips/${t.ref}` } });
  const whole = body.selection.length === 0;
  const status = whole ? ({ code: 'cancelled', label: 'Cancelled', tone: 'danger' } as const) : ({ code: 'partly_cancelled', label: 'Partly cancelled', tone: 'warning' } as const);
  tripsSlice.update((list) => {
    const x = list.find((y) => y.ref === t.ref)!;
    x.status = status;
    if (whole) {
      x.canCancel = false;
      x.canChange = false;
    }
    if (x.details.type === 'flight' && !whole) x.details.travellers = x.details.travellers.filter((p: { id: string }) => !body.selection.includes(p.id));
  });
  updateOrder(t.ref, { status });
  return getTripOrFail(t.ref);
});
