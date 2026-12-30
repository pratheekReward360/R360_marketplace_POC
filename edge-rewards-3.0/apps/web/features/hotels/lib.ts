import { fmtNum, isoDay } from '@edge/core';
import { createSerializer, parseAsArrayOf, parseAsBoolean, parseAsFloat, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

/* ---------------- Dates (all local, no clock reads at render) ---------------- */

/** "2026-10-24" → Date at local midnight (avoids the UTC shift of new Date("2026-10-24")). */
export const day = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (iso: string, n: number) => {
  const d = day(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
export const nightsBetween = (a: string, b: string) => Math.round((day(b).getTime() - day(a).getTime()) / 864e5);

/** Next Saturday at least 14 days out, 3 nights (a long weekend). Call only in the browser. */
export function defaultStay() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  const checkIn = isoDay(d);
  return { in: checkIn, out: addDays(checkIn, 3) };
}

const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const shortFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
/** "Sat, 24 Oct" */
export const fmtStayDay = (iso: string) => dayFmt.format(day(iso));
/** "24 Oct" */
export const fmtShort = (iso: string) => shortFmt.format(day(iso));
/** "24–27 Oct" or "30 Oct – 2 Nov" */
export function fmtRange(a: string, b: string) {
  const A = day(a);
  const B = day(b);
  if (A.getMonth() === B.getMonth()) return `${A.getDate()}–${shortFmt.format(B)}`;
  return `${shortFmt.format(A)} – ${shortFmt.format(B)}`;
}
export const nightsLabel = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`;
export const guestsLabel = (rooms: number, guests: number) => `${rooms} ${rooms === 1 ? 'room' : 'rooms'} · ${guests} ${guests === 1 ? 'guest' : 'guests'}`;

/* ---------------- Cities (labels for the URL contract) ---------------- */

export const CITY_NAMES: Record<string, string> = {
  GOI: 'Goa',
  BOM: 'Mumbai',
  DEL: 'New Delhi',
  BLR: 'Bengaluru',
  MAA: 'Chennai',
  HYD: 'Hyderabad',
  CCU: 'Kolkata',
  DXB: 'Dubai',
  SIN: 'Singapore',
  DPS: 'Bali',
};
export const cityName = (code: string) => CITY_NAMES[code.toUpperCase()] ?? code.toUpperCase();

/* ---------------- URL state ---------------- */

export const SORTS = ['recommended', 'price_asc', 'price_desc', 'rating', 'stars'] as const;
export type SortKey = (typeof SORTS)[number];
export const SORT_LABEL: Record<SortKey, string> = {
  recommended: 'Recommended',
  price_asc: 'Lowest price',
  price_desc: 'Highest price',
  rating: 'Top rated',
  stars: 'Most stars',
};

export const stayParsers = {
  city: parseAsString.withDefault('GOI'),
  in: parseAsString,
  out: parseAsString,
  rooms: parseAsInteger.withDefault(1),
  guests: parseAsInteger.withDefault(2),
};

export const resultsParsers = {
  ...stayParsers,
  sort: parseAsStringLiteral(SORTS).withDefault('recommended'),
  view: parseAsStringLiteral(['list', 'map'] as const).withDefault('list'),
  max: parseAsInteger,
  stars: parseAsArrayOf(parseAsInteger),
  rating: parseAsFloat,
  am: parseAsArrayOf(parseAsString),
  fc: parseAsBoolean,
  bf: parseAsBoolean,
};

export const detailParsers = {
  in: parseAsString,
  out: parseAsString,
  rooms: parseAsInteger.withDefault(1),
  guests: parseAsInteger.withDefault(2),
  room: parseAsString,
  rate: parseAsString,
};

const serializeStay = createSerializer({ ...stayParsers, room: parseAsString, rate: parseAsString });

/** Builds a hotels URL that keeps the stay (dates, rooms, guests). */
export function stayHref(path: string, s: { city?: string | null; in?: string | null; out?: string | null; rooms?: number | null; guests?: number | null; room?: string | null; rate?: string | null }) {
  return serializeStay(path, {
    city: s.city ?? null,
    in: s.in ?? null,
    out: s.out ?? null,
    rooms: s.rooms && s.rooms !== 1 ? s.rooms : null,
    guests: s.guests ?? null,
    room: s.room ?? null,
    rate: s.rate ?? null,
  });
}

export interface Filters {
  max: number | null;
  stars: number[];
  rating: number | null;
  am: string[];
  fc: boolean;
  bf: boolean;
}
/** The price slider's range: the city's cheapest and dearest nights, rounded out to 1,000. */
export function priceRange(p: { min: number; max: number }) {
  const lo = Math.floor(p.min / 1000) * 1000;
  return { lo, hi: Math.max(lo + 1000, Math.ceil(p.max / 1000) * 1000) };
}

/** The one label for the price filter — the rail, the × chips and the no-match copy all read it from here. */
export function priceLabel(max: number | null, p: { min: number; max: number }) {
  const { lo, hi } = priceRange(p);
  if (max === null || max >= hi) return 'Any price';
  // Below the cheapest stay (e.g. an old link): say so, rather than show a number the slider can't reach.
  if (max < lo) return `Under ${fmtNum(lo)} pts`;
  return `Up to ${fmtNum(max)} pts`;
}

export const NO_FILTERS: Filters = { max: null, stars: [], rating: null, am: [], fc: false, bf: false };
export const countFilters = (f: Filters) => (f.max ? 1 : 0) + f.stars.length + (f.rating ? 1 : 0) + f.am.length + (f.fc ? 1 : 0) + (f.bf ? 1 : 0);

/** Compact points for map pins: 49000 → "49k", 1,90,000 → "1.9L" */
export function ptsCompact(n: number) {
  if (n >= 100000) return `${(Math.round(n / 10000) / 10).toString().replace(/\.0$/, '')}L`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}
