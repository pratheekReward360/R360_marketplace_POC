import { fmtDuration, fmtNum, fmtTime, isoDay } from '@edge/core';
import type { flights } from '@edge/api';

/** Helpers shared by the travel hub, flight search/booking and My trips. */

/** The one selected style for cards, rows and options (kit rule). Chips stay solid burgundy. */
export const SELECTED = 'bg-blush/50 ring-2 ring-inset ring-burgundy';
/** Edge fade for hand-built horizontal scrollers on phone. */
export const EDGE_FADE = 'max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]';

export type Cabin = flights.Cabin;
export type Pax = flights.Pax;

export const AIRLINES: Record<string, { name: string; logo: string; checkin: string }> = {
  '6E': { name: 'IndiGo', logo: '/EdgeRewards3.0/assets/logos/indigo.svg', checkin: 'https://www.goindigo.in/web-check-in.html' },
  AI: { name: 'Air India', logo: '/EdgeRewards3.0/assets/logos/air-india.svg', checkin: 'https://www.airindia.com/in/en/manage/web-checkin.html' },
  QP: { name: 'Akasa Air', logo: '/EdgeRewards3.0/assets/logos/akasa-air.svg', checkin: 'https://www.akasaair.com/check-in' },
  IX: { name: 'Air India Express', logo: '/EdgeRewards3.0/assets/logos/air-india-express.svg', checkin: 'https://www.airindiaexpress.com/checkin' },
  SQ: { name: 'Singapore Airlines', logo: '/EdgeRewards3.0/assets/logos/singapore-airlines.svg', checkin: 'https://www.singaporeair.com/en_UK/in/travel-info/check-in/' },
  EY: { name: 'Etihad Airways', logo: '/EdgeRewards3.0/assets/logos/etihad.svg', checkin: 'https://www.etihad.com/en-in/manage/check-in' },
  AF: { name: 'Air France', logo: '/EdgeRewards3.0/assets/logos/air-france.svg', checkin: 'https://wwws.airfrance.in/check-in' },
};
export const airlineOf = (flightNo: string) => AIRLINES[flightNo.split(' ')[0] ?? ''] ?? AIRLINES['6E']!;

export const CABINS: { value: Cabin; label: string; sub: string }[] = [
  { value: 'economy', label: 'Economy', sub: 'Best for points' },
  { value: 'premium_economy', label: 'Premium economy', sub: 'More legroom' },
  { value: 'business', label: 'Business', sub: 'Lie-flat on long flights' },
];
export const cabinLabel = (c: Cabin) => CABINS.find((x) => x.value === c)?.label ?? 'Economy';

const hasOffset = (iso: string) => /[+-]\d\d:\d\d$/.test(iso);
/** Airport-local clock time ("07:05"). Times with an offset are shown as written (local to the airport). */
export const clock = (iso: string) => (hasOffset(iso) ? iso.slice(11, 16) : fmtTime(iso));
/** Airport-local calendar date "YYYY-MM-DD". */
export const localDay = (iso: string) => (hasOffset(iso) ? iso.slice(0, 10) : isoDay(new Date(iso)));
export const dur = fmtDuration;

const fromIsoDay = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y!, m! - 1, dd!);
};
/** "Sat, 24 Oct" for "2026-10-24" or a date-time */
export const dayLabel = (d: string) => fromIsoDay(d.length > 10 ? localDay(d) : d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
/** "24 Oct" */
export const shortDay = (d: string) => fromIsoDay(d.length > 10 ? localDay(d) : d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
/** "Saturday, 24 October" */
export const longDay = (d: string) => fromIsoDay(d.length > 10 ? localDay(d) : d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const addDays = (d: string, n: number) => {
  const x = fromIsoDay(d);
  x.setDate(x.getDate() + n);
  return isoDay(x);
};
export const daysBetween = (a: string, b: string) => Math.round((fromIsoDay(b).getTime() - fromIsoDay(a).getTime()) / 86400000);
export const weekdayOf = (d: string) => fromIsoDay(d).getDay();
export const monthOf = (d: string) => d.slice(0, 7);

/** Next Saturday at least `min` days away — the default travel date (browser only). */
export function nextSaturday(min = 14) {
  const d = new Date();
  d.setDate(d.getDate() + min);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  return isoDay(d);
}

/** 19420 → "19.4k" for tight calendar cells */
export const compactPts = (n: number) => (n >= 100000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(Math.round(n / 100) / 10).toFixed(1).replace(/\.0$/, '')}k` : fmtNum(n));

export const paxCount = (p: Pax) => p.adults + p.children + p.infants;
export function paxLabel(p: Pax, short = false) {
  const n = paxCount(p);
  if (short) return `${n} ${n === 1 ? 'traveller' : 'travellers'}`;
  return [`${p.adults} ${p.adults === 1 ? 'adult' : 'adults'}`, p.children ? `${p.children} ${p.children === 1 ? 'child' : 'children'}` : '', p.infants ? `${p.infants} ${p.infants === 1 ? 'infant' : 'infants'}` : ''].filter(Boolean).join(', ');
}
export const stopsLabel = (n: number) => (n === 0 ? 'Non-stop' : n === 1 ? '1 stop' : `${n} stops`);

/* ---------------- URLs ---------------- */

export interface SearchState {
  from: string;
  to: string;
  date: string;
  ret: string | null;
  pax: Pax;
  cabin: Cabin;
}

const CABIN_SET = new Set(['economy', 'premium_economy', 'business']);
const int = (v: string | null, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

/** Reads ?from&to&date&ret&pax&chd&inf&cabin */
export function readSearch(sp: URLSearchParams, fallbackDate: string | null): (SearchState & { date: string }) | null {
  const from = (sp.get('from') ?? 'BOM').toUpperCase();
  const to = (sp.get('to') ?? 'GOI').toUpperCase();
  const date = sp.get('date') ?? fallbackDate;
  if (!date) return null;
  const ret = sp.get('ret');
  const adults = int(sp.get('pax'), 1, 1, 9);
  const infants = Math.min(int(sp.get('inf'), 0, 0, 4), adults);
  const cabin = CABIN_SET.has(sp.get('cabin') ?? '') ? (sp.get('cabin') as Cabin) : 'economy';
  return { from, to, date, ret: ret && ret >= date ? ret : null, pax: { adults, children: int(sp.get('chd'), 0, 0, 8), infants }, cabin };
}

export function paxQuery(p: Pax) {
  return `pax=${p.adults}${p.children ? `&chd=${p.children}` : ''}${p.infants ? `&inf=${p.infants}` : ''}`;
}

export function resultsHref(s: SearchState, extra = '') {
  return `/travel/flights?from=${s.from}&to=${s.to}&date=${s.date}${s.ret ? `&ret=${s.ret}` : ''}&${paxQuery(s.pax)}${s.cabin !== 'economy' ? `&cabin=${s.cabin}` : ''}${extra}`;
}

export const apiPax = (p: Pax) => ({ adults: p.adults, children: p.children, infants: p.infants });

export type Step = 'fare' | 'travellers' | 'seats' | 'addons' | 'pay';
export const STEPS: Step[] = ['fare', 'travellers', 'seats', 'addons', 'pay'];
export const STEP_LABELS = ['Fare', 'Travellers', 'Seats', 'Add-ons', 'Pay'];

export function stepHref(offerId: string, step: Step, draftId: string) {
  return step === 'fare' ? `/travel/flights/book/${offerId}?d=${draftId}` : `/travel/flights/book/${offerId}/${step}?d=${draftId}`;
}

/** "BOM" → home city name, from the offer itself */
export const routeTitle = (o: flights.FlightOffer) => ({ from: o.legs[0]!.from, to: o.legs[o.legs.length - 1]!.to });
