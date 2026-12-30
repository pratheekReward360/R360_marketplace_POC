import type { Trip } from '@edge/api';
import { clock, dayLabel, localDay, shortDay } from '../flights/lib';

export type FlightDetails = Extract<Trip['details'], { type: 'flight' }>;
export type HotelDetails = Extract<Trip['details'], { type: 'hotel' }>;
export type ExperienceDetails = Extract<Trip['details'], { type: 'experience' }>;

/** City name → IATA code, for "What's next" links (hotels and experiences search by city code). */
const CITY_CODE: Record<string, string> = {
  mumbai: 'BOM', 'new delhi': 'DEL', delhi: 'DEL', bengaluru: 'BLR', bangalore: 'BLR', goa: 'GOI', hyderabad: 'HYD', chennai: 'MAA', kolkata: 'CCU', kochi: 'COK', jaipur: 'JAI', pune: 'PNQ', ahmedabad: 'AMD', agra: 'AGR', lucknow: 'LKO', leh: 'IXL',
  dubai: 'DXB', 'abu dhabi': 'AUH', singapore: 'SIN', bali: 'DPS', bangkok: 'BKK', phuket: 'HKT', 'kuala lumpur': 'KUL', 'malé': 'MLE', male: 'MLE', kathmandu: 'KTM', london: 'LHR', paris: 'CDG',
};
export const cityCode = (city: string) => CITY_CODE[city.trim().toLowerCase()] ?? null;

export type TripTab = 'upcoming' | 'past' | 'cancelled';
export function tabOf(t: Trip, now: number): TripTab {
  if (t.status.code === 'cancelled') return 'cancelled';
  return Date.parse(t.endAt) < now ? 'past' : 'upcoming';
}

/** Splits flight legs into directions: a gap over 12 hours starts the return. */
export function directions(d: FlightDetails) {
  const groups: { label: string; legs: { leg: FlightDetails['legs'][number]; index: number }[] }[] = [];
  d.legs.forEach((leg, index) => {
    const prev = d.legs[index - 1];
    if (!prev || Date.parse(leg.departAt) - Date.parse(prev.arriveAt) > 12 * 3600_000) groups.push({ label: '', legs: [] });
    groups[groups.length - 1]!.legs.push({ leg, index });
  });
  if (groups.length > 1) groups.forEach((g, i) => (g.label = i === 0 ? 'Onward' : 'Return'));
  return groups;
}

/** A traveller's seat on one leg. Seats are stored per traveller as "14A · 9C" in leg order. */
export function seatOn(seat: string | null, legIndex: number, legs: number) {
  if (!seat) return null;
  const parts = seat.split(' · ');
  const v = parts.length === legs ? parts[legIndex] : legIndex === 0 ? parts[0] : null;
  return v && v !== '—' ? v : null;
}

/** "07:05" minus N minutes → "06:25" */
export function minusMinutes(iso: string, mins: number) {
  const [h, m] = clock(iso).split(':').map(Number);
  const t = (h! * 60 + m! - mins + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export function tripDates(t: Trip) {
  const d = t.details;
  if (d.type === 'hotel') return { start: d.checkIn, end: d.checkOut };
  if (d.type === 'experience') return { start: d.date, end: d.date };
  return { start: localDay(t.startAt), end: localDay(t.endAt) };
}

/** Builds an .ics file for the trip and downloads it. */
export function downloadIcs(t: Trip) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = (d: string) => d.replaceAll('-', '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Axis Bank//EDGE REWARDS//EN', 'CALSCALE:GREGORIAN'];
  const ev = (uid: string, title: string, where: string, start: string, end: string, allDay = false) => {
    lines.push('BEGIN:VEVENT', `UID:${uid}@edgerewards`, `DTSTAMP:${stamp(new Date().toISOString())}`);
    if (allDay) lines.push(`DTSTART;VALUE=DATE:${day(start)}`, `DTEND;VALUE=DATE:${day(end)}`);
    else lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`);
    lines.push(`SUMMARY:${title.replace(/[,;]/g, ' ')}`, `LOCATION:${where.replace(/[,;]/g, ' ')}`, `DESCRIPTION:Booked on Axis Bank Travel EDGE. Ref ${t.ref}`, 'END:VEVENT');
  };
  const d = t.details;
  if (d.type === 'flight') d.legs.forEach((l, i) => ev(`${t.ref}-${i}`, `Flight ${l.flightNo} ${l.from.code} → ${l.to.code}`, `${l.from.airport}${l.from.terminal ? ` T${l.from.terminal.replace(/^T/, '')}` : ''}`, l.departAt, l.arriveAt));
  else if (d.type === 'hotel') ev(t.ref, `Stay · ${d.name}`, d.address, d.checkIn, d.checkOut, true);
  else ev(t.ref, d.name, d.meetingPoint, t.startAt, t.endAt);
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `trip-${t.ref}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const mapsLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** One status colour per status code (green is for done moments only). */
export function tripTone(code: string): 'brand' | 'neutral' | 'danger' | 'warning' {
  if (code === 'cancelled') return 'danger';
  if (code === 'partly_cancelled') return 'warning';
  if (code === 'completed' || code === 'flown' || code === 'past') return 'neutral';
  return 'brand';
}

/** "24–27 Oct" or "30 Oct – 2 Nov" */
export function spanLabel(a: string, b: string) {
  const [ad, am] = shortDay(a).split(' ');
  const [bd, bm] = shortDay(b).split(' ');
  return am === bm ? `${ad}–${bd} ${bm}` : `${shortDay(a)} – ${shortDay(b)}`;
}

/** When the trip happens, in one short line. */
export function tripWhen(t: Trip) {
  const d = t.details;
  if (d.type === 'flight') {
    const dirs = directions(d);
    const first = dirs[0]!.legs[0]!.leg;
    if (dirs.length > 1) return `${spanLabel(localDay(first.departAt), localDay(dirs[1]!.legs[0]!.leg.departAt))} · Return trip`;
    const last = dirs[0]!.legs[dirs[0]!.legs.length - 1]!.leg;
    return `${dayLabel(first.departAt)} · ${clock(first.departAt)} → ${clock(last.arriveAt)}`;
  }
  if (d.type === 'hotel') return `${spanLabel(d.checkIn, d.checkOut)} · ${d.nights} ${d.nights === 1 ? 'night' : 'nights'}`;
  return `${dayLabel(d.date)} · ${d.slot}`;
}

/** Reference line: short for phone, long for wider screens. */
export function tripMeta(t: Trip) {
  const d = t.details;
  if (d.type === 'flight') return { short: `PNR ${t.ref}`, long: `PNR ${t.ref} · ${d.airline.name} ${d.legs[0]!.flightNo}` };
  if (d.type === 'hotel') return { short: `Ref ${t.ref}`, long: `Ref ${t.ref} · ${d.rooms.length > 1 ? `${d.rooms.length} rooms` : (d.rooms[0]?.name ?? '1 room')}` };
  const n = d.tickets.reduce((x, y) => x + y.qty, 0);
  const v = `Ref ${t.ref} · ${n} ${n === 1 ? 'ticket' : 'tickets'}`;
  return { short: v, long: v };
}

/** What to know before the trip, for the hub card. */
export function tripHeadsUp(t: Trip) {
  const d = t.details;
  if (d.type === 'flight') return `Web check-in opens ${dayLabel(d.checkInOpensAt)}`;
  if (d.type === 'hotel') return `Check-in from ${d.checkInTime}`;
  return `Meet at ${d.meetingPoint.split(' · ')[0]}`;
}
