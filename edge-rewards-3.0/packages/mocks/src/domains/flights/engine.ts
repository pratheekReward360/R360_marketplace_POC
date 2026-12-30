import type { flights } from '@edge/api';
import { isoDay } from '@edge/core';
import { fail } from '../../runtime';
import { AIRLINES, AIRPORTS, GATEWAYS, INTL, METROS, TEMPLATES, airportByCode, type AirlineRow, type AirportRow } from './data';

/**
 * Deterministic flight engine: the same route + date always gives the same flights, times, seats and
 * prices (seeded by route/date), so offer ids in URLs survive refreshes and the demo reads consistently.
 */

type Cabin = flights.Cabin;
type FlightOffer = flights.FlightOffer;
type Pax = flights.Pax;
type FareId = flights.FareId;
type FareOption = flights.FareOption;

/* ---------------- time ---------------- */

const pad = (n: number) => String(n).padStart(2, '0');
export const tzMin = (tz: string) => (tz[0] === '-' ? -1 : 1) * (Number(tz.slice(1, 3)) * 60 + Number(tz.slice(4, 6)));
export function instantOf(date: string, mins: number, tz: string) {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!) + (mins - tzMin(tz)) * 60000;
}
export function isoAt(ms: number, tz: string) {
  const t = new Date(ms + tzMin(tz) * 60000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:00${tz}`;
}
export const today = () => isoDay(new Date());
const dayMs = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
};
export const daysBetween = (a: string, b: string) => Math.round((dayMs(b) - dayMs(a)) / 86400000);
export function addDays(date: string, n: number) {
  const t = new Date(dayMs(date) + n * 86400000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
const weekday = (date: string) => new Date(dayMs(date)).getUTCDay();
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Sat, 24 Oct" without locale surprises */
export const dayLabel = (date: string) => `${WD[weekday(date)]}, ${Number(date.slice(8, 10))} ${MO[Number(date.slice(5, 7)) - 1]}`;
export const clock = (iso: string) => iso.slice(11, 16);

/* ---------------- randomness ---------------- */

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const round10 = (n: number) => Math.round(n / 10) * 10;
export const price = (points: number) => ({ points: Math.max(0, Math.round(points)), inr: Math.round(Math.max(0, points) * 0.2) });

/* ---------------- geography ---------------- */

export function distanceKm(a: AirportRow, b: AirportRow) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const isDomestic = (a: AirportRow, b: AirportRow) => a.countryCode === 'IN' && b.countryCode === 'IN';
const flyMinutes = (a: AirportRow, b: AirportRow) => Math.round((40 + distanceKm(a, b) / 12) / 5) * 5;

export function airportOrFail(code: string) {
  const a = airportByCode(code);
  if (!a) fail(404, 'airport_not_found', `We don’t fly to ${code} yet`);
  return a;
}
export const toAirport = (a: AirportRow): flights.Airport => ({ code: a.code, city: a.city, name: a.name, country: a.country, countryCode: a.countryCode });
const terminal = (a: AirportRow, airline: string) => a.terminals?.[airline] ?? a.terminals?.['*'];
const place = (a: AirportRow, airline: string) => {
  const t = terminal(a, airline);
  return { code: a.code, city: a.city, airport: a.name, ...(t ? { terminal: t } : {}) };
};
export const airlineOut = (a: AirlineRow): flights.Airline => ({ code: a.code, name: a.name, logo: a.logo });

/* ---------------- schedules ---------------- */

interface LegPlan {
  flightNo: string;
  airline: string;
  from: string;
  to: string;
  dur: number;
  aircraft: string;
  layoverBefore: number;
}
interface RoutePlan {
  dep: number;
  legs: LegPlan[];
  soldOut?: boolean;
  seatsLeft?: number;
  templated?: boolean;
}

const flightNum = (code: string, r: () => number) => `${code} ${code === '6E' ? 1000 + Math.floor(r() * 6900) : code === 'AI' || code === 'IX' ? 100 + Math.floor(r() * 2800) : 100 + Math.floor(r() * 1800)}`;
const depTime = (r: () => number) => 330 + Math.round((r() * 1010) / 5) * 5;

function direct(code: string, a: AirportRow, b: AirportRow, r: () => number): RoutePlan {
  const al = AIRLINES[code]!;
  const dur = flyMinutes(a, b);
  const kinds = dur > 240 ? al.long : al.short;
  return { dep: depTime(r), legs: [{ flightNo: flightNum(code, r), airline: code, from: a.code, to: b.code, dur, aircraft: kinds[Math.floor(r() * kinds.length)]!, layoverBefore: 0 }] };
}

function viaHub(code: string, a: AirportRow, hub: AirportRow, b: AirportRow, r: () => number, code2 = code): RoutePlan {
  const p1 = direct(code, a, hub, r);
  const p2 = direct(code2, hub, b, r);
  return { dep: p1.dep, legs: [p1.legs[0]!, { ...p2.legs[0]!, layoverBefore: 70 + Math.round((r() * 150) / 5) * 5 }] };
}

const plansCache = new Map<string, RoutePlan[]>();

/** Flights that run on a route every day (date-independent plan). */
export function routePlans(a: AirportRow, b: AirportRow): RoutePlan[] {
  const key = `${a.code}-${b.code}`;
  const hit = plansCache.get(key);
  if (hit) return hit;
  const r = rng(`route:${key}`);
  const out: RoutePlan[] = [];
  const tpl = TEMPLATES[key];
  if (tpl) {
    for (const t of tpl) {
      const code = t.flightNo.split(' ')[0]!;
      out.push({ dep: t.dep, templated: true, soldOut: t.soldOut, seatsLeft: t.seatsLeft, legs: [{ flightNo: t.flightNo, airline: code, from: a.code, to: b.code, dur: t.dur, aircraft: t.aircraft, layoverBefore: 0 }] });
    }
    const hub = airportByCode('BLR')!;
    out.push(viaHub('AI', a, hub, b, r));
  } else if (isDomestic(a, b)) {
    const big = (METROS.includes(a.code) ? 1 : 0) + (METROS.includes(b.code) ? 1 : 0);
    const d = distanceKm(a, b);
    if (!(d > 1700 && big === 0)) {
      const counts: [string, number][] = [
        ['6E', big === 2 ? 4 : big === 1 ? 3 : 2],
        ['AI', big === 2 ? 2 : 1],
        ['QP', r() < 0.6 ? (big === 2 ? 2 : 1) : 0],
        ['IX', r() < 0.5 ? 1 : 0],
      ];
      for (const [code, n] of counts) for (let i = 0; i < n; i++) out.push(direct(code, a, b, r));
    }
    if (d > 900 || out.length < 3) {
      const hubs = ['BOM', 'DEL', 'BLR', 'HYD']
        .filter((h) => h !== a.code && h !== b.code)
        .map((h) => airportByCode(h)!)
        .sort((x, y) => distanceKm(a, x) + distanceKm(x, b) - (distanceKm(a, y) + distanceKm(y, b)))
        .slice(0, 2);
      hubs.forEach((h, i) => out.push(viaHub(i === 0 ? '6E' : 'AI', a, h, b, r)));
    }
  } else if (a.countryCode !== 'IN' && b.countryCode !== 'IN') {
    // International ↔ international: not sold on Travel EDGE.
  } else {
    const home = a.countryCode === 'IN' ? a : b;
    const away = home === a ? b : a;
    const conf = INTL[away.code];
    if (conf) {
      if (GATEWAYS.includes(home.code)) {
        for (const code of conf.direct) {
          const n = METROS.includes(home.code) && (code === '6E' || code === 'AI') ? 2 : 1;
          for (let i = 0; i < n; i++) out.push(direct(code, a, b, r));
        }
        for (const [code, hubCode] of conf.via) {
          const hub = airportByCode(hubCode)!;
          out.push(viaHub(code, a, hub, b, r));
        }
      } else {
        for (const [code, hubCode] of [['6E', 'BOM'], ['AI', 'DEL']] as const) {
          if (!conf.direct.includes(code)) continue;
          out.push(viaHub(code, a, airportByCode(hubCode)!, b, r));
        }
      }
    }
  }
  // Unique flight numbers per route
  const seen = new Set<string>();
  const uniq = out.filter((p) => {
    const k = p.legs.map((l) => l.flightNo).join('.');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  plansCache.set(key, uniq);
  return uniq;
}

/* ---------------- pricing ---------------- */

const DOW = [1.15, 1.0, 0.92, 0.9, 0.98, 1.1, 1.12];
const CABIN_FACTOR: Record<Cabin, number> = { economy: 1, premium_economy: 1.75, business: 3.3 };
export const cabinCode = (c: Cabin) => ({ economy: 'Y', premium_economy: 'W', business: 'J' })[c];
const cabinFromCode = (c: string): Cabin | null => ({ Y: 'economy', W: 'premium_economy', J: 'business' } as const)[c as 'Y'] ?? null;

function advanceFactor(date: string) {
  const d = daysBetween(today(), date);
  return d < 3 ? 1.45 : d < 7 ? 1.3 : d < 14 ? 1.12 : d < 30 ? 1 : d < 60 ? 0.96 : 0.94;
}
function timeFactor(mins: number) {
  const h = mins / 60;
  return h < 6 ? 0.9 : h < 9 ? 1.06 : h < 12 ? 1 : h < 17 ? 0.94 : h < 21 ? 1.05 : 0.9;
}

function adultPoints(plan: RoutePlan, a: AirportRow, b: AirportRow, date: string, cabin: Cabin) {
  const dom = isDomestic(a, b);
  const d = distanceKm(a, b);
  const baseInr = dom ? 2300 + d * 3.6 : 3500 + d * 3.2;
  const key = plan.legs.map((l) => l.flightNo).join('.');
  const routeNoise = 0.94 + rng(`${a.code}${b.code}${date}`)() * 0.12;
  const flightNoise = 0.97 + rng(`${key}${date}`)() * 0.06;
  const al = AIRLINES[plan.legs[0]!.airline]!;
  const stops = plan.legs.length > 1 ? 0.86 : 1;
  const inr = baseInr * DOW[weekday(date)]! * advanceFactor(date) * routeNoise * flightNoise * al.factor * timeFactor(plan.dep) * stops * CABIN_FACTOR[cabin];
  return round10(inr / 0.2);
}

export const childPoints = (adult: number) => round10(adult * 0.75);
export const infantPoints = (dom: boolean) => (dom ? 6250 : 12500);

export function baggageFor(dom: boolean, cabin: Cabin, fare: FareId = 'saver') {
  if (cabin === 'business') return { cabin: '2 × 7 kg', checkin: dom ? '35 kg' : '40 kg' };
  if (cabin === 'premium_economy') return { cabin: '7 kg', checkin: dom ? '25 kg' : '35 kg' };
  const checkin = dom ? (fare === 'flexi_plus' ? '25 kg' : '15 kg') : fare === 'flexi_plus' ? '35 kg' : '30 kg';
  return { cabin: '7 kg', checkin };
}

/* ---------------- offers ---------------- */

export interface Built {
  offer: FlightOffer;
  adult: number;
  dom: boolean;
  from: AirportRow;
  to: AirportRow;
  date: string;
}

const offerId = (plan: RoutePlan, a: AirportRow, b: AirportRow, date: string, cabin: Cabin) => `${plan.legs.map((l) => l.flightNo.replace(' ', '')).join('.')}_${a.code}${b.code}_${date.replaceAll('-', '')}_${cabinCode(cabin)}`;

export function paxTotal(adult: number, dom: boolean, pax: Pax) {
  return adult * pax.adults + childPoints(adult) * pax.children + infantPoints(dom) * pax.infants;
}

function build(plan: RoutePlan, a: AirportRow, b: AirportRow, date: string, cabin: Cabin, pax: Pax): Built {
  const dom = isDomestic(a, b);
  let t = instantOf(date, plan.dep, a.tz);
  const legs = plan.legs.map((l) => {
    const from = airportByCode(l.from)!;
    const to = airportByCode(l.to)!;
    t += l.layoverBefore * 60000;
    const dep = t;
    const arr = dep + l.dur * 60000;
    t = arr;
    const al = AIRLINES[l.airline]!;
    return { flightNo: l.flightNo, airline: airlineOut(al), from: place(from, l.airline), to: place(to, l.airline), departAt: isoAt(dep, from.tz), arriveAt: isoAt(arr, to.tz), durationMin: l.dur, aircraft: l.aircraft, _dep: dep, _arr: arr };
  });
  const first = legs[0]!;
  const last = legs[legs.length - 1]!;
  const layovers = legs.slice(1).map((l, i) => ({ code: l.from.code, city: l.from.city, durationMin: Math.round((l._dep - legs[i]!._arr) / 60000) }));
  const r = rng(`${plan.legs.map((l) => l.flightNo).join('.')}${date}seats`);
  const x = r();
  let seatsLeft: number | null = plan.templated ? (plan.seatsLeft ?? null) : x < 0.06 ? 0 : x < 0.22 ? 1 + Math.floor(r() * 4) : null;
  if (plan.soldOut) seatsLeft = 0;
  const adult = adultPoints(plan, a, b, date, cabin);
  const total = paxTotal(adult, dom, pax);
  const al = AIRLINES[plan.legs[0]!.airline]!;
  const offer: FlightOffer = {
    id: offerId(plan, a, b, date, cabin),
    airline: airlineOut(al),
    legs: legs.map(({ _dep, _arr, ...l }) => l),
    layovers,
    stops: legs.length - 1,
    durationMin: Math.round((last._arr - first._dep) / 60000),
    departAt: first.departAt,
    arriveAt: last.arriveAt,
    dayShift: daysBetween(first.departAt.slice(0, 10), last.arriveAt.slice(0, 10)),
    cabin,
    price: price(adult),
    total: price(total),
    seatsLeft,
    soldOut: seatsLeft === 0,
    baggage: baggageFor(dom, cabin),
    refundable: true,
    tags: [],
  };
  return { offer, adult, dom, from: a, to: b, date };
}

/** All flights for a route on a date, departed ones removed, tagged and sorted by departure. */
export function schedule(fromCode: string, toCode: string, date: string, cabin: Cabin, pax: Pax): Built[] {
  const a = airportOrFail(fromCode);
  const b = airportOrFail(toCode);
  const cutoff = Date.now() + 3 * 3600_000;
  const list = routePlans(a, b)
    .map((p) => build(p, a, b, date, cabin, pax))
    .filter((x) => Date.parse(x.offer.departAt) > cutoff)
    .sort((x, y) => Date.parse(x.offer.departAt) - Date.parse(y.offer.departAt));
  tag(list.map((x) => x.offer));
  return list;
}

/** Score: price, duration and a little for sensible departure times (lower is better). */
export function valueScore(o: FlightOffer, minPrice: number, minDur: number) {
  const h = Number(o.departAt.slice(11, 13));
  const odd = h < 6 || h >= 22 ? 0.08 : 0;
  return o.price.points / minPrice + (0.6 * o.durationMin) / minDur + odd;
}

function tag(offers: FlightOffer[]) {
  const live = offers.filter((o) => !o.soldOut);
  if (!live.length) return;
  const minPrice = Math.min(...live.map((o) => o.price.points));
  const minDur = Math.min(...live.map((o) => o.durationMin));
  const best = [...live].sort((x, y) => valueScore(x, minPrice, minDur) - valueScore(y, minPrice, minDur))[0]!;
  best.tags.push('best_value');
  live.find((o) => o.price.points === minPrice)!.tags.push('cheapest');
  live.find((o) => o.durationMin === minDur)!.tags.push('fastest');
}

/** Parses "6E5102_BOMGOI_20261024_Y" and rebuilds the offer. */
export function findOffer(id: string, pax: Pax): Built {
  const m = /^([A-Z0-9.]+)_([A-Z]{3})([A-Z]{3})_(\d{8})_([YWJ])$/.exec(id);
  if (!m) fail(404, 'offer_not_found', 'We could not find that flight');
  const [, , from, to, d, c] = m;
  const date = `${d!.slice(0, 4)}-${d!.slice(4, 6)}-${d!.slice(6, 8)}`;
  const cabin = cabinFromCode(c!);
  if (!cabin) fail(404, 'offer_not_found', 'We could not find that flight');
  if (date < today()) fail(410, 'offer_expired', 'This flight has already left. Search again for a new date.');
  const a = airportOrFail(from!);
  const b = airportOrFail(to!);
  const plan = routePlans(a, b).find((p) => offerId(p, a, b, date, cabin) === id);
  if (!plan) fail(404, 'offer_not_found', 'We could not find that flight');
  const built = build(plan, a, b, date, cabin, pax);
  if (Date.parse(built.offer.departAt) < Date.now() + 3 * 3600_000) fail(410, 'offer_expired', 'This flight is no longer sold. Search again for a new time.');
  // Tags come from the day's list
  const day = schedule(from!, to!, date, cabin, pax).find((x) => x.offer.id === id);
  if (day) built.offer.tags = day.offer.tags;
  return built;
}

/** Lowest adult fare per day. */
export function lowestOn(from: string, to: string, date: string, cabin: Cabin) {
  if (date < today()) return null;
  const live = schedule(from, to, date, cabin, { adults: 1, children: 0, infants: 0 }).filter((x) => !x.offer.soldOut);
  if (!live.length) return null;
  return Math.min(...live.map((x) => x.adult));
}

/* ---------------- fares ---------------- */

export function fareExtra(fare: FareId, dom: boolean, cabin: Cabin) {
  if (fare === 'saver') return 0;
  const mult = cabin === 'business' ? 2.2 : cabin === 'premium_economy' ? 1.4 : 1;
  const v = dom ? (fare === 'flexi' ? 3250 : 7250) : fare === 'flexi' ? 12000 : 26000;
  return round10(v * mult);
}
export const changeFeeInr = (fare: FareId, dom: boolean) => (fare === 'saver' ? (dom ? 2250 : 4500) : 0);
/** Matches the shared trips cancellation quote (₹1,500 per traveller). */
export const CANCEL_FEE_INR = 1500;
export const FARE_NAMES: Record<FareId, string> = { saver: 'Saver', flexi: 'Flexi', flexi_plus: 'Flexi Plus' };
export const fareIdFromName = (name: string): FareId => (name === 'Flexi Plus' ? 'flexi_plus' : name === 'Flexi' ? 'flexi' : 'saver');

export function fareOptions(parts: Built[], pax: Pax): FareOption[] {
  const dom = parts.every((p) => p.dom);
  const cabin = parts[0]!.offer.cabin;
  const paying = pax.adults + pax.children;
  const fewSeats = parts.some((p) => p.offer.seatsLeft !== null && p.offer.seatsLeft <= 2);
  const saverTotal = parts.reduce((s, p) => s + paxTotal(p.adult, p.dom, pax), 0);
  return (['saver', 'flexi', 'flexi_plus'] as const).map((id) => {
    const extraPer = parts.reduce((s, p) => s + fareExtra(id, p.dom, cabin), 0);
    const perAdult = parts.reduce((s, p) => s + p.adult, 0) + extraPer;
    const total = saverTotal + extraPer * paying;
    const bag = baggageFor(dom, cabin, id);
    const changeFee = changeFeeInr(id, dom);
    const benefits: FareOption['benefits'] = [
      { kind: 'baggage', label: `${bag.cabin} cabin + ${bag.checkin} check-in`, included: true },
      { kind: 'change', label: id === 'saver' ? `Date change ${(changeFee * 5).toLocaleString('en-IN')} pts + difference` : 'Free date change', included: id !== 'saver' },
      { kind: 'seat', label: id === 'saver' ? 'Seats from 1,250 pts' : id === 'flexi' ? 'Free standard seat' : 'Any seat free, XL at half price', included: id !== 'saver' },
      { kind: 'meal', label: id === 'flexi_plus' ? 'Free meal on every flight' : 'Meals to buy', included: id === 'flexi_plus' },
    ];
    if (id === 'flexi_plus') benefits.push({ kind: 'priority', label: 'Priority check-in and boarding', included: true });
    return {
      id,
      name: FARE_NAMES[id],
      tagline: id === 'saver' ? 'Lowest price, fixed plans' : id === 'flexi' ? 'Change dates for free' : 'Most comfort, most flexible',
      perAdult: price(perAdult),
      total: price(total),
      extra: price(extraPer * paying),
      baggage: bag,
      benefits,
      changeFeeInr: changeFee,
      cancelFeeInr: CANCEL_FEE_INR,
      soldOut: id === 'saver' && fewSeats,
      popular: id === 'flexi',
    };
  });
}

export function fareRules(dom: boolean) {
  const fee = changeFeeInr('saver', dom).toLocaleString('en-IN');
  return [
    { title: 'Cancellation', summary: '₹1,500 per traveller kept', body: 'Cancel up to 4 hours before departure. ₹1,500 per traveller is kept by the airline; the rest comes back the way you paid — points instantly, card in 5–7 working days.' },
    { title: 'Date change', summary: `Free on Flexi · ${(changeFeeInr('saver', dom) * 5).toLocaleString('en-IN')} pts on Saver`, body: `Saver: ${(changeFeeInr('saver', dom) * 5).toLocaleString('en-IN')} pts (₹${fee}) per traveller, plus any fare difference. Flexi and Flexi Plus: no change fee, only the fare difference. Changes stay on the same airline and route.` },
    { title: 'Baggage', summary: `7 kg cabin · ${dom ? '15–25' : '30–35'} kg check-in`, body: 'One cabin bag of 7 kg (115 cm total). Check-in baggage as per your fare. Extra baggage costs less when you add it now than at the airport.' },
    { title: 'Names', summary: 'Can’t be changed after booking', body: 'Names can’t be changed after booking. Enter them exactly as on a government photo ID or passport.' },
    { title: 'Infants', summary: 'Under 2, on an adult’s lap', body: 'Infants (under 2) sit on an adult’s lap. Carry a birth certificate or passport for them.' },
  ];
}

/* ---------------- seats ---------------- */

interface Layout {
  cols: string[];
  first: number;
  last: number;
  exits: number[];
}
function layoutFor(aircraft: string, cabin: Cabin): Layout {
  const wide = /A350|787|777/.test(aircraft);
  if (cabin === 'business') return wide ? { cols: ['A', '', 'D', 'F', '', 'K'], first: 1, last: 8, exits: [] } : { cols: ['A', 'C', '', 'D', 'F'], first: 1, last: 3, exits: [] };
  if (cabin === 'premium_economy') return wide ? { cols: ['A', 'C', '', 'D', 'E', 'F', '', 'H', 'K'], first: 15, last: 19, exits: [15] } : { cols: ['A', 'B', 'C', '', 'D', 'E', 'F'], first: 1, last: 4, exits: [] };
  if (wide) return { cols: ['A', 'B', 'C', '', 'D', 'E', 'F', '', 'H', 'J', 'K'], first: 21, last: 48, exits: [21, 35] };
  if (/737/.test(aircraft)) return { cols: ['A', 'B', 'C', '', 'D', 'E', 'F'], first: 1, last: 32, exits: [16, 17] };
  if (/A321/.test(aircraft)) return { cols: ['A', 'B', 'C', '', 'D', 'E', 'F'], first: 1, last: 36, exits: [12, 13, 26] };
  return { cols: ['A', 'B', 'C', '', 'D', 'E', 'F'], first: 1, last: 31, exits: [12, 13] };
}

export interface LegRef {
  key: string;
  dir: 'out' | 'ret';
  leg: FlightOffer['legs'][number];
  dom: boolean;
}

function seatPrice(row: number, kind: 'window' | 'middle' | 'aisle', xl: boolean, l: Layout, fare: FareId, cabin: Cabin) {
  if (cabin !== 'economy') return 0;
  const rel = row - l.first;
  const front = rel >= 1 && rel <= 3;
  if (xl) return fare === 'flexi_plus' ? 3000 : 6000;
  if (fare === 'flexi_plus') return 0;
  if (front) return 4500;
  if (fare === 'flexi') return 0;
  if (kind !== 'middle' && rel < 20) return rel < 10 ? 2250 : 1500;
  if (kind === 'middle' && rel < 10) return 1250;
  return 0;
}

export function seatMapFor(ref: LegRef, fare: FareId, cabin: Cabin): flights.SeatMap['legs'][number] {
  const l = layoutFor(ref.leg.aircraft, cabin);
  const date = ref.leg.departAt.slice(0, 10);
  const r = rng(`${ref.leg.flightNo}${date}seatmap`);
  const letters = l.cols;
  const rows: flights.SeatMap['legs'][number]['rows'] = [];
  for (let n = l.first; n <= l.last; n++) {
    const exit = l.exits.includes(n);
    const xl = exit || (cabin === 'economy' && n === l.first);
    const rel = n - l.first;
    const takenRate = cabin === 'economy' ? (rel < 4 ? 0.55 : rel < 12 ? 0.5 : 0.36) : 0.4;
    const seats = letters.map((c, i) => {
      if (!c) return null;
      const leftAisle = letters[i - 1] === '';
      const rightAisle = letters[i + 1] === '';
      const kind: 'window' | 'middle' | 'aisle' = i === 0 || i === letters.length - 1 ? 'window' : leftAisle || rightAisle ? 'aisle' : 'middle';
      const taken = r() < takenRate + (kind === 'window' ? 0.1 : kind === 'middle' ? -0.12 : 0);
      const pts = seatPrice(n, kind, xl, l, fare, cabin);
      return { id: `${n}${c}`, status: taken ? ('taken' as const) : pts > 0 ? ('paid' as const) : ('free' as const), price: pts > 0 ? price(pts) : null, kind, xl };
    });
    rows.push({ number: n, exit, seats });
  }
  const note = cabin === 'economy' ? (fare === 'flexi_plus' ? 'Any seat is free on Flexi Plus. Extra legroom (XL) is half price.' : fare === 'flexi' ? 'Standard seats are free on Flexi.' : null) : 'Seats in this cabin are included in your fare.';
  return { key: ref.key, dir: ref.dir, flightNo: ref.leg.flightNo, airline: ref.leg.airline, from: ref.leg.from.code, to: ref.leg.to.code, aircraft: ref.leg.aircraft, columns: letters, rows, note };
}

export const allAirports = () => AIRPORTS;
