// experiences mock back end — owned by the experiences journey.
import { experiences, type hotels, type SearchHit, type Trip } from '@edge/api';
import { fmtDay, fmtDayMonth, fmtNum, isoDay } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { unsplash } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { addTrip } from '../shared/trips';
import { notify } from '../shared/notifications';
import { balance } from '../shared/wallet';
import { CITIES } from './hotels.data';
import { addDays, hash, parseDay } from './hotels';
import { CATEGORY_LABEL, EXPERIENCES, EXP_OWN_REVIEWS, EXP_REVIEWS, type ExpDef } from './experiences.data';

type Card = experiences.ExperienceCard;
type Category = experiences.Category;

const CITY = Object.fromEntries(CITIES.map((c) => [c.code, c]));
const BY_ID = Object.fromEntries(EXPERIENCES.map((e) => [e.id, e]));
const price = (inr: number) => ({ points: Math.round(inr) * 5, inr: Math.round(inr) });
const ratingLabel = (s: number) => (s >= 4.7 ? 'Exceptional' : s >= 4.5 ? 'Excellent' : s >= 4.2 ? 'Very good' : 'Good');

const img = (e: ExpDef, i: number, w = 1400) => {
  const id = e.photos[i] ?? e.photos[0];
  return { src: id ? unsplash(id, w) : '', alt: e.title, fit: 'cover' as const };
};

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h! + 11) % 12) + 1}:${String(m ?? 0).padStart(2, '0')} ${h! >= 12 ? 'PM' : 'AM'}`;
};

const SHORT: Record<string, string> = {
  'mylapore-tiffin-trail': 'Mylapore tiffin trail',
  'gardens-by-the-bay-night': 'Gardens by the Bay',
  'taj-mahal-sunrise-day-trip': 'Taj Mahal day trip',
  'kolkata-theatre-evening': 'Heritage theatre evening',
  'south-mumbai-heritage-walk': 'South Mumbai walk',
  'bollywood-studio-tour': 'Bollywood studio tour',
};
/** "Spice plantation tour with Goan lunch" → "Spice plantation tour" — short enough for a phone app bar. */
const shortTitle = (e: ExpDef) => SHORT[e.id] ?? e.title.split(/ with |, | at /)[0]!;

function card(e: ExpDef): Card {
  return {
    id: e.id,
    title: e.title,
    shortTitle: shortTitle(e),
    headline: { lead: e.headline[0], accent: e.headline[1] },
    city: { code: e.city, name: CITY[e.city]!.name },
    area: e.area,
    category: e.category,
    categoryLabel: CATEGORY_LABEL[e.category],
    image: img(e, 0, 1000),
    duration: e.duration,
    rating: { score: e.score, label: ratingLabel(e.score), count: e.reviews },
    from: price(e.inr),
    badge: e.badge ? { label: e.badge, tone: 'brand' } : null,
    freeCancellation: e.freeCancellation,
    instant: e.instant,
    href: `/travel/experiences/${e.id}`,
  };
}

/** Next 21 days from tomorrow, with stable sold-out slots. */
function availability(e: ExpDef) {
  const start = addDays(isoDay(new Date()), 1);
  return Array.from({ length: 21 }, (_, i) => {
    const date = addDays(start, i);
    const closed = !!e.closed?.includes(parseDay(date).getDay());
    const slots = closed
      ? []
      : e.slots.map((t) => {
          const h = hash(`${e.id}|${date}|${t}`);
          const soldOut = h > 0.84 || (i === 0 && t === e.slots[0] && e.slots.length > 1);
          return { id: `${date}T${t}`, time: t, label: time12(t), left: !soldOut && h < 0.24 ? 2 + Math.floor(h * 16) : null, soldOut };
        });
    return { date, closed, slots };
  });
}

function experienceOut(e: ExpDef): experiences.Experience {
  // Each experience's own reviews; the category pool is only a fallback for new listings.
  const own = EXP_OWN_REVIEWS[e.id];
  const pool = own ?? EXP_REVIEWS[e.category];
  const reviews = pool
    .map((r, i) => ({ r, k: own ? i : hash(`${e.id}|${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map(({ r }, i) => ({ id: `${e.id}-rv-${i}`, ...r, score: Math.min(5, Math.round((r.score + (e.score - 4.6) * 0.5) * 10) / 10), date: addDays(isoDay(new Date()), -(4 + i * 9 + Math.floor(hash(e.id + i) * 7))) }));
  return {
    ...card(e),
    gallery: e.photos.map((_, i) => img(e, i)),
    summary: e.summary,
    about: e.about,
    included: e.included,
    excluded: e.excluded,
    facts: { durationMin: e.durationMin, groupSize: e.groupSize, languages: e.languages, age: e.age },
    meetingPoint: { name: e.meeting.name, address: e.meeting.address, note: e.meeting.note, map: { x: e.meeting.x, y: e.meeting.y } },
    important: e.important,
    cancellation: e.freeCancellation ? 'Free cancellation up to 24 hours before the start time. Points go back instantly.' : 'Non-refundable once booked.',
    provider: e.provider,
    ticketTypes: e.tickets.map(([id, label, sub, inr, min, max]) => ({ id, label, sub, price: price(inr), min, max })),
    availability: availability(e),
    reviews: { rating: { score: e.score, label: ratingLabel(e.score), count: e.reviews }, items: reviews },
  };
}

function orFail(id: string) {
  const e = BY_ID[id];
  if (!e) fail(404, 'not_found', 'We couldn’t find that experience');
  return e;
}

handle(experiences.list, ({ query }) => {
  const q = query.q?.trim().toLowerCase();
  const city = query.city?.toUpperCase();
  const base = EXPERIENCES.filter((e) => !q || `${e.title} ${e.area} ${CITY[e.city]!.name}`.toLowerCase().includes(q));
  // The points cap applies everywhere, so the tab and city counts always match what's shown.
  const fits = (e: ExpDef) => !query.maxPoints || e.inr * 5 <= query.maxPoints;
  const inCity = base.filter((e) => (!city || e.city === city) && fits(e));
  const items = inCity.filter((e) => !query.category || e.category === query.category).map(card);
  items.sort((a, b) => Number(!!b.badge) - Number(!!a.badge) || b.rating.score - a.rating.score);

  const byCat = (Object.keys(CATEGORY_LABEL) as Category[]).map((value) => ({ value, label: CATEGORY_LABEL[value], count: inCity.filter((e) => e.category === value).length }));
  const cityList = CITIES.map((c) => ({ code: c.code, name: c.name, count: base.filter((e) => e.city === c.code && fits(e) && (!query.category || e.category === query.category)).length })).filter((c) => c.count > 0);

  const pts = balance();
  const perHead = Math.floor(pts / 2 / 100) * 100;
  const twoFit = items.filter((c) => c.from.points <= perHead).length;
  // No tip under a points cap: the removable "Up to … pts" chip already says what's going on.
  const tip = !items.length || query.maxPoints
    ? null
    : twoFit === items.length
        ? (() => {
            const best = [...items].sort((a, b) => a.from.points - b.from.points || b.rating.score - a.rating.score)[0]!;
            return { text: `Best value for two: ${best.shortTitle}, ${fmtNum(best.from.points * 2)} pts. Your points cover every one here.`, href: best.href, label: 'See it' };
          })()
        : twoFit > 0
          ? { text: `Your ${fmtNum(pts)} pts cover ${twoFit} of these for two.`, href: `/travel/experiences?${new URLSearchParams({ ...(city ? { city } : {}), ...(query.category ? { cat: query.category } : {}), max: String(perHead) })}`, label: 'Show them' }
          : (() => {
              // Nothing fits on points alone: point to the lightest one, and say the card can take the rest.
              const light = [...items].sort((a, b) => a.from.points - b.from.points || b.rating.score - a.rating.score)[0]!;
              return { text: `Lightest on points here: ${light.shortTitle}, from ${fmtNum(light.from.points)} pts each. Your card can pay the rest.`, href: light.href, label: 'See it' };
            })();
  return { items, total: items.length, cities: cityList, categories: byCat, tip };
});

handle(experiences.getExperience, ({ params }) => experienceOut(orFail(params.id)));

interface Draft {
  id: string;
  experienceId: string;
  date: string;
  slotId: string;
  tickets: { typeId: string; qty: number }[];
  leadGuest: hotels.LeadGuest;
  total: { points: number; inr: number };
  title: string;
}
const drafts = slice<Record<string, Draft>>('experiences.drafts', () => ({}));

function check(e: ExpDef, date: string, slotId: string, tickets: { typeId: string; qty: number }[]) {
  const day = availability(e).find((d) => d.date === date);
  const slot = day?.slots.find((s) => s.id === slotId);
  if (!day || day.closed || !slot) fail(409, 'slot_sold_out', 'That time is not available. Pick another slot.');
  if (slot.soldOut) fail(409, 'slot_sold_out', `${time12(slot.time)} on ${fmtDay(parseDay(date))} just sold out. Pick another time.`);
  const lines = tickets.filter((t) => t.qty > 0).map((t) => {
    const type = e.tickets.find((x) => x[0] === t.typeId);
    if (!type) fail(422, 'no_tickets', 'Unknown ticket type');
    return { type, qty: t.qty };
  });
  const count = lines.reduce((s, l) => s + l.qty, 0);
  if (count === 0) fail(422, 'no_tickets', 'Add at least one ticket');
  if (slot.left !== null && count > slot.left) fail(422, 'too_many_tickets', `Only ${slot.left} places left at ${time12(slot.time)}`);
  const inr = lines.reduce((s, l) => s + l.type[3] * l.qty, 0);
  return { slot, lines, count, total: price(inr) };
}

handle(experiences.createBooking, ({ body }) => {
  const e = orFail(body.experienceId);
  const { total, count } = check(e, body.date, body.slotId, body.tickets);
  const id = newId('xbk');
  const title = `${e.title} · ${count} ${count === 1 ? 'ticket' : 'tickets'}`;
  drafts.update((m) => {
    m[id] = { id, experienceId: e.id, date: body.date, slotId: body.slotId, tickets: body.tickets, leadGuest: body.leadGuest, total, title };
  });
  return { id, title, total, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
});

function isoAt(date: string, hhmm: string, plusMin: number, tz: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const mins = h! * 60 + (m ?? 0) + plusMin;
  const day = addDays(date, Math.floor(mins / 1440));
  const mm = ((mins % 1440) + 1440) % 1440;
  return `${day}T${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}:00${tz}`;
}

onPaid('experience', (refId, intent) => {
  const d = drafts.get()[refId];
  if (!d) fail(409, 'draft_expired', 'Your places were released. Please pick the time again.');
  const e = orFail(d.experienceId);
  const { slot, lines, count } = check(e, d.date, d.slotId, d.tickets);
  const city = CITY[e.city]!;
  const ref = newRef(6);
  const image = img(e, 0, 1200).src;
  const paid = { points: intent.split.points, inr: intent.split.inr };
  const plural = (label: string, n: number) => (n === 1 ? label.toLowerCase() : label === 'Child' ? 'children' : `${label.toLowerCase()}s`);
  const ticketsLabel = lines.map((l) => `${l.qty} ${plural(l.type[1], l.qty)}`).join(', ');
  const trip: Trip = {
    ref,
    type: 'experience',
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    title: e.title,
    subtitle: `${fmtDay(parseDay(d.date))} · ${time12(slot.time)} · ${ticketsLabel}`,
    city: city.name,
    image,
    startAt: isoAt(d.date, slot.time, 0, city.tz),
    endAt: isoAt(d.date, slot.time, e.durationMin, city.tz),
    paid,
    createdAt: nowIso(),
    canCancel: e.freeCancellation,
    canChange: false,
    alerts: [],
    details: {
      type: 'experience',
      experienceId: e.id,
      name: e.title,
      date: d.date,
      slot: time12(slot.time),
      tickets: lines.map((l) => ({ id: l.type[0], label: l.type[1], qty: l.qty })),
      meetingPoint: `${e.meeting.name}, ${e.meeting.address}`,
      voucherCode: `EDGE-${newRef(8)}`,
    },
  };
  addTrip(trip);
  recordOrder({
    id: ref,
    kind: 'experience',
    title: e.title,
    subtitle: `${fmtDayMonth(parseDay(d.date))} · ${time12(slot.time)} · ${count} ${count === 1 ? 'ticket' : 'tickets'}`,
    image,
    status: { code: 'confirmed', label: 'Confirmed', tone: 'success' },
    paid,
    createdAt: nowIso(),
    href: `/trips/${ref}`,
  });
  notify({ kind: 'travel', title: `You’re booked: ${e.title}`, body: `${fmtDay(parseDay(d.date))} at ${time12(slot.time)} · ${e.meeting.name}`, href: `/trips/${ref}`, image });
  drafts.update((m) => {
    delete m[refId];
  });
  return { orderId: ref, href: `/trips/${ref}?new=1`, title: e.title };
});

provide('search.experiences', (q: string): SearchHit[] => {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return EXPERIENCES.filter((e) => {
    const hay = `${e.title} ${e.area} ${CITY[e.city]!.name} ${CATEGORY_LABEL[e.category]}`.toLowerCase();
    return hay.includes(s) || s.split(/\s+/).every((w) => w.length > 2 && hay.includes(w));
  })
    .slice(0, 6)
    .map((e) => ({ id: e.id, type: 'experience' as const, title: e.title, subtitle: `${CITY[e.city]!.name} · ${e.duration} · ${e.score.toFixed(1)}★`, image: img(e, 0, 400).src || null, href: `/travel/experiences/${e.id}`, price: price(e.inr) }));
});
