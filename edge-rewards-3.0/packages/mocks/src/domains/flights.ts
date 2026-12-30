// Flights mock back end — owned by the flights journey (Travel hub, flight search, booking, My trips changes).
import { flights, type PaymentIntent, type SearchHit, type Trip } from '@edge/api';
import { fmtNum, inrToPoints, isoDay } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { unsplash } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder, updateOrder } from '../shared/orders';
import { addTrip, addTripAlert, getTripOrFail, tripsSlice } from '../shared/trips';
import { notify } from '../shared/notifications';
import { customer, travellersSlice } from '../shared/account';
import { AIRLINES, AIRPORTS, BAGS, INSURANCE, MEALS, POPULAR, TRENDING, airportByCode } from './flights/data';
import {
  addDays,
  airportOrFail,
  changeFeeInr,
  clock,
  dayLabel,
  daysBetween,
  fareExtra,
  fareIdFromName,
  fareOptions,
  fareRules,
  findOffer,
  isoAt,
  isDomestic,
  lowestOn,
  price,
  round10,
  schedule,
  seatMapFor,
  toAirport,
  today,
  type Built,
  type LegRef,
} from './flights/engine';

type Pax = flights.Pax;
type Cabin = flights.Cabin;
type FareId = flights.FareId;
type DraftTraveller = flights.DraftTraveller;

/* ---------------- state ---------------- */

interface DraftState {
  id: string;
  status: 'open' | 'paid';
  tripRef: string | null;
  offerId: string;
  returnOfferId: string | null;
  fareId: FareId;
  pax: Pax;
  travellers: DraftTraveller[];
  contact: { mobile: string; email: string; fromBank: boolean };
  gst: { number: string; company: string } | null;
  seats: { leg: string; travellerKey: string; seat: string }[];
  meals: { leg: string; mealId: string; qty: number }[];
  baggage: { dir: 'out' | 'ret'; optionId: string }[];
  insurance: boolean;
  createdAt: string;
}

interface RecentState {
  from: string;
  to: string;
  date: string;
  ret: string | null;
  pax: Pax;
  cabin: Cabin;
  at: string;
}

/** What we need to know about a booked flight to change it later. */
interface TripMeta {
  outLegs: number;
  fareId: FareId;
  cabin: Cabin;
  /** Base adult fare paid per direction (points), without fare-family extras */
  base: { out: number; ret: number | null };
}

interface ChangeState {
  id: string;
  ref: string;
  dir: 'out' | 'ret';
  offerId: string;
  fareDiff: number;
  fee: number;
  toPay: number;
  status: 'open' | 'done';
}

const drafts = slice<Record<string, DraftState>>('flights.drafts', () => ({}));
const recent = slice<RecentState[]>('flights.recent', () => []);
const tripMeta = slice<Record<string, TripMeta>>('flights.trips', () => ({}));
const changes = slice<Record<string, ChangeState>>('flights.changes', () => ({}));

const ONE: Pax = { adults: 1, children: 0, infants: 0 };
const HOME = 'BOM';
const paying = (p: Pax) => p.adults + p.children;
const paxLabel = (p: Pax) =>
  [`${p.adults} ${p.adults === 1 ? 'adult' : 'adults'}`, p.children ? `${p.children} ${p.children === 1 ? 'child' : 'children'}` : '', p.infants ? `${p.infants} ${p.infants === 1 ? 'infant' : 'infants'}` : ''].filter(Boolean).join(' · ');
const localDay = (iso: string) => (/[+-]\d\d:\d\d$/.test(iso) ? iso.slice(0, 10) : isoDay(new Date(iso)));
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/* ---------------- discovery ---------------- */

handle(flights.hub, () => {
  const origin = airportByCode(HOME)!;
  const t0 = today();
  const trending = TRENDING.map((t) => {
    const a = airportByCode(t.code)!;
    let low = Infinity;
    for (let i = 10; i <= 60; i += 2) {
      const v = lowestOn(HOME, t.code, addDays(t0, i), 'economy');
      if (v !== null && v < low) low = v;
    }
    return { id: t.code.toLowerCase(), code: t.code, city: a.city, sub: t.sub, tag: t.tag, image: a.image, from: price(Number.isFinite(low) ? low : 0), href: `/travel/flights?from=${HOME}&to=${t.code}&pax=2` };
  });
  return {
    origin: toAirport(origin),
    trending,
    promos: [
      { id: 'te-flexi', eyebrow: 'Travel EDGE', title: 'Travel your way with Flexi fares', body: 'Change your travel date for free. Pay only the fare difference.', image: unsplash('1687992176093-6417a93fa3d0'), href: '/travel/flights?from=BOM&to=GOI&pax=2', cta: 'Book a Flexi fare', terms: true },
      { id: 'te-intl', eyebrow: 'Travel EDGE · International', title: 'International travel just got more rewarding', body: 'Up to 30%* instant discount with Axis Bank Credit Cards on international flights.', image: unsplash('1603792835233-f4f7c2497d4f'), href: '/travel/flights?from=BOM&to=DXB&pax=2', cta: 'Explore now', terms: true },
    ],
  };
});

handle(flights.airports, () => {
  const codes: string[] = [];
  for (const r of recent.get()) for (const c of [r.to, r.from]) if (!codes.includes(c)) codes.push(c);
  return { airports: AIRPORTS.map(toAirport), popular: POPULAR, recent: codes.slice(0, 4) };
});

handle(flights.recentSearches, () =>
  recent
    .get()
    .filter((r) => r.date >= today())
    .map((r) => ({ from: toAirport(airportByCode(r.from)!), to: toAirport(airportByCode(r.to)!), date: r.date, ret: r.ret, pax: r.pax, cabin: r.cabin, at: r.at })),
);

function checkRoute(from: string, to: string) {
  airportOrFail(from);
  airportOrFail(to);
  if (from === to) fail(422, 'same_airport', 'Pick different airports for From and To');
}

handle(flights.calendar, ({ query }) => {
  checkRoute(query.from, query.to);
  const days = Array.from({ length: query.days }, (_, i) => {
    const date = addDays(query.start, i);
    const low = lowestOn(query.from, query.to, date, query.cabin);
    return { date, lowest: low === null ? null : price(low) };
  });
  return { from: query.from, to: query.to, days };
});

function ahaFor(from: string, to: string, date: string, cabin: Cabin, notBefore?: string, notAfter?: string) {
  const city = airportByCode(to)!.city;
  const here = lowestOn(from, to, date, cabin);
  if (here === null) return null;
  let best: { date: string; v: number } | null = null;
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const d = addDays(date, i);
    if (d < addDays(today(), 1)) continue;
    if ((notBefore && d < notBefore) || (notAfter && d > notAfter)) continue;
    const v = lowestOn(from, to, d, cabin);
    if (v !== null && (!best || v < best.v)) best = { date: d, v };
  }
  if (best && here - best.v >= Math.max(500, here * 0.05)) return { text: `Fly on ${dayLabel(best.date)} and save ${fmtNum(here - best.v)} pts per adult.`, date: best.date };
  if (best && best.v < here) return { text: `Days around ${dayLabel(date)} cost about the same to ${city}. Fares usually rise closer to the date.`, date: null };
  return { text: `${dayLabel(date)} is the cheapest day around your dates to fly to ${city}. Fares usually rise closer to the date.`, date: null };
}

handle(flights.search, ({ query }) => {
  checkRoute(query.from, query.to);
  if (query.date < today()) fail(422, 'date_in_past', 'That date has passed. Pick a date from today onwards.');
  if (daysBetween(today(), query.date) > 330) fail(422, 'date_too_far', 'Airlines open bookings about 330 days ahead. Pick an earlier date.');
  const pax: Pax = { adults: query.adults, children: query.children, infants: query.infants };
  if (pax.infants > pax.adults) fail(422, 'too_many_infants', 'Each infant needs an adult on the booking.');
  const list = schedule(query.from, query.to, query.date, query.cabin, pax);
  const offers = list.map((b) => b.offer);
  const airlines = new Map<string, { count: number; low: number }>();
  for (const o of offers) {
    const cur = airlines.get(o.airline.code) ?? { count: 0, low: Infinity };
    cur.count += 1;
    if (!o.soldOut) cur.low = Math.min(cur.low, o.price.points);
    airlines.set(o.airline.code, cur);
  }
  // Remember the search for "recent" lists. A return-leg search (notBefore set) belongs to its round trip,
  // so it isn't saved on its own; the onward search carries the return date (notAfter is the day before it).
  if (!query.notBefore) {
    const ret = query.ret ?? null;
    recent.update((l) => {
      const i = l.findIndex((r) => (r.from === query.from && r.to === query.to) || (r.from === query.to && r.to === query.from));
      if (i >= 0) l.splice(i, 1);
      l.unshift({ from: query.from, to: query.to, date: query.date, ret, pax, cabin: query.cabin, at: nowIso() });
      l.splice(6);
    });
  }
  return {
    from: toAirport(airportByCode(query.from)!),
    to: toAirport(airportByCode(query.to)!),
    date: query.date,
    pax,
    cabin: query.cabin,
    offers,
    airlines: [...airlines.entries()].map(([code, v]) => {
      const a = AIRLINES[code]!;
      return { code, name: a.name, logo: a.logo, count: v.count, from: price(Number.isFinite(v.low) ? v.low : 0) };
    }),
    aha: offers.length ? ahaFor(query.from, query.to, query.date, query.cabin, query.notBefore, query.notAfter ?? (query.ret ? addDays(query.ret, -1) : undefined)) : null,
  };
});

function partsFor(offerId: string, retId: string | null | undefined, pax: Pax) {
  const out = findOffer(offerId, pax);
  const ret = retId ? findOffer(retId, pax) : null;
  if (ret) {
    if (Date.parse(ret.offer.departAt) < Date.parse(out.offer.arriveAt) + 60 * 60000) fail(422, 'return_before_onward', 'The return flight leaves before you land. Pick a later return.');
    if (ret.from.code !== out.to.code || ret.to.code !== out.from.code) fail(422, 'route_mismatch', 'The return flight must fly back the same way.');
  }
  return ret ? [out, ret] : [out];
}

handle(flights.offer, ({ params, query }) => {
  const pax: Pax = { adults: query.adults, children: query.children, infants: query.infants };
  const parts = partsFor(params.id, query.ret, pax);
  if (parts.some((p) => p.offer.soldOut)) fail(409, 'sold_out', 'This flight just sold out. Pick another one.');
  return { offer: parts[0]!.offer, returnOffer: parts[1]?.offer ?? null, pax, fares: fareOptions(parts, pax), rules: fareRules(parts.every((p) => p.dom)) };
});

/* ---------------- draft ---------------- */

function legRefs(parts: Built[]): LegRef[] {
  return parts.flatMap((p, pi) => p.offer.legs.map((leg, i) => ({ key: `${pi === 0 ? 'out' : 'ret'}-${i}`, dir: pi === 0 ? ('out' as const) : ('ret' as const), leg, dom: p.dom })));
}

function addonsFor(parts: Built[], fare: FareId, pax: Pax): flights.Addons {
  const cabin = parts[0]!.offer.cabin;
  const refs = legRefs(parts);
  const people = paying(pax);
  return {
    meals: refs.map((r) => {
      const included = fare === 'flexi_plus' || cabin === 'business' || (!r.dom && r.leg.durationMin >= 180);
      return { leg: r.key, flightNo: r.leg.flightNo, from: r.leg.from.code, to: r.leg.to.code, included, options: MEALS.map((m) => ({ id: m.id, name: m.name, desc: m.desc, veg: m.veg, image: m.image, price: price(included ? 0 : inrToPoints(m.inr)) })) };
    }),
    baggage: parts.map((p, i) => ({
      dir: i === 0 ? ('out' as const) : ('ret' as const),
      label: `${p.from.city} → ${p.to.city}`,
      options: BAGS.map((b) => ({ id: b.id, label: b.label, price: price(inrToPoints(b.inr * (p.dom ? 1 : 1.6))) })),
    })),
    insurance: { title: INSURANCE.title, perTraveller: price(inrToPoints(INSURANCE.inrPerTraveller)), total: price(inrToPoints(INSURANCE.inrPerTraveller) * people), covers: INSURANCE.covers },
  };
}

function getDraftState(id: string) {
  const d = drafts.get()[id];
  if (!d) fail(404, 'draft_not_found', 'This booking has expired. Search again to pick your flight.');
  return d;
}

function view(s: DraftState): flights.FlightDraft {
  const parts = partsFor(s.offerId, s.returnOfferId, s.pax);
  const cabin = parts[0]!.offer.cabin;
  const fare = fareOptions(parts, s.pax).find((f) => f.id === s.fareId)!;
  const maps = legRefs(parts).map((r) => seatMapFor(r, s.fareId, cabin));
  const seats = s.seats.map((x) => {
    const seat = maps.find((m) => m.key === x.leg)?.rows.flatMap((r) => r.seats).find((z) => z?.id === x.seat);
    return { ...x, price: seat?.price ?? price(0) };
  });
  const ad = addonsFor(parts, s.fareId, s.pax);
  const meals = s.meals.flatMap((m) => {
    const o = ad.meals.find((l) => l.leg === m.leg)?.options.find((x) => x.id === m.mealId);
    return o ? [{ leg: m.leg, mealId: m.mealId, name: o.name, qty: m.qty, price: o.price }] : [];
  });
  const baggage = s.baggage.map((b) => {
    const o = ad.baggage.find((x) => x.dir === b.dir)!.options.find((x) => x.id === b.optionId)!;
    return { dir: b.dir, optionId: b.optionId, label: o.label, price: o.price };
  });
  const taxes = round10(fare.total.points * 0.16);
  const lines: flights.FlightDraft['lines'] = [
    { key: 'fare', label: `${fare.name} fare`, sub: paxLabel(s.pax) + (parts.length > 1 ? ' · round trip' : ''), price: price(fare.total.points - taxes) },
    { key: 'taxes', label: 'Taxes and airport fees', sub: null, price: price(taxes) },
  ];
  if (seats.length) lines.push({ key: 'seats', label: 'Seats', sub: `${seats.length} ${seats.length === 1 ? 'seat' : 'seats'}`, price: price(sum(seats.map((x) => x.price.points))) });
  if (meals.length) {
    const n = sum(meals.map((m) => m.qty));
    lines.push({ key: 'meals', label: 'Meals', sub: `${n} ${n === 1 ? 'meal' : 'meals'}`, price: price(sum(meals.map((m) => m.price.points * m.qty))) });
  }
  if (baggage.length) lines.push({ key: 'baggage', label: 'Extra baggage', sub: baggage.map((b) => b.label).join(', '), price: price(sum(baggage.map((b) => b.price.points))) });
  if (s.insurance) lines.push({ key: 'insurance', label: INSURANCE.title, sub: `${paying(s.pax)} ${paying(s.pax) === 1 ? 'traveller' : 'travellers'}`, price: ad.insurance.total });
  lines.push({ key: 'fee', label: 'Convenience fee', sub: 'Zero on Travel EDGE', price: price(0) });
  return {
    id: s.id,
    status: s.status,
    tripRef: s.tripRef,
    offer: parts[0]!.offer,
    returnOffer: parts[1]?.offer ?? null,
    pax: s.pax,
    fare,
    travellers: s.travellers,
    contact: s.contact,
    gst: s.gst,
    seats,
    meals,
    baggage,
    insurance: s.insurance,
    lines,
    total: price(sum(lines.map((l) => l.price.points))),
    createdAt: s.createdAt,
  };
}

handle(flights.createDraft, ({ body }) => {
  const parts = partsFor(body.offerId, body.returnOfferId, body.pax);
  if (parts.some((p) => p.offer.soldOut)) fail(409, 'sold_out', 'This flight just sold out. Pick another one.');
  const fare = fareOptions(parts, body.pax).find((f) => f.id === body.fareId)!;
  if (fare.soldOut) fail(409, 'fare_sold_out', `${fare.name} is sold out on this flight. Pick another fare.`);
  const s: DraftState = {
    id: newId('fd'),
    status: 'open',
    tripRef: null,
    offerId: body.offerId,
    returnOfferId: body.returnOfferId ?? null,
    fareId: body.fareId,
    pax: body.pax,
    travellers: [],
    contact: { mobile: customer.mobile, email: customer.email, fromBank: true },
    gst: null,
    seats: [],
    meals: [],
    baggage: [],
    insurance: false,
    createdAt: nowIso(),
  };
  drafts.update((m) => {
    m[s.id] = s;
  });
  return view(s);
});

handle(flights.getDraft, ({ params }) => view(getDraftState(params.id)));

handle(flights.updateDraft, ({ params, body }) => {
  const s = structuredClone(getDraftState(params.id));
  if (s.status === 'paid') fail(409, 'draft_paid', 'This booking is already paid.');
  const parts = partsFor(s.offerId, s.returnOfferId, s.pax);
  const cabin = parts[0]!.offer.cabin;

  if (body.fareId && body.fareId !== s.fareId) {
    const fare = fareOptions(parts, s.pax).find((f) => f.id === body.fareId)!;
    if (fare.soldOut) fail(409, 'fare_sold_out', `${fare.name} is sold out on this flight. Pick another fare.`);
    s.fareId = body.fareId;
  }
  if (body.travellers) {
    const counts = { adult: 0, child: 0, infant: 0 };
    const keys = new Set<string>();
    for (const t of body.travellers) {
      counts[t.type] += 1;
      if (keys.has(t.key)) fail(422, 'travellers_mismatch', 'The same traveller is listed twice.');
      keys.add(t.key);
      if (t.travellerId && !travellersSlice.get().some((x) => x.id === t.travellerId)) fail(422, 'travellers_mismatch', 'That saved traveller no longer exists.');
    }
    if (counts.adult !== s.pax.adults || counts.child !== s.pax.children || counts.infant !== s.pax.infants) fail(422, 'travellers_mismatch', `Add ${paxLabel(s.pax)} to continue.`);
    s.travellers = body.travellers;
    // Seats belong to travellers: drop seats of travellers who are no longer on the booking.
    s.seats = s.seats.filter((x) => keys.has(x.travellerKey));
  }
  if (body.contact) s.contact = body.contact;
  if (body.gst !== undefined) s.gst = body.gst;
  if (body.seats) {
    const maps = legRefs(parts).map((r) => seatMapFor(r, s.fareId, cabin));
    const used = new Set<string>();
    for (const x of body.seats) {
      const map = maps.find((m) => m.key === x.leg);
      if (!map) fail(422, 'invalid_leg', 'That flight is not on this booking.');
      const row = map.rows.find((r) => r.seats.some((z) => z?.id === x.seat));
      const seat = row?.seats.find((z) => z?.id === x.seat);
      if (!row || !seat) fail(422, 'invalid_seat', `Seat ${x.seat} does not exist on this aircraft.`);
      if (seat.status === 'taken') fail(409, 'seat_taken', `Seat ${x.seat} was just taken. Pick another one.`);
      const t = s.travellers.find((p) => p.key === x.travellerKey);
      if (!t || t.type === 'infant') fail(422, 'invalid_traveller', 'Pick a seat for a traveller on this booking.');
      if (row.exit && t.type === 'child') fail(422, 'exit_row_adults_only', 'Exit-row seats are for adults only.');
      const k = `${x.leg}:${x.seat}`;
      if (used.has(k)) fail(422, 'seat_twice', `Seat ${x.seat} is picked twice.`);
      used.add(k);
    }
    s.seats = body.seats;
  }
  if (body.meals) {
    const ad = addonsFor(parts, s.fareId, s.pax);
    const next = body.meals.filter((m) => m.qty > 0);
    for (const m of next) {
      const leg = ad.meals.find((l) => l.leg === m.leg);
      if (!leg || !leg.options.some((o) => o.id === m.mealId)) fail(422, 'invalid_meal', 'That meal is not available on this flight.');
    }
    for (const leg of ad.meals) if (sum(next.filter((m) => m.leg === leg.leg).map((m) => m.qty)) > paying(s.pax)) fail(422, 'too_many_meals', 'One meal per traveller on each flight.');
    s.meals = next;
  }
  if (body.baggage) {
    for (const b of body.baggage) {
      if (b.dir === 'ret' && parts.length < 2) fail(422, 'invalid_dir', 'This is a one-way booking.');
      if (!BAGS.some((x) => x.id === b.optionId)) fail(422, 'invalid_baggage', 'That baggage option is not available.');
    }
    s.baggage = body.baggage;
  }
  if (body.insurance !== undefined) s.insurance = body.insurance;
  drafts.update((m) => {
    m[s.id] = s;
  });
  return view(s);
});

handle(flights.seatMap, ({ params }) => {
  const s = getDraftState(params.id);
  const parts = partsFor(s.offerId, s.returnOfferId, s.pax);
  return { legs: legRefs(parts).map((r) => seatMapFor(r, s.fareId, parts[0]!.offer.cabin)) };
});

handle(flights.addons, ({ params }) => {
  const s = getDraftState(params.id);
  return addonsFor(partsFor(s.offerId, s.returnOfferId, s.pax), s.fareId, s.pax);
});

/* ---------------- paid → trip ---------------- */

const stripLeg = (l: flights.Leg) => ({ flightNo: l.flightNo, from: l.from, to: l.to, departAt: l.departAt, arriveAt: l.arriveAt, durationMin: l.durationMin, aircraft: l.aircraft });

function bookDraft(id: string, intent: PaymentIntent) {
  const s = getDraftState(id);
  if (s.status === 'paid' && s.tripRef) return { orderId: s.tripRef, href: `/trips/${s.tripRef}?new=1`, title: 'Flight booking' };
  if (s.travellers.length !== s.pax.adults + s.pax.children + s.pax.infants) fail(409, 'draft_incomplete', 'Add every traveller’s name before paying.');
  const parts = partsFor(s.offerId, s.returnOfferId, s.pax);
  const v = view(s);
  const [out, ret] = parts as [Built, Built | undefined];
  const pnr = newRef(6);
  const legs = parts.flatMap((p) => p.offer.legs);
  const keys = legRefs(parts).map((r) => r.key);
  const first = legs[0]!;
  const last = legs[legs.length - 1]!;
  const people = s.pax.adults + s.pax.children + s.pax.infants;
  const travellers = s.travellers.map((t) => {
    const per = keys.map((k) => s.seats.find((x) => x.leg === k && x.travellerKey === t.key)?.seat ?? '—');
    return { id: t.travellerId ?? `${pnr}-${t.key}`, name: `${t.firstName} ${t.lastName}`, type: t.type, seat: t.type === 'infant' || per.every((p) => p === '—') ? null : per.join(' · ') };
  });
  const title = `${out.from.city} → ${out.to.city}`;
  const flightLabel = `${out.offer.airline.name} ${first.flightNo}`;
  const stopsLabel = out.offer.stops ? `${out.offer.stops} stop` : 'Non-stop';
  const origin = airportByCode(first.from.code)!;
  const extraBag = v.baggage.find((b) => b.dir === 'out');
  const trip: Trip = {
    ref: pnr,
    type: 'flight',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    title,
    subtitle: `${flightLabel} · ${stopsLabel} · ${people} ${people === 1 ? 'traveller' : 'travellers'}${ret ? ' · Round trip' : ''}`,
    city: out.to.city,
    image: out.to.image,
    startAt: first.departAt,
    endAt: last.arriveAt,
    paid: { points: intent.split.points, inr: intent.split.inr },
    createdAt: nowIso(),
    canCancel: true,
    canChange: true,
    alerts: [{ at: nowIso(), text: `I’m watching ${first.flightNo} for you. I’ll tell you about delays, gate changes and when web check-in opens.` }],
    details: {
      type: 'flight',
      pnr,
      airline: { code: out.offer.airline.code, name: out.offer.airline.name, logo: out.offer.airline.logo },
      legs: legs.map(stripLeg),
      travellers,
      fare: v.fare.name,
      baggage: { cabin: v.fare.baggage.cabin, checkin: extraBag ? `${v.fare.baggage.checkin} ${extraBag.label}` : v.fare.baggage.checkin },
      checkInOpensAt: isoAt(Date.parse(first.departAt) - 48 * 3600_000, origin.tz),
    },
  };
  addTrip(trip);
  tripMeta.update((m) => {
    m[pnr] = { outLegs: out.offer.legs.length, fareId: s.fareId, cabin: out.offer.cabin, base: { out: out.adult, ret: ret ? ret.adult : null } };
  });
  drafts.update((m) => {
    m[s.id] = { ...m[s.id]!, status: 'paid', tripRef: pnr };
  });
  recordOrder({
    id: pnr,
    kind: 'flight',
    title,
    subtitle: `${flightLabel} · ${people} ${people === 1 ? 'traveller' : 'travellers'}${ret ? ' · round trip' : ''}`,
    image: out.offer.airline.logo,
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    paid: { points: intent.split.points, inr: intent.split.inr },
    createdAt: nowIso(),
    href: `/trips/${pnr}`,
  });
  notify({ kind: 'travel', title: `Booked: ${title}`, body: `PNR ${pnr} · ${dayLabel(first.departAt.slice(0, 10))}, ${clock(first.departAt)}. Web check-in opens 48 hours before.`, href: `/trips/${pnr}`, image: out.offer.airline.logo });
  return { orderId: pnr, href: `/trips/${pnr}?new=1`, title: `Flight · ${title}` };
}

onPaid('flight', (refId, intent) => (refId.startsWith('fc_') ? payChange(refId) : bookDraft(refId, intent)));

/* ---------------- date change ---------------- */

type FlightTrip = Trip & { details: Extract<Trip['details'], { type: 'flight' }> };

function flightTrip(ref: string): FlightTrip {
  const t = getTripOrFail(ref);
  if (t.details.type !== 'flight') fail(409, 'not_changeable', 'Only flights can change dates here.');
  if (!t.canChange || t.status.code === 'cancelled') fail(409, 'not_changeable', 'This booking can no longer be changed.');
  if (Date.parse(t.startAt) < Date.now() + 4 * 3600_000) fail(409, 'not_changeable', 'Changes close 4 hours before departure.');
  return t as FlightTrip;
}

function metaFor(t: FlightTrip): TripMeta {
  const m = tripMeta.get()[t.ref];
  if (m) return m;
  const people = Math.max(1, t.details.travellers.filter((x) => x.type !== 'infant').length);
  const pts = t.paid.points + inrToPoints(t.paid.inr);
  return { outLegs: t.details.legs.length, fareId: fareIdFromName(t.details.fare), cabin: 'economy', base: { out: round10(pts / people), ret: null } };
}

function dirInfo(t: FlightTrip, m: TripMeta, dir: 'out' | 'ret') {
  const legs = dir === 'out' ? t.details.legs.slice(0, m.outLegs) : t.details.legs.slice(m.outLegs);
  if (!legs.length) fail(422, 'no_return', 'This booking has no return flight.');
  const other = dir === 'out' ? t.details.legs.slice(m.outLegs) : t.details.legs.slice(0, m.outLegs);
  return { legs, other, from: legs[0]!.from.code, to: legs[legs.length - 1]!.to.code, airline: legs[0]!.flightNo.split(' ')[0]! };
}

function changeOptionsFor(t: FlightTrip, m: TripMeta, dir: 'out' | 'ret', date: string) {
  const info = dirInfo(t, m, dir);
  const people = Math.max(1, t.details.travellers.filter((x) => x.type !== 'infant').length);
  const currentKey = `${info.legs.map((l) => l.flightNo).join('.')}@${localDay(info.legs[0]!.departAt)}`;
  const old = m.base[dir] ?? m.base.out;
  return schedule(info.from, info.to, date, m.cabin, ONE)
    .filter((b) => !b.offer.soldOut && b.offer.airline.code === info.airline)
    .filter((b) => `${b.offer.legs.map((l) => l.flightNo).join('.')}@${date}` !== currentKey)
    .filter((b) => {
      if (!info.other.length) return true;
      if (dir === 'out') return Date.parse(b.offer.arriveAt) + 2 * 3600_000 < Date.parse(info.other[0]!.departAt);
      return Date.parse(b.offer.departAt) > Date.parse(info.other[info.other.length - 1]!.arriveAt) + 2 * 3600_000;
    })
    .map((b) => {
      const fareDiff = Math.max(0, b.adult - old) * people;
      const fee = inrToPoints(changeFeeInr(m.fareId, isDomestic(b.from, b.to))) * people;
      return { built: b, fareDiff, fee, toPay: fareDiff + fee };
    });
}

handle(flights.changeCalendar, ({ params, query }) => {
  const t = flightTrip(params.ref);
  const m = metaFor(t);
  const info = dirInfo(t, m, query.dir);
  const al = AIRLINES[info.airline] ?? AIRLINES['6E']!;
  const from = airportOrFail(info.from);
  const to = airportOrFail(info.to);
  const days = Array.from({ length: query.days }, (_, i) => {
    const date = addDays(query.start, i);
    if (date < today()) return { date, toPay: null };
    const opts = changeOptionsFor(t, m, query.dir, date);
    return { date, toPay: opts.length ? price(Math.min(...opts.map((o) => o.toPay))) : null };
  });
  return {
    ref: t.ref,
    dir: query.dir,
    hasReturn: t.details.legs.length > m.outLegs,
    from: toAirport(from),
    to: toAirport(to),
    airline: { code: al.code, name: al.name, logo: al.logo },
    current: localDay(info.legs[0]!.departAt),
    travellers: t.details.travellers.filter((x) => x.type !== 'infant').length,
    fare: t.details.fare,
    changeFeeInr: changeFeeInr(m.fareId, isDomestic(from, to)),
    days,
  };
});

handle(flights.changeOptions, ({ params, query }) => {
  const t = flightTrip(params.ref);
  const opts = changeOptionsFor(t, metaFor(t), query.dir, query.date);
  return { date: query.date, options: opts.map((o) => ({ offer: o.built.offer, fareDiff: price(o.fareDiff), fee: price(o.fee), toPay: price(o.toPay) })) };
});

function changeView(c: ChangeState): flights.FlightChange {
  return { id: c.id, ref: c.ref, dir: c.dir, status: c.status, offer: findOffer(c.offerId, ONE).offer, fareDiff: price(c.fareDiff), fee: price(c.fee), toPay: price(c.toPay) };
}

handle(flights.createChange, ({ params, body }) => {
  const t = flightTrip(params.ref);
  const date = /_(\d{4})(\d{2})(\d{2})_/.exec(body.offerId);
  if (!date) fail(404, 'offer_not_found', 'We could not find that flight');
  const opt = changeOptionsFor(t, metaFor(t), body.dir, `${date[1]}-${date[2]}-${date[3]}`).find((o) => o.built.offer.id === body.offerId);
  if (!opt) fail(409, 'sold_out', 'That flight is no longer available for a change. Pick another one.');
  const c: ChangeState = { id: newId('fc'), ref: t.ref, dir: body.dir, offerId: body.offerId, fareDiff: opt.fareDiff, fee: opt.fee, toPay: opt.toPay, status: 'open' };
  changes.update((m) => {
    m[c.id] = c;
  });
  return changeView(c);
});

function applyChange(c: ChangeState) {
  const t = flightTrip(c.ref);
  const m = metaFor(t);
  const built = findOffer(c.offerId, ONE);
  const newLegs = built.offer.legs.map(stripLeg);
  const outN = m.outLegs;
  const oldCount = c.dir === 'out' ? outN : t.details.legs.length - outN;
  const first = newLegs[0]!;
  tripsSlice.update((list) => {
    const x = list.find((y) => y.ref === c.ref);
    if (!x || x.details.type !== 'flight') return;
    const legs = x.details.legs;
    x.details.legs = c.dir === 'out' ? [...newLegs, ...legs.slice(outN)] : [...legs.slice(0, outN), ...newLegs];
    x.details.travellers = x.details.travellers.map((p) => {
      if (!p.seat) return p;
      const seats = p.seat.split(' · ');
      while (seats.length < legs.length) seats.push('—');
      const blank = newLegs.map(() => '—');
      const next = c.dir === 'out' ? [...blank, ...seats.slice(oldCount)] : [...seats.slice(0, outN), ...blank];
      return { ...p, seat: next.every((s) => s === '—') ? null : next.join(' · ') };
    });
    x.startAt = x.details.legs[0]!.departAt;
    x.endAt = x.details.legs[x.details.legs.length - 1]!.arriveAt;
    if (c.dir === 'out') {
      const origin = airportByCode(first.from.code)!;
      x.details.checkInOpensAt = isoAt(Date.parse(first.departAt) - 48 * 3600_000, origin.tz);
      x.subtitle = x.subtitle.replace(/^(.*?) [A-Z0-9]{2} \d+/, `$1 ${first.flightNo}`);
    }
    x.alerts.unshift({ at: nowIso(), text: `Moved to ${first.flightNo} on ${dayLabel(first.departAt.slice(0, 10))}, ${clock(first.departAt)}. Seats on the new flight are given at check-in.` });
  });
  tripMeta.update((all) => {
    all[c.ref] = { ...m, outLegs: c.dir === 'out' ? newLegs.length : outN, base: { ...m.base, [c.dir]: built.adult } };
  });
  changes.update((all) => {
    all[c.id] = { ...c, status: 'done' };
  });
  const after = getTripOrFail(c.ref);
  updateOrder(c.ref, { subtitle: after.subtitle });
  notify({ kind: 'travel', title: `Date changed: ${after.title}`, body: `Now ${first.flightNo} on ${dayLabel(first.departAt.slice(0, 10))} at ${clock(first.departAt)}.`, href: `/trips/${c.ref}`, image: built.offer.airline.logo });
  return after;
}

function payChange(id: string) {
  const c = changes.get()[id];
  if (!c) fail(404, 'not_found', 'Change not found');
  const t = c.status === 'done' ? getTripOrFail(c.ref) : applyChange(c);
  return { orderId: c.ref, href: `/trips/${c.ref}?changed=1`, title: `Date change · ${t.title}` };
}

handle(flights.confirmChange, ({ params }) => {
  const c = changes.get()[params.id];
  if (!c) fail(404, 'not_found', 'Change not found');
  if (c.status === 'done') return getTripOrFail(c.ref);
  if (c.toPay > 0) fail(402, 'payment_required', 'Pay the difference to confirm this change.');
  return applyChange(c);
});

/* ---------------- search + AHA! ---------------- */

const findAirports = (s: string) => {
  const q = s.trim().toLowerCase();
  if (!q) return [];
  const exact = AIRPORTS.filter((a) => a.code.toLowerCase() === q);
  if (exact.length) return exact;
  return AIRPORTS.filter((a) => a.city.toLowerCase().startsWith(q) || (q.length > 3 && (a.city.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))));
};

provide('search.flights', (q: string): SearchHit[] => {
  const text = q.trim().toLowerCase().replace(/\bflights?\b/g, ' ').replace(/\s+/g, ' ').trim();
  const hits: SearchHit[] = [];
  // Trips by PNR, route or city
  if (q.trim().length >= 3) {
    for (const t of tripsSlice.get()) {
      if (t.type !== 'flight') continue;
      const hay = `${t.ref} ${t.title} ${t.city}`.toLowerCase();
      if (hay.includes(q.trim().toLowerCase())) hits.push({ id: `trip-${t.ref}`, type: 'trip', title: t.title, subtitle: `${t.status.label} · PNR ${t.ref} · ${t.subtitle.split(' · ')[0]}`, image: t.image, href: `/trips/${t.ref}`, price: null });
    }
  }
  // Routes: "mumbai to goa", "bom-goi", "bom goi", "goa"
  const m = /^(.+?)\s*(?:\bto\b|-|→|>)\s*(.+)$/.exec(text) ?? /^([a-z]{3})\s+([a-z]{3})$/.exec(text);
  const pairs: [string, string][] = [];
  if (m) {
    for (const a of findAirports(m[1]!).slice(0, 2)) for (const b of findAirports(m[2]!).slice(0, 2)) if (a.code !== b.code) pairs.push([a.code, b.code]);
  } else if (text.length >= 3) {
    for (const b of findAirports(text).slice(0, 3)) if (b.code !== HOME) pairs.push([HOME, b.code]);
  }
  for (const [f, tcode] of pairs.slice(0, 4)) {
    const a = airportByCode(f)!;
    const b = airportByCode(tcode)!;
    let low = Infinity;
    for (let i = 7; i <= 35; i += 4) {
      const v = lowestOn(f, tcode, addDays(today(), i), 'economy');
      if (v !== null) low = Math.min(low, v);
    }
    if (!Number.isFinite(low)) continue;
    hits.push({ id: `route-${f}-${tcode}`, type: 'flight', title: `${a.city} → ${b.city}`, subtitle: `Flights · ${f} → ${tcode}`, image: b.image, href: `/travel/flights?from=${f}&to=${tcode}&pax=1`, price: price(low) });
  }
  return hits;
});

// "While you slept": an AHA! update on the seeded upcoming trip (once per device).
if (typeof window !== 'undefined') {
  try {
    const t = tripsSlice.get().find((x) => x.ref === 'K4T7QM');
    if (t && !t.alerts.length && t.status.code !== 'cancelled') addTripAlert('K4T7QM', 'While you slept: IndiGo confirmed Terminal 1 at Delhi for 6E 2131. Nothing else changed — I’ll keep watching.');
  } catch {
    // ignore — demo data only
  }
}
