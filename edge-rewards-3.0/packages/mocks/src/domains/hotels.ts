// hotels mock back end — owned by the hotels journey.
import { hotels, type EndpointOutput, type SearchHit, type Trip } from '@edge/api';
import { fmtDay, fmtDayMonth, fmtNum, isoDay } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { unsplash } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { addTrip } from '../shared/trips';
import { notify } from '../shared/notifications';
import { CITIES, HOTELS, REVIEW_POOL, type HotelDef, type RoomDef } from './hotels.data';

type Stay = hotels.Stay;
type Rate = hotels.Rate;
type Room = hotels.Room;
type HotelCard = hotels.HotelCard;
type Hotel = hotels.Hotel;
type Board = Rate['board'];

/* ---------------- helpers ---------------- */

/** Deterministic 0..1 from a string, so the demo is stable across reloads. */
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

const price = (inr: number) => {
  const r = Math.round(inr);
  return { points: r * 5, inr: r };
};
const round50 = (n: number) => Math.round(n / 50) * 50;

export const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (iso: string, n: number) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const nightsBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5);
const today = () => isoDay(new Date());
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function checkStay(q: { in: string; out: string; rooms: number; guests: number }): Stay {
  if (!DATE.test(q.in) || !DATE.test(q.out)) fail(422, 'invalid_dates', 'Pick your check-in and check-out dates');
  const nights = nightsBetween(q.in, q.out);
  if (q.in < today()) fail(422, 'invalid_dates', 'Check-in can’t be in the past');
  if (nights < 1) fail(422, 'invalid_dates', 'Check-out must be after check-in');
  if (nights > 30) fail(422, 'invalid_dates', 'Stays can be up to 30 nights');
  return { checkIn: q.in, checkOut: q.out, nights, rooms: q.rooms, guests: Math.max(q.guests, q.rooms) };
}

const weekendNights = (stay: Stay) => {
  let n = 0;
  for (let i = 0; i < stay.nights; i++) {
    const d = parseDay(addDays(stay.checkIn, i)).getDay();
    if (d === 5 || d === 6) n++;
  }
  return n;
};

const CITY = Object.fromEntries(CITIES.map((c) => [c.code, c]));
const BY_ID = Object.fromEntries(HOTELS.map((h) => [h.id, h]));

const ratingLabel = (s: number) => (s >= 4.7 ? 'Exceptional' : s >= 4.5 ? 'Excellent' : s >= 4.2 ? 'Very good' : s >= 4 ? 'Good' : 'Pleasant');
const rating = (score: number, count: number) => ({ score, label: ratingLabel(score), count });

const BOARD_LABEL: Record<Board, string> = {
  room_only: 'Room only',
  breakfast: 'Breakfast included',
  half_board: 'Breakfast + dinner',
  full_board: 'All meals',
};

export const AMENITY_LABEL: Record<hotels.Amenity, string> = {
  pool: 'Swimming pool',
  spa: 'Spa',
  beach: 'Beach access',
  wifi: 'Free Wi-Fi',
  gym: 'Gym',
  breakfast: 'Breakfast available',
  restaurant: 'Restaurant',
  bar: 'Bar',
  parking: 'Free parking',
  'airport-shuttle': 'Airport shuttle',
  'kids-club': 'Kids club',
  'pet-friendly': 'Pet friendly',
  butler: 'Butler service',
  'ev-charging': 'EV charging',
};

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const hr = ((h! + 11) % 12) + 1;
  return `${hr}:${String(m ?? 0).padStart(2, '0')} ${h! >= 12 ? 'PM' : 'AM'}`;
};

export const photosOf = (def: HotelDef) => def.photos;

const photo = (def: HotelDef, i: number, w = 1600) => {
  const ids = photosOf(def);
  const id = ids[i] ?? ids[0];
  return { src: id ? unsplash(id, w) : '', alt: `${def.name}, ${def.area}`, fit: 'cover' as const };
};

/* ---------------- pricing ---------------- */

function boardAddOn(def: HotelDef, board: Board) {
  const b = Math.max(450, round50(def.inr * 0.09));
  return board === 'room_only' ? 0 : board === 'breakfast' ? b : board === 'half_board' ? round50(b * 2.6) : round50(b * 4);
}

/** Whole-stay price in ₹ for one rate (all rooms). Fri/Sat nights cost 12% more. */
function stayInr(def: HotelDef, room: RoomDef, board: Board, refundable: boolean, stay: Stay) {
  let total = 0;
  for (let i = 0; i < stay.nights; i++) {
    const d = parseDay(addDays(stay.checkIn, i)).getDay();
    const weekend = d === 5 || d === 6 ? 1.12 : 1;
    const night = round50((def.inr * room.mult + boardAddOn(def, board)) * weekend * (refundable ? 1 : 0.92));
    total += night * stay.rooms;
  }
  return total;
}

function ratesFor(def: HotelDef, room: RoomDef, stay: Stay): Rate[] {
  const weekend = weekendNights(stay) > 0;
  const hotelSoldOut = !!def.weekendSoldOut && weekend;
  const roomSoldOut = hotelSoldOut || (!!room.weekendSoldOut && weekend);
  const until = def.freeCancelDays > 0 ? addDays(stay.checkIn, -def.freeCancelDays) : null;
  const canFree = !!until && until >= today();
  const out: Rate[] = [];
  room.boards.forEach((board, i) => {
    const variants: ('nr' | 'free')[] = !canFree ? ['nr'] : i === 0 && def.nonRefundableFirst ? ['nr', 'free'] : ['free'];
    for (const v of variants) {
      const id = `${room.id}--${board}--${v}`;
      const total = stayInr(def, room, board, v === 'free', stay);
      const h = hash(`${def.id}|${id}|${stay.checkIn}`);
      const perks = [
        ...(board === 'breakfast' ? ['Breakfast for every guest'] : board === 'half_board' ? ['Breakfast and dinner daily'] : board === 'full_board' ? ['All meals and soft drinks'] : []),
        ...(def.stars === 5 && board !== 'room_only' ? ['Welcome drink'] : []),
        ...(v === 'nr' ? ['Lowest price'] : []),
      ].slice(0, 2);
      out.push({
        id,
        board,
        boardLabel: BOARD_LABEL[board],
        cancellation:
          v === 'free'
            ? { free: true, until, label: `Free cancellation until ${fmtDayMonth(parseDay(until!))}` }
            : { free: false, until: null, label: 'Non-refundable' },
        perks,
        nightly: price(Math.round(total / stay.nights / 10) * 10),
        total: price(total),
        left: roomSoldOut ? null : h < 0.22 ? 1 + Math.floor(h * 10) : null,
        soldOut: roomSoldOut || (h > 0.93 && out.length > 0),
      });
    }
  });
  return out;
}

function roomsFor(def: HotelDef, stay: Stay): Room[] {
  return def.rooms.map((r) => ({
    id: r.id,
    name: r.name,
    image: photo(def, r.photo, 1200),
    sizeSqm: r.sizeSqm,
    beds: r.beds,
    view: r.view,
    sleeps: r.sleeps,
    features: r.features,
    badge: r.badge ? { label: r.badge, tone: 'brand' as const } : null,
    fits: r.sleeps * stay.rooms >= stay.guests,
    rates: ratesFor(def, r, stay),
  }));
}

type Want = { freeCancellation?: boolean; breakfast?: boolean };

/** Cheapest available rate that fits the guests (and matches rate filters). */
function bestRate(rooms: Room[], want: Want = {}) {
  let best: { room: Room; rate: Rate } | null = null;
  for (const room of rooms) {
    if (!room.fits) continue;
    for (const rate of room.rates) {
      if (rate.soldOut) continue;
      if (want.freeCancellation && !rate.cancellation.free) continue;
      if (want.breakfast && rate.board === 'room_only') continue;
      if (!best || rate.total.points < best.rate.total.points) best = { room, rate };
    }
  }
  return best;
}

/* ---------------- cards ---------------- */

const saved = slice<string[]>('hotels.saved', () => []);

function card(def: HotelDef, stay: Stay, want: Want = {}): HotelCard | null {
  const rooms = roomsFor(def, stay);
  if (!rooms.some((r) => r.fits)) return null;
  const best = bestRate(rooms, want);
  // For sold-out stays we still show the usual price, so people can compare.
  const fallback = rooms.flatMap((r) => r.rates).sort((a, b) => a.total.points - b.total.points)[0]!;
  const rate = best?.rate ?? fallback;
  return {
    id: def.id,
    name: def.name,
    area: def.area,
    city: { code: def.city, name: CITY[def.city]!.name },
    stars: def.stars,
    rating: rating(def.score, def.reviews),
    images: [0, 1, 2, 3].filter((i) => i < photosOf(def).length || i === 0).map((i) => photo(def, i, 1200)),
    highlights: def.highlights,
    amenities: def.amenities,
    distance: def.distance,
    map: { x: def.map[0], y: def.map[1] },
    freeCancellation: rate.cancellation.free,
    breakfastIncluded: rate.board !== 'room_only',
    nightly: rate.nightly,
    total: rate.total,
    nights: stay.nights,
    badge: def.badge ? { label: def.badge, tone: 'brand' } : null,
    roomsLeft: best ? (best.rate.left ?? def.roomsLeft ?? null) : null,
    soldOut: !best,
    saved: saved.get().includes(def.id),
    href: `/travel/hotels/${def.id}`,
  };
}

const recommendedScore = (c: HotelCard) => c.rating.score + Math.log10(c.rating.count) / 8 + (c.badge?.label === 'Most booked' ? 0.15 : 0);

function sortCards(items: HotelCard[], sort: hotels.Sort) {
  const s = [...items];
  const by: Record<hotels.Sort, (a: HotelCard, b: HotelCard) => number> = {
    recommended: (a, b) => recommendedScore(b) - recommendedScore(a),
    price_asc: (a, b) => a.nightly.points - b.nightly.points,
    price_desc: (a, b) => b.nightly.points - a.nightly.points,
    rating: (a, b) => b.rating.score - a.rating.score || b.rating.count - a.rating.count,
    stars: (a, b) => b.stars - a.stars || b.rating.score - a.rating.score,
  };
  s.sort((a, b) => Number(a.soldOut) - Number(b.soldOut) || by[sort](a, b));
  return s;
}

function cityOrFail(code: string) {
  const c = CITY[code.toUpperCase()];
  if (!c) fail(404, 'unknown_city', `We don’t have stays in ${code} yet`);
  return c;
}

function cityOut(code: string) {
  const c = cityOrFail(code);
  const list = HOTELS.filter((h) => h.city === c.code);
  const top = list[0];
  return { code: c.code, name: c.name, country: c.country, tz: c.tz, hotels: list.length, image: c.image || (top ? photo(top, 0, 900).src : '') };
}

type Tip = EndpointOutput<typeof hotels.search>['tip'];

function tipFor(stay: Stay, cards: HotelCard[], freeCount: number): Tip {
  const available = sortCards(cards, 'recommended').filter((c) => !c.soldOut);
  const top = available[0];
  if (top && weekendNights(stay) > 0) {
    // First Sunday on or after check-in, same length of stay
    let shiftIn = stay.checkIn;
    while (parseDay(shiftIn).getDay() !== 0) shiftIn = addDays(shiftIn, 1);
    const shifted: Stay = { ...stay, checkIn: shiftIn, checkOut: addDays(shiftIn, stay.nights) };
    if (weekendNights(shifted) < weekendNights(stay)) {
      const later = card(BY_ID[top.id]!, shifted);
      const save = later && !later.soldOut ? top.total.points - later.total.points : 0;
      if (save >= 1000) {
        return {
          text: `Check in ${fmtDay(parseDay(shiftIn))} instead and save ${fmtNum(save)} pts at ${top.name}.`,
          action: { kind: 'dates', label: 'Shift dates', in: shifted.checkIn, out: shifted.checkOut },
        };
      }
    }
  }
  if (freeCount >= 2) return { text: `${freeCount} stays here have free cancellation. Book now, decide later.`, action: { kind: 'filter', label: 'Show them', filter: 'freeCancellation' } };
  return null;
}

/* ---------------- handlers ---------------- */

handle(hotels.cities, () => CITIES.map((c) => cityOut(c.code)));

handle(hotels.search, ({ query }) => {
  const city = cityOut(query.city);
  const stay = checkStay(query);
  const defs = HOTELS.filter((h) => h.city === city.code);
  const all = defs.map((d) => card(d, stay)).filter((c): c is HotelCard => !!c);
  const want: Want = { freeCancellation: query.freeCancellation, breakfast: query.breakfast };
  let items = defs.map((d) => card(d, stay, want)).filter((c): c is HotelCard => !!c);
  if (want.freeCancellation || want.breakfast) items = items.filter((c) => !c.soldOut);
  if (query.maxPoints) items = items.filter((c) => c.nightly.points <= query.maxPoints!);
  if (query.stars?.length) items = items.filter((c) => query.stars!.includes(c.stars));
  if (query.minRating) items = items.filter((c) => c.rating.score >= query.minRating!);
  if (query.amenities?.length) items = items.filter((c) => query.amenities!.every((a) => c.amenities.includes(a)));
  items = sortCards(items, query.sort);

  const nightly = all.map((c) => c.nightly.points);
  const amenityCounts = (Object.keys(AMENITY_LABEL) as hotels.Amenity[])
    .map((a) => ({ value: a, label: AMENITY_LABEL[a], count: all.filter((c) => c.amenities.includes(a)).length }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count);
  const facets = {
    price: { min: nightly.length ? Math.min(...nightly) : 0, max: nightly.length ? Math.max(...nightly) : 0 },
    stars: [5, 4, 3].map((v) => ({ value: v, count: all.filter((c) => c.stars === v).length })),
    ratings: [
      { value: 4.5, label: 'Excellent 4.5+', count: all.filter((c) => c.rating.score >= 4.5).length },
      { value: 4.2, label: 'Very good 4.2+', count: all.filter((c) => c.rating.score >= 4.2).length },
      { value: 4, label: 'Good 4+', count: all.filter((c) => c.rating.score >= 4).length },
    ],
    amenities: amenityCounts,
    freeCancellation: defs.map((d) => card(d, stay, { freeCancellation: true })).filter((c) => c && !c.soldOut).length,
    breakfast: defs.map((d) => card(d, stay, { breakfast: true })).filter((c) => c && !c.soldOut).length,
  };
  // The tip talks about what is on screen: with filters on, it never names a stay the list is hiding.
  const freeHere = want.freeCancellation
    ? 0
    : items.filter((c) => {
        const f = card(BY_ID[c.id]!, stay, { freeCancellation: true });
        return f && !f.soldOut;
      }).length;
  const tip = items.length ? tipFor(stay, items, freeHere) : null;
  return { city, stay, items, total: items.length, facets, tip };
});

function hotelOrFail(id: string) {
  const def = BY_ID[id];
  if (!def) fail(404, 'not_found', 'We couldn’t find that hotel');
  return def;
}

function reviewsFor(def: HotelDef) {
  const pool = REVIEW_POOL[def.vibe];
  const order = pool.map((r, i) => ({ r, k: hash(`${def.id}|rv|${i}`) })).sort((a, b) => a.k - b.k);
  const items = order.slice(0, 3).map(({ r }, i) => {
    const score = Math.max(3.6, Math.min(5, Math.round((r.score + (def.score - 4.5) * 0.6) * 10) / 10));
    return { id: `${def.id}-rv-${i}`, name: r.name, from: r.from, trip: r.trip, title: r.title, body: r.body, score, date: addDays(today(), -(6 + i * 13 + Math.floor(hash(def.id + i) * 9))) };
  });
  const adj = (k: string, base: number) => Math.max(3.5, Math.min(5, Math.round((base + (hash(def.id + k) - 0.5) * 0.4) * 10) / 10));
  return {
    rating: rating(def.score, def.reviews),
    breakdown: [
      { label: 'Cleanliness', score: adj('c', def.score) },
      { label: 'Location', score: adj('l', def.score + 0.1) },
      { label: 'Service', score: adj('s', def.score) },
      { label: 'Value for money', score: adj('v', def.score - 0.15) },
    ],
    items,
  };
}

function hotelOut(def: HotelDef, stay: Stay): Hotel {
  const c = card(def, stay) ?? { ...card(def, { ...stay, guests: stay.rooms })!, soldOut: true };
  const rooms = roomsFor(def, stay);
  const best = bestRate(rooms);
  const ci = def.checkIn ?? '14:00';
  const co = def.checkOut ?? '11:00';
  return {
    ...c,
    description: def.description,
    address: def.address,
    phone: def.phone,
    gallery: photosOf(def).map((_, i) => photo(def, i)),
    features: def.features.map(([icon, title, body]) => ({ icon, title, body })),
    facilities: def.amenities.map((a) => ({ id: a, label: AMENITY_LABEL[a] })),
    location: {
      summary: `${def.area}, ${CITY[def.city]!.name}. ${def.distance}.`,
      landmarks: def.landmarks.map(([name, distance, kind, x, y]) => ({ name, distance, kind, map: { x, y } })),
    },
    reviews: reviewsFor(def),
    policies: {
      checkIn: ci,
      checkOut: co,
      items: [
        { id: 'times', title: 'Check-in and check-out', summary: `${time12(ci)} in · ${time12(co)} out`, body: 'Early check-in and late check-out on request, when rooms allow.' },
        { id: 'id', title: 'ID at check-in', summary: 'Photo ID for every adult', body: 'Government photo ID for every adult. Guests from outside India need a passport and visa.' },
        { id: 'children', title: 'Children and extra beds', summary: 'Under 6 stay free', body: 'Children under 6 stay free using existing beds. Extra beds on request, paid at the hotel.' },
        def.amenities.includes('pet-friendly')
          ? { id: 'pets', title: 'Pets', summary: 'Welcome in selected rooms', body: 'Tell us in your special requests so we can give you a pet-friendly room.' }
          : { id: 'pets', title: 'Pets', summary: 'Not allowed', body: null },
        { id: 'payment', title: 'Payment', summary: 'Paid in full now', body: 'Paid in full now with points, card, or both. Nothing to pay at the hotel except extras.' },
      ],
    },
    stay,
    rooms,
    bestRateId: best?.rate.id ?? null,
  };
}

handle(hotels.getHotel, ({ params, query }) => {
  const def = hotelOrFail(params.id);
  return hotelOut(def, checkStay(query));
});

function pick(def: HotelDef, stay: Stay, roomId: string, rateId: string) {
  const rooms = roomsFor(def, stay);
  const room = rooms.find((r) => r.id === roomId);
  const rate = room?.rates.find((r) => r.id === rateId);
  if (!room || !rate) fail(404, 'not_found', 'That room is no longer offered for your dates');
  if (rate.soldOut) fail(409, 'sold_out', 'This room just sold out for your dates. Pick another room.');
  if (!room.fits) fail(422, 'too_many_guests', `${room.name} sleeps ${room.sleeps} per room. Add a room or pick a bigger one.`);
  return { room, rate };
}

handle(hotels.quote, ({ params, query }) => {
  const def = hotelOrFail(params.id);
  const stay = checkStay(query);
  const { room, rate } = pick(def, stay, query.roomId, query.rateId);
  const wk = weekendNights(stay);
  return {
    hotel: {
      id: def.id,
      name: def.name,
      area: def.area,
      city: { code: def.city, name: CITY[def.city]!.name },
      image: photo(def, 0, 1200),
      stars: def.stars,
      rating: rating(def.score, def.reviews),
      address: def.address,
      checkInTime: time12(def.checkIn ?? '14:00'),
      checkOutTime: time12(def.checkOut ?? '11:00'),
    },
    room: { id: room.id, name: room.name, image: room.image, beds: room.beds, sleeps: room.sleeps },
    rate,
    stay,
    lines: [
      { label: `${stay.rooms > 1 ? `${stay.rooms} rooms × ` : ''}${stay.nights} ${stay.nights === 1 ? 'night' : 'nights'}`, value: `${fmtNum(rate.total.points)} pts`, points: rate.total.points },
      ...(wk ? [{ label: `Includes ${wk} weekend ${wk === 1 ? 'night' : 'nights'}`, value: 'Fri, Sat +12%', points: null }] : []),
      { label: 'Taxes and fees', value: 'Included', points: null },
      { label: 'Convenience fee', value: '₹0', points: null },
    ],
    total: rate.total,
    cancellation: rate.cancellation.free
      ? { ...rate.cancellation, body: `Cancel for free until 11:59 PM on ${fmtDay(parseDay(rate.cancellation.until!))}. After that, the first night is charged.` }
      : { ...rate.cancellation, body: 'This rate can’t be changed or refunded. That is why it costs less.' },
  };
});

handle(hotels.save, ({ params, body }) => {
  hotelOrFail(params.id);
  saved.update((s) => {
    const i = s.indexOf(params.id);
    if (body.saved && i < 0) s.push(params.id);
    if (!body.saved && i >= 0) s.splice(i, 1);
  });
  return { id: params.id, saved: body.saved };
});

/* ---------------- booking ---------------- */

interface Draft {
  id: string;
  hotelId: string;
  roomId: string;
  rateId: string;
  stay: Stay;
  leadGuest: hotels.LeadGuest;
  requests: string[];
  note?: string;
  total: { points: number; inr: number };
  title: string;
}
const drafts = slice<Record<string, Draft>>('hotels.drafts', () => ({}));

handle(hotels.createBooking, ({ body }) => {
  const def = hotelOrFail(body.hotelId);
  const stay = checkStay({ in: body.checkIn, out: body.checkOut, rooms: body.rooms, guests: body.guests });
  const { rate } = pick(def, stay, body.roomId, body.rateId);
  const id = newId('hbk');
  const title = `${def.name}, ${def.area} · ${stay.nights} ${stay.nights === 1 ? 'night' : 'nights'}`;
  drafts.update((m) => {
    m[id] = { id, hotelId: def.id, roomId: body.roomId, rateId: body.rateId, stay, leadGuest: body.leadGuest, requests: body.requests, note: body.note, total: rate.total, title };
  });
  return { id, title, total: rate.total, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
});

function split(guests: number, rooms: number) {
  return Array.from({ length: rooms }, (_, i) => Math.floor(guests / rooms) + (i < guests % rooms ? 1 : 0));
}

onPaid('hotel', (refId, intent) => {
  const d = drafts.get()[refId];
  if (!d) fail(409, 'draft_expired', 'Your room hold expired. Please pick the room again.');
  const def = hotelOrFail(d.hotelId);
  const { room, rate } = pick(def, d.stay, d.roomId, d.rateId);
  const city = CITY[def.city]!;
  const ref = newRef(6);
  const confirmation = `${def.name.replace(/^The /, '').slice(0, 3).toUpperCase()}-${String(Math.floor(100000 + Math.random() * 899999))}`;
  const ci = def.checkIn ?? '14:00';
  const co = def.checkOut ?? '11:00';
  const image = photo(def, 0, 1200).src;
  const guestsLabel = `${d.stay.guests} ${d.stay.guests === 1 ? 'guest' : 'guests'}`;
  const title = `${def.name}, ${def.area}`;
  const paid = { points: intent.split.points, inr: intent.split.inr };
  const lead = `${d.leadGuest.title} ${d.leadGuest.firstName} ${d.leadGuest.lastName}`;
  const trip: Trip = {
    ref,
    type: 'hotel',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    title,
    subtitle: `${room.name} · ${d.stay.nights} ${d.stay.nights === 1 ? 'night' : 'nights'} · ${guestsLabel}`,
    city: city.name,
    image,
    startAt: `${d.stay.checkIn}T${ci}:00${city.tz}`,
    endAt: `${d.stay.checkOut}T${co}:00${city.tz}`,
    paid,
    createdAt: nowIso(),
    canCancel: rate.cancellation.free,
    canChange: false,
    alerts: d.requests.length ? [{ at: nowIso(), text: `AHA! sent your requests to ${def.name}: ${d.requests.join(', ').toLowerCase()}. They’ll confirm before you arrive.` }] : [],
    details: {
      type: 'hotel',
      hotelId: def.id,
      name: title,
      address: def.address,
      phone: def.phone,
      checkIn: d.stay.checkIn,
      checkOut: d.stay.checkOut,
      nights: d.stay.nights,
      rooms: split(d.stay.guests, d.stay.rooms).map((g, i) => ({ id: `room-${i + 1}`, name: room.name, board: rate.boardLabel, guests: `${g} ${g === 1 ? 'adult' : 'adults'}` })),
      leadGuest: lead,
      confirmation,
      checkInTime: time12(ci),
      checkOutTime: time12(co),
    },
  };
  addTrip(trip);
  recordOrder({
    id: ref,
    kind: 'hotel',
    title,
    subtitle: `${fmtDayMonth(parseDay(d.stay.checkIn))} – ${fmtDayMonth(parseDay(d.stay.checkOut))} · ${d.stay.nights}N · ${room.name}`,
    image,
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    paid,
    createdAt: nowIso(),
    href: `/trips/${ref}`,
  });
  notify({
    kind: 'travel',
    title: `Stay confirmed at ${def.name}`,
    body: `${fmtDay(parseDay(d.stay.checkIn))} – ${fmtDay(parseDay(d.stay.checkOut))} · ${d.stay.nights} ${d.stay.nights === 1 ? 'night' : 'nights'} · Confirmation ${confirmation}`,
    href: `/trips/${ref}`,
    image,
  });
  drafts.update((m) => {
    delete m[refId];
  });
  return { orderId: ref, href: `/trips/${ref}?new=1`, title };
});

/* ---------------- search ---------------- */

provide('search.hotels', (q: string): SearchHit[] => {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const hits: SearchHit[] = [];
  for (const c of CITIES) {
    const list = HOTELS.filter((h) => h.city === c.code);
    if (!list.length) continue;
    if (c.name.toLowerCase().includes(s) || c.code.toLowerCase() === s || (s.includes('hotel') && s.includes(c.name.toLowerCase()))) {
      const from = Math.min(...list.map((h) => h.inr));
      hits.push({ id: `stays-${c.code}`, type: 'hotel', title: `Stays in ${c.name}`, subtitle: `${list.length} hotels · zero convenience fee`, image: c.image || null, href: `/travel/hotels?city=${c.code}`, price: price(from) });
    }
  }
  for (const h of HOTELS) {
    const hay = `${h.name} ${h.area} ${CITY[h.city]!.name} ${h.highlights.join(' ')}`.toLowerCase();
    if (hay.includes(s) || s.split(/\s+/).every((w) => w.length > 2 && hay.includes(w))) {
      hits.push({ id: h.id, type: 'hotel', title: `${h.name}, ${h.area}`, subtitle: `${CITY[h.city]!.name} · ${h.stars}-star · ${h.score.toFixed(1)}★`, image: photo(h, 0, 400).src || null, href: `/travel/hotels/${h.id}`, price: price(h.inr) });
    }
  }
  return hits.slice(0, 8);
});
