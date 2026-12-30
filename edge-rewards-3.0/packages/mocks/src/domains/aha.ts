// AHA! mock back end — a scripted stand-in for the real LLM agent.
//
// Each intent builds a `Turn`: a list of events with realistic delays (steps that run and finish, text in
// natural chunks, cards, actions, follow-up chips). Intents read live data from other domains through
// `internal(...)` (wallet, cards, travellers, trips, home feed) and fall back to sensible values when a
// domain is not built yet. The real back end replaces `route()` with the model + tools and keeps the
// same event protocol (see packages/api/src/contract/aha.ts).
//
// Demo hooks: put "#error" in a message to see a failed tool + retry (the retry succeeds).

import { account, aha, flights, home, hotels, trips, wallet, type SearchHit, type Trip } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, fmtTime, inrToPoints, isoDay, pointsToInr } from '@edge/core';
import { fail, handle, handleStream, internal, sleep } from '../runtime';
import { newId, nowIso, slice } from '../slice';
import { providers } from '../providers';
import { A, daysFromNow, isoIn, logo, nextSaturday, paginate, unsplash } from '../util';

type Ev = aha.Event;
type Action = aha.Action;
type Card = aha.Card;
type Topic = aha.Topic;
type Conversation = aha.Conversation;
type Message = aha.Message;

const NEW_TITLE = 'New chat';
const p = (points: number) => ({ points, inr: pointsToInr(points) });
const round100 = (n: number) => Math.round(n / 100) * 100;
const round10 = (n: number) => Math.round(n / 10) * 10;
const enc = encodeURIComponent;

async function safe<T>(fn: () => Promise<T> | T, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

// ───────────────────────── Turn builder ─────────────────────────

interface Beat {
  wait: number;
  ev: Ev;
}

class Turn {
  beats: Beat[] = [];
  finish: 'complete' | 'needs_confirmation' | 'error' = 'complete';
  constructor(
    public title: string,
    public topic: Topic,
  ) {}

  /** A tool call: shows as running, then done with a short result. */
  step(id: string, label: string, ms: number, detail: string, tool: string | null = null) {
    this.beats.push({ wait: 140, ev: { type: 'status', step: { id, label, state: 'running', detail: null, tool, durationMs: null } } });
    this.beats.push({ wait: ms, ev: { type: 'status', step: { id, label, state: 'done', detail, tool, durationMs: ms } } });
    return this;
  }
  failStep(id: string, label: string, ms: number, detail: string, tool: string | null = null) {
    this.beats.push({ wait: 140, ev: { type: 'status', step: { id, label, state: 'running', detail: null, tool, durationMs: null } } });
    this.beats.push({ wait: ms, ev: { type: 'status', step: { id, label, state: 'failed', detail, tool, durationMs: ms } } });
    return this;
  }
  /** Streams text in natural chunks (1–3 words, longer pauses after punctuation). */
  say(text: string) {
    const words = text.match(/\S+\s*/g) ?? [];
    let i = 0;
    let carry = 220; // first token latency
    while (i < words.length) {
      const n = 1 + Math.floor(Math.random() * 3);
      const s = words.slice(i, i + n).join('');
      i += n;
      this.beats.push({ wait: carry + 14 + n * 12 + Math.random() * 22, ev: { type: 'text', delta: s } });
      const end = s.trimEnd();
      carry = /[.!?]$/.test(end) ? 150 : /[,;:]$/.test(end) ? 70 : s.includes('\n') ? 120 : 0;
    }
    return this;
  }
  card(card: Card) {
    this.beats.push({ wait: 360, ev: { type: 'card', card } });
    if (card.actions.some((a) => a.kind === 'confirm' && !a.href)) this.finish = 'needs_confirmation';
    return this;
  }
  actions(actions: Action[]) {
    this.beats.push({ wait: 200, ev: { type: 'actions', actions } });
    if (actions.some((a) => a.kind === 'confirm' && !a.href)) this.finish = 'needs_confirmation';
    return this;
  }
  watch(item: { id: string; title: string; href: string }) {
    this.beats.push({ wait: 260, ev: { type: 'watch', item } });
    return this;
  }
  suggest(list: string[]) {
    this.beats.push({ wait: 220, ev: { type: 'suggestions', suggestions: list.slice(0, 6) } });
    return this;
  }
  error(code: string, message: string, retryable = true) {
    this.beats.push({ wait: 200, ev: { type: 'error', code, message, retryable } });
    this.finish = 'error';
    return this;
  }
}

// Action helpers
const link = (id: string, label: string, href: string, o: { style?: 'primary' | 'secondary' | 'quiet'; icon?: string; prefilled?: string[] } = {}): Action => ({
  kind: 'link',
  id,
  label,
  href,
  style: o.style ?? 'secondary',
  icon: o.icon ?? null,
  prefilled: o.prefilled ?? [],
});
const prompt = (id: string, label: string, text: string, o: { style?: 'primary' | 'secondary' | 'quiet'; icon?: string } = {}): Action => ({
  kind: 'prompt',
  id,
  label,
  prompt: text,
  style: o.style ?? 'quiet',
  icon: o.icon ?? null,
});
const confirm = (
  id: string,
  label: string,
  c: { title: string; body: string; lines: [string, string][]; total?: { points: number; inr: number } | null; cta: string; cancel?: string; note?: string | null; irreversible?: boolean },
  o: { style?: 'primary' | 'secondary' | 'quiet'; icon?: string; href?: string | null } = {},
): Action => ({
  kind: 'confirm',
  id,
  label,
  style: o.style ?? 'secondary',
  icon: o.icon ?? null,
  href: o.href ?? null,
  confirm: {
    title: c.title,
    body: c.body,
    lines: c.lines.map(([label, value]) => ({ label, value })),
    total: c.total ?? null,
    cta: c.cta,
    cancel: c.cancel ?? 'Not now',
    note: c.note ?? null,
    irreversible: c.irreversible ?? false,
  },
});

// ───────────────────────── State ─────────────────────────

interface ConvoState {
  seeded: boolean;
  list: Conversation[];
}
const convos = slice<ConvoState>('aha.conversations', () => ({ seeded: false, list: [] }));
const active = new Set<string>();

const rule = (id: string, group: aha.Rule['group'], title: string, body: string, enabled: boolean, locked = false): aha.Rule => ({ id, group, title, body, enabled, locked });

const settingsSlice = slice<aha.Settings>('aha.settings', () => ({
  permissions: [
    rule('move-cabs', 'travel', 'Move cabs when flights change', 'If a flight is delayed or moved, shift your cab pickup to match and tell you.', true),
    rule('web-checkin', 'travel', 'Web check-in for your flights', 'Check you in when it opens and keep your usual seat.', false),
    rule('fare-alerts', 'travel', 'Watch fares on trips you plan', 'Tell you when fares drop. Never books on its own.', true),
    rule('expiring-points', 'points', 'Use points before they expire', 'Redeem expiring points for your top pick, with a day’s notice.', false),
    rule('subs-with-points', 'bills', 'Renew subscriptions with points', 'Pay renewals from points when you have enough.', false),
  ],
  limits: { perActionPoints: 2000, monthlyPoints: 10000, usedThisMonth: 0 },
  confirmations: [
    rule('transfers', 'safety', 'Transfers to airline and hotel partners', 'They can’t be reversed once sent.', true, true),
    rule('gifts', 'safety', 'Gifts and anything sent to someone else', 'You always check the name and message.', true, true),
    rule('card', 'safety', 'Anything charged to your card', 'On its own, AHA! only ever uses points.', true, true),
    rule('non-refundable', 'safety', 'Bookings that can’t be refunded', 'Ask even when it’s within your limits.', true),
    rule('new-brand', 'safety', 'First time with a new brand', 'Ask before using a brand you haven’t used before.', false),
  ],
  quietHours: { enabled: true, from: '22:00', to: '07:00' },
  memory: {
    enabled: true,
    facts: [
      { id: 'f1', text: 'Home airport is Mumbai (BOM)' },
      { id: 'f2', text: 'Usually travels with Riya' },
      { id: 'f3', text: 'Prefers non-stop flights and aisle seats' },
      { id: 'f4', text: 'Riya’s birthday is on 2 November' },
      { id: 'f5', text: 'Likes sea-view rooms' },
    ],
  },
}));

const allowed = (id: string) => settingsSlice.get().permissions.find((r) => r.id === id)?.enabled ?? false;

interface WatchState {
  items: aha.WatchItem[];
  alerts: aha.WatchAlert[];
}

function watchSeed(): WatchState {
  const flight = daysFromNow(38, 6, 10);
  const statement = daysFromNow(13);
  return {
    items: [
      {
        id: 'w_trip_K4T7QM',
        kind: 'trip',
        title: 'IndiGo 6E 2131',
        subtitle: `Mumbai → Delhi · ${fmtDay(flight)}`,
        rule: 'If it’s delayed, move my cab and tell me',
        logo: logo('indigo'),
        image: null,
        icon: null,
        status: { code: 'on_time', label: 'On time', tone: 'neutral' },
        href: '/trips/K4T7QM',
        since: isoIn(-2, 19, 14),
        paused: false,
      },
      {
        id: 'w_award_sin',
        kind: 'price_alert',
        title: 'Saver seats to Singapore',
        subtitle: 'KrisFlyer · BOM → SIN · Dec',
        rule: 'Tell me when a saver seat opens',
        logo: logo('singapore-airlines'),
        image: null,
        icon: null,
        status: { code: 'watching', label: 'Daily', tone: 'neutral' },
        href: '/miles/krisflyer',
        since: isoIn(-12, 11, 0),
        paused: false,
      },
      {
        id: 'w_renew_netflix',
        kind: 'renewal',
        title: 'Netflix renewal',
        subtitle: `₹649 · ${fmtDay(daysFromNow(5))}`,
        rule: 'Remind me 2 days before',
        logo: logo('netflix'),
        image: null,
        icon: null,
        status: { code: 'soon', label: 'In 5 days', tone: 'brand' },
        href: '/subscriptions/netflix',
        since: isoIn(-40, 10, 0),
        paused: false,
      },
      {
        id: 'w_expiring',
        kind: 'expiring_points',
        title: '2,400 points expiring',
        subtitle: `First 1,400 on ${fmtDay(`${new Date().getFullYear()}-12-31T10:00:00`)}`,
        rule: 'Nudge me 30 days before',
        logo: null,
        image: null,
        icon: 'clock',
        status: { code: 'expiring', label: 'Expiring', tone: 'warning' },
        href: '/points/expiring',
        since: isoIn(-20, 9, 0),
        paused: false,
      },
      {
        id: 'w_bill_burgundy',
        kind: 'bill',
        title: 'Burgundy card bill',
        subtitle: `₹18,420 · due ${fmtDay(statement)}`,
        rule: 'Remind me 3 days before it’s due',
        logo: null,
        image: null,
        icon: 'card',
        status: { code: 'due', label: 'In 13 days', tone: 'neutral' },
        href: '/bills/card',
        since: isoIn(-14, 9, 0),
        paused: false,
      },
    ],
    alerts: [
      {
        id: 'al_netflix',
        watchId: 'w_renew_netflix',
        at: isoIn(0, 2, 30),
        kind: 'needs_you',
        title: 'Netflix renews in 5 days',
        body: '₹649 on your Burgundy card. Pay it with 3,245 points instead?',
        did: [],
        logo: logo('netflix'),
        image: null,
        icon: null,
        href: '/subscriptions/netflix',
        cta: 'Review',
        overnight: true,
      },
      {
        id: 'al_audible',
        watchId: null,
        at: isoIn(-1, 8, 5),
        kind: 'heads_up',
        title: 'Audible unused for 41 days',
        body: 'Pause it and save ₹199 a month.',
        did: [],
        logo: logo('audible'),
        image: null,
        icon: null,
        href: '/subscriptions/audible',
        cta: 'Review',
        overnight: false,
      },
      {
        id: 'al_statement',
        watchId: 'w_bill_burgundy',
        at: isoIn(-6, 9, 0),
        kind: 'heads_up',
        title: 'Your Burgundy statement is out',
        body: `₹18,420 due ${fmtDay(statement)}. Your points can cover up to ₹9,650 of it.`,
        did: [],
        logo: null,
        image: null,
        icon: 'card',
        href: '/bills/card',
        cta: 'Pay with points',
        overnight: false,
      },
      {
        id: 'al_delay',
        watchId: null,
        at: isoIn(-1, 5, 12),
        kind: 'acted',
        title: 'Your flight was 40 min late. I moved your cab to 06:10.',
        body: 'Air India AI 639 to Bengaluru moved to 09:40, so I shifted your Uber pickup from 05:30 to 06:10 and checked your lounge access.',
        did: [
          { at: isoIn(-1, 4, 41), text: 'Saw AI 639 move from 09:00 to 09:40' },
          { at: isoIn(-1, 4, 44), text: 'Moved your Uber pickup from 05:30 to 06:10' },
          { at: isoIn(-1, 4, 46), text: 'Checked your lounge access at T2: still valid' },
          { at: isoIn(-1, 5, 12), text: 'Left you this note for when you woke up' },
        ],
        logo: logo('air-india'),
        image: null,
        icon: null,
        href: null,
        cta: null,
        overnight: true,
      },
      {
        id: 'al_checkin',
        watchId: null,
        at: isoIn(-3, 9, 2),
        kind: 'acted',
        title: 'Checked you in for AI 639',
        body: 'Seat 12A, by the window as you like on short flights. Boarding pass sent by SMS.',
        did: [
          { at: isoIn(-3, 9, 0), text: 'Web check-in opened' },
          { at: isoIn(-3, 9, 1), text: 'Checked in Aarav Kapoor, seat 12A' },
          { at: isoIn(-3, 9, 2), text: 'Sent the boarding pass by SMS' },
        ],
        logo: logo('air-india'),
        image: null,
        icon: null,
        href: null,
        cta: null,
        overnight: false,
      },
    ],
  };
}
const watchSlice = slice<WatchState>('aha.watch', watchSeed);

function addWatch(item: aha.WatchItem) {
  watchSlice.update((w) => {
    const i = w.items.findIndex((x) => x.id === item.id);
    if (i >= 0) w.items[i] = item;
    else w.items.unshift(item);
  });
}

// ───────────────────────── Live data (defensive) ─────────────────────────

const GOA_IMG = unsplash('1614082242765-7c98ca0f3df3', 1000);

interface Live {
  points: number;
  miles: number;
  firstName: string;
}
async function live(): Promise<Live> {
  const w = await safe(() => internal(wallet.getWallet), null);
  const me = await safe(() => internal(account.me), null);
  return { points: w?.points ?? 48250, miles: w?.miles ?? 12400, firstName: me?.firstName ?? 'Aarav' };
}

// ───────────────────────── Intents ─────────────────────────

interface Ctx {
  text: string;
  q: string;
  convo: Conversation;
  lastTopic: Topic | null;
  live: Live;
}

// ── Goa trip ──
// Prices are quoted live from the flights and hotels journeys (`internal(flights.search)`,
// `internal(hotels.getHotel)`), so the plan shows exactly what the hand-off screens will show. The fallbacks
// are the same numbers, used only if one of those domains is unavailable.
const STAYS = {
  cliffside: { id: 'cliffside-resort-vagator', short: 'Cliffside', name: 'Cliffside Resort', area: 'Vagator', rating: 4.7, distance: '4 min walk to Ozran Beach', image: unsplash('1540541338287-41700207dee6', 900), fb: { room: 'Garden Room', perNight: 55667 } },
  seaview: { id: 'seaview-villa-candolim', short: 'Seaview Villa', name: 'Seaview Villa', area: 'Candolim', rating: 4.6, distance: '2 min walk to Candolim Beach', image: unsplash('1613977257363-707ba9348227', 900), fb: { room: 'One-Bedroom Pool Villa', perNight: 41833 } },
  palmgrove: { id: 'palm-grove-retreat-benaulim', short: 'Palm Grove', name: 'Palm Grove Retreat', area: 'Benaulim', rating: 4.4, distance: '8 min walk to Benaulim Beach', image: unsplash('1416331108676-a22ccb276e35', 900), fb: { room: 'Garden Cottage', perNight: 29417 } },
};
type StayKey = keyof typeof STAYS;

function goaDates(nights: number) {
  const out = nextSaturday(14);
  const back = new Date(out);
  back.setDate(back.getDate() + nights);
  return { out, back, o: isoDay(out), b: isoDay(back) };
}
const flightsHref = (o: string, b: string) => `/travel/flights?from=BOM&to=GOI&date=${o}&ret=${b}&pax=2`;
const stayHref = (key: StayKey, o: string, b: string) => `/travel/hotels/${STAYS[key].id}?in=${o}&out=${b}&rooms=1&guests=2`;

interface StayQuote {
  key: StayKey;
  name: string;
  area: string;
  rating: number;
  distance: string;
  image: string;
  room: string;
  board: string;
  breakfast: boolean;
  cancel: string;
  freeCancel: boolean;
  total: number;
}

async function quoteStay(key: StayKey, o: string, b: string, nights: number): Promise<StayQuote> {
  const s = STAYS[key];
  const h = await safe(() => internal(hotels.getHotel, { params: { id: s.id }, query: { in: o, out: b, rooms: 1, guests: 2 } } as never), null);
  if (h) {
    const options = h.rooms.filter((r) => r.fits).flatMap((r) => r.rates.filter((x) => !x.soldOut).map((x) => ({ r, x })));
    const byPrice = (a: (typeof options)[number], c: (typeof options)[number]) => a.x.total.points - c.x.total.points;
    const pick = options.filter((o2) => o2.x.board === 'breakfast' && o2.x.cancellation.free).sort(byPrice)[0] ?? [...options].sort(byPrice)[0];
    if (pick)
      return {
        key,
        name: h.name,
        area: h.area,
        rating: h.rating.score,
        distance: h.distance,
        image: h.images[0]?.src ?? s.image,
        room: pick.r.name,
        board: pick.x.boardLabel,
        breakfast: pick.x.board !== 'room_only',
        cancel: pick.x.cancellation.label,
        freeCancel: pick.x.cancellation.free,
        total: pick.x.total.points,
      };
  }
  return { key, name: s.name, area: s.area, rating: s.rating, distance: s.distance, image: s.image, room: s.fb.room, board: 'Breakfast included', breakfast: true, cancel: 'Free cancellation', freeCancel: true, total: Math.round((s.fb.perNight * nights) / 50) * 50 };
}

interface FlightQuote {
  title: string;
  logo: string;
  lines: string[];
  total: number;
  compared: number;
}

async function quoteFlights(o: string, b: string): Promise<FlightQuote> {
  const q = (from: string, to: string, date: string) => safe(() => internal(flights.search, { query: { from, to, date, adults: 2, children: 0, infants: 0, cabin: 'economy' } } as never), null);
  const [so, sr] = await Promise.all([q('BOM', 'GOI', o), q('GOI', 'BOM', b)]);
  type Offer = NonNullable<typeof so>['offers'][number];
  const pick = (offers: Offer[], want: string) =>
    offers.find((x) => !x.soldOut && x.legs[0]?.flightNo === want) ?? offers.filter((x) => !x.soldOut && x.stops === 0).sort((x, y) => x.total.points - y.total.points)[0];
  const a = so ? pick(so.offers, '6E 5102') : undefined;
  const r = sr ? pick(sr.offers, '6E 5103') : undefined;
  if (a && r) {
    const same = a.airline.code === r.airline.code;
    const leg = (x: Offer) => `${fmtDay(x.departAt)} · ${x.legs[0]!.from.code} ${fmtTime(x.departAt)} → ${x.legs[x.legs.length - 1]!.to.code} ${fmtTime(x.arriveAt)}`;
    return {
      title: same ? `${a.airline.name}, non-stop` : `${a.airline.name} and ${r.airline.name}`,
      logo: a.airline.logo,
      lines: [leg(a), leg(r)],
      total: a.total.points + r.total.points,
      compared: (so?.offers.length ?? 0) + (sr?.offers.length ?? 0),
    };
  }
  const out = new Date(`${o}T07:05:00`);
  const back = new Date(`${b}T09:05:00`);
  return {
    title: 'IndiGo, non-stop',
    logo: logo('indigo'),
    lines: [`${fmtDay(out)} · BOM 07:05 → GOI 08:20`, `${fmtDay(back)} · GOI 09:05 → BOM 10:20`],
    total: 79900,
    compared: 16,
  };
}

/** Points limit the customer gave ("under 40,000 points"), from this message or earlier in the chat. */
function budgetOf(ctx: Ctx): number | null {
  const read = (q: string) => {
    const m = q.toLowerCase().match(/(?:under|below|within|max|up to|budget of)\s*₹?\s*([\d,]+)\s*(k)?/);
    if (!m) return null;
    const n = Number(m[1]!.replace(/,/g, '')) * (m[2] ? 1000 : 1);
    return n >= 1000 ? n : null;
  };
  const now = read(ctx.q);
  if (now) return now;
  for (const m of [...ctx.convo.messages].reverse()) {
    if (m.role !== 'user') continue;
    const t = m.parts.find((x) => x.type === 'text');
    const v = t?.type === 'text' ? read(t.text) : null;
    if (v) return v;
  }
  return null;
}

function goaWatchAction(o: string, b: string, out: Date, back: Date, now: number): Action {
  const below = Math.floor((now * 0.94) / 1000) * 1000;
  return confirm(
    `watch-fares:GOI:${o}:${b}:${below}:${now}`,
    'Watch fares',
    {
      title: 'Watch Goa fares for you?',
      body: `I’ll check every 4 hours and tell you if the flights drop below ${fmtNum(below)} points for two. I won’t book anything.`,
      lines: [
        ['Route', 'Mumbai ⇄ Goa'],
        ['Dates', `${fmtDay(out)} – ${fmtDay(back)}`],
        ['Now', `${fmtNum(now)} pts for 2`],
        ['Tell me below', `${fmtNum(below)} pts`],
      ],
      cta: 'Start watching',
      note: 'Stop any time from AHA! is watching.',
    },
    { style: 'secondary', icon: 'bell' },
  );
}

async function goaPlan(ctx: Ctx, opt: { nights?: number; share?: number; allPoints?: boolean; variant?: 'nights' | 'share' | 'keep' } = {}) {
  const nights = opt.nights ?? 3;
  const stayKey: StayKey = 'cliffside';
  const { out, back, o, b } = goaDates(nights);
  const [fl, st, hs] = await Promise.all([
    quoteFlights(o, b),
    quoteStay(stayKey, o, b, nights),
    safe(() => internal(hotels.search, { query: { city: 'GOI', in: o, out: b, rooms: 1, guests: 2 } } as never), null),
  ]);
  const total = fl.total + st.total;
  const bal = ctx.live.points;
  const budget = opt.allPoints ? null : budgetOf(ctx);
  // With no limit given, keep a little back (same rule as checkout: never drain the balance by default).
  const cap = Math.min(bal, budget ?? (total <= bal * 0.9 ? bal : Math.floor((bal * 0.9) / 10) * 10));
  let usePts = Math.floor(Math.min(total, cap) / 10) * 10;
  if (opt.share !== undefined) usePts = Math.floor((usePts * opt.share) / 10) * 10;
  const inr = pointsToInr(total - usePts);
  const fits = total <= cap;
  const note =
    fits && opt.share === undefined
      ? budget !== null
        ? `${fmtNum(budget - total)} pts under your budget`
        : 'No card needed'
      : budget !== null && usePts >= budget
        ? `Points kept to your ${fmtNum(budget)} limit`
        : `${fmtNum(bal - usePts)} pts left after this`;

  const t = new Turn('Goa trip for two', 'travel');
  if (!opt.variant) {
    t.step('wallet', 'Checking your points', 480, `${fmtNum(bal)} pts available`, 'wallet.get')
      .step('dates', 'Picking dates for a long weekend', 420, `${fmtDay(out)} – ${fmtDay(back)}`, 'calendar.longWeekends')
      .step('flights', `Comparing ${fl.compared} flights on Travel EDGE`, 1050, `${fl.title} non-stop · ${fmtNum(fl.total)} pts for 2`, 'flights.search')
      .step('stays', `Comparing ${hs?.total ?? 6} stays in Goa`, 950, `${st.name} · ${st.rating} ★ · ${st.breakfast ? 'breakfast' : 'room only'}`, 'hotels.search')
      .step('pay', 'Working out the best way to pay', 420, inr > 0 ? `${fmtNum(usePts)} pts + ${fmtINR(inr)}` : 'All on points', 'payments.split');
  } else if (opt.variant === 'nights') {
    t.step('stays', `Repricing ${nights} nights at ${st.name}`, 900, `${fmtNum(st.total)} pts`, 'hotels.quote').step('flights', 'Rechecking the return flight', 600, `${fmtNum(fl.total)} pts for 2`, 'flights.search');
  } else if (opt.variant === 'share') {
    t.step('pay', 'Splitting between points and card', 700, `${fmtNum(usePts)} pts + ${fmtINR(inr)}`, 'payments.split');
  } else {
    t.step('stays', `Holding the plan with ${st.name}`, 500, `${fmtNum(total)} pts in total`, 'hotels.quote');
  }

  if (opt.variant === 'share') {
    t.say(`Here’s the same trip with fewer points. You’d use ${fmtNum(usePts)} points and pay ${fmtINR(inr)} on your Burgundy card, keeping ${fmtNum(bal - usePts)} points. The card part earns 10X.`);
  } else if (fits) {
    t.say(`Here’s a ${nights}-night Goa plan for two that fits in ${fmtNum(total)} points: non-stop flights, and a ${st.room.toLowerCase()} with ${st.breakfast ? 'breakfast' : 'no meals'} at ${st.name}, ${st.area}.`);
  } else if (budget !== null) {
    t.say(
      `A Goa trip for two won’t fit in ${fmtNum(budget)} points: the flights alone are ${fmtNum(fl.total)}. Here’s the best ${nights}-night plan using ${fmtNum(usePts)} points, with ${fmtINR(inr)} on your Burgundy card. The card part earns 10X.`,
    );
  } else {
    t.say(
      `Here’s a ${nights}-night Goa plan for two: non-stop flights and ${st.name}, ${st.area}. It comes to ${fmtNum(total)} points, so I’ve used ${fmtNum(usePts)} of yours, kept ${fmtNum(bal - usePts)} spare and put ${fmtINR(inr)} on your Burgundy card.`,
    );
  }

  t.card({
    type: 'plan',
    id: `plan_goa_${nights}_${usePts}`,
    eyebrow: 'Trip plan',
    title: `Goa for two, ${nights} nights`,
    subtitle: `${fmtDay(out)} – ${fmtDay(back)} · 2 travellers`,
    image: GOA_IMG,
    items: [
      { id: 'flights', kind: 'flight', title: fl.title, lines: fl.lines, logo: fl.logo, image: null, icon: null, price: p(fl.total), amount: null, href: flightsHref(o, b), badge: null },
      {
        id: 'stay',
        kind: 'hotel',
        title: `${st.name}, ${st.area}`,
        lines: [`${nights} nights · ${st.room}`, `${st.breakfast ? 'Breakfast' : 'Room only'} · ${st.rating} ★ · ${st.distance.replace(/ walk to .*$/, '').replace(/^On .*$/, 'on the beach')} to the beach`.replace('on the beach to the beach', 'on the beach')],
        logo: null,
        image: st.image,
        icon: null,
        price: p(st.total),
        amount: null,
        href: stayHref(stayKey, o, b),
        badge: null,
      },
    ],
    total: p(total),
    budget,
    pay: { points: usePts, inr, balanceAfter: bal - usePts, note },
    highlights: ['Zero convenience fee on Travel EDGE', ...(st.freeCancel ? [st.cancel.replace(/^Free cancellation/, 'Free cancellation on the stay')] : []), inr > 0 ? 'The card part earns 10X points' : 'Pay part by card and earn 10X on it'],
    actions: [
      link('book-flights', 'Book flights', flightsHref(o, b), { style: 'primary', icon: 'plane', prefilled: ['Dates', '2 travellers', 'Mumbai → Goa'] }),
      link('see-stay', 'See the stay', stayHref(stayKey, o, b), { icon: 'hotel', prefilled: ['Dates', '2 guests'] }),
      goaWatchAction(o, b, out, back, fl.total),
    ],
  });
  t.say('Nothing is booked yet. Start with the flights: your dates and travellers are filled in, and you’ll see the live price before you pay.');
  t.suggest(
    opt.variant === 'nights'
      ? ['Find a cheaper stay', 'Back to 3 nights', 'Use fewer points']
      : opt.variant === 'share'
        ? ['Use all my points', 'Find a cheaper stay', 'Make it 4 nights']
        : ['Find a cheaper stay', 'Make it 4 nights', 'Use fewer points', 'What’s the best use of my points?'],
  );
  return t;
}

async function goaStays(ctx: Ctx) {
  const nights = 3;
  const { o, b } = goaDates(nights);
  const keys: StayKey[] = ['cliffside', 'seaview', 'palmgrove'];
  const [fl, ...stays] = await Promise.all([quoteFlights(o, b), ...keys.map((k) => quoteStay(k, o, b, nights))]);
  const [cliff, sea, palm] = stays as [StayQuote, StayQuote, StayQuote];
  const bal = ctx.live.points;
  const cap = Math.min(bal, budgetOf(ctx) ?? bal);
  const card = (s: StayQuote) => pointsToInr(Math.max(0, fl.total + s.total - Math.min(cap, fl.total + s.total)));
  const short = (d: string) => d.replace(/ to .*$/, '').replace(/^On /, 'On the ');
  const t = new Turn('Goa trip for two', 'travel');
  t.step('stays', 'Looking for cheaper stays near the beach', 1200, `${stays.length} good options`, 'hotels.search').step('reviews', 'Reading recent reviews', 700, 'All rated 4.4 ★ or more', 'hotels.reviews');
  t.say(
    `Two good options for less. ${sea.name} in ${sea.area} saves ${fmtNum(cliff.total - sea.total)} points and keeps breakfast and free cancellation. ${palm.name} in ${palm.area} is the cheapest, ${fmtNum(cliff.total - palm.total)} points less than ${cliff.name}.`,
  );
  t.card({
    type: 'comparison',
    id: 'cmp_goa_stays',
    eyebrow: 'Compare stays',
    title: 'Three stays in Goa',
    subtitle: `3 nights for 2 · flights ${fmtNum(fl.total)} pts on top`,
    columns: stays.map((s) => ({
      id: s.key,
      title: STAYS[s.key].short,
      subtitle: s.area,
      logo: null,
      image: s.image,
      icon: null,
      recommended: s.key === 'seaview',
      note: s.key === 'cliffside' ? 'In your plan now' : `${fmtNum(cliff.total - s.total)} pts less than Cliffside`,
      href: stayHref(s.key, o, b),
      cta: 'See stay',
    })),
    rows: [
      { label: 'Stay total', values: stays.map((s) => `${fmtNum(s.total)} pts`) },
      { label: 'Rating', values: stays.map((s) => `${s.rating} ★`) },
      { label: 'Breakfast', values: stays.map((s) => (s.breakfast ? 'Included' : 'Not included')) },
      { label: 'Cancellation', values: stays.map((s) => (s.freeCancel ? 'Free' : 'Paid')) },
      { label: 'Beach', values: stays.map((s) => short(s.distance)) },
      { label: 'On card', values: stays.map((s) => fmtINR(card(s))) },
    ],
    footnote: `“On card” uses ${fmtNum(cap)} of your points for each trip. Prices were checked just now.`,
    actions: [link('see-goa-stays', 'See all stays in Goa', `/travel/hotels?city=GOI&in=${o}&out=${b}&rooms=1&guests=2`, { style: 'primary', icon: 'hotel', prefilled: ['Dates', '2 guests'] })],
  });
  t.suggest(['Keep Cliffside', 'Make it 4 nights', 'Use fewer points']);
  return t;
}

// ── Best use of points ──
async function bestUse(ctx: Ctx) {
  const { points, miles } = ctx.live;
  const t = new Turn('Best use of my points', 'points');
  t.step('wallet', 'Reading your balances', 600, `${fmtNum(points)} pts · ${fmtNum(miles)} EDGE Miles`, 'wallet.get')
    .step('catalog', 'Comparing 6 ways to redeem', 1150, 'Travel, transfers, gift cards, bills, store', 'rewards.catalog')
    .step('awards', 'Checking partner award prices', 1000, 'KrisFlyer saver to Singapore: 19,500 miles', 'partners.awards');
  t.say(
    `Short answer: your EDGE Miles go furthest. Moved to KrisFlyer, 10,000 of them cover a saver seat to Singapore worth about ₹18,000. For your ${fmtNum(points)} points, Travel EDGE gives the most, because you skip the convenience fee and earn 10X on any card part.`,
  );
  t.card({
    type: 'options',
    id: 'opt_best_use',
    eyebrow: 'Best use',
    title: 'Where your points and miles go furthest',
    subtitle: `${fmtNum(points)} pts (worth ${fmtINR(pointsToInr(points))}) · ${fmtNum(miles)} EDGE Miles`,
    metric: 'Value of each point or mile',
    options: [
      { id: 'krisflyer', rank: 1, title: 'EDGE Miles to KrisFlyer', subtitle: `${fmtNum(miles)} EDGE Miles → ${fmtNum(miles * 2)} KrisFlyer miles`, logo: logo('singapore-airlines'), image: null, icon: null, value: '₹1.80 / mile', score: 1, note: 'Needs some date flexibility.', tone: 'brand', badge: { label: 'Best value', tone: 'brand' }, price: null, href: '/miles/krisflyer' },
      { id: 'travel', rank: 2, title: 'Flights and stays on Travel EDGE', subtitle: 'Zero convenience fee, 10X on the card part', logo: null, image: null, icon: 'plane', value: '₹0.24 / pt', score: 0.34, note: 'Works with points + card.', tone: 'neutral', badge: null, price: null, href: '/travel' },
      { id: 'vouchers', rank: 3, title: 'Gift cards', subtitle: 'Flipkart, Croma, bigbasket and 200+ brands', logo: null, image: null, icon: 'gift', value: '₹0.20 / pt', score: 0.28, note: 'Instant. Good for gifts.', tone: 'neutral', badge: null, price: null, href: '/vouchers' },
      { id: 'bill', rank: 4, title: 'Pay your card bill', subtitle: 'Burgundy •••• 4521', logo: null, image: null, icon: 'card', value: '₹0.20 / pt', score: 0.28, note: 'Simple, but no upside.', tone: 'neutral', badge: null, price: null, href: '/bills/card' },
    ],
    actions: [
      link('go-krisflyer', 'Transfer to KrisFlyer', '/miles/krisflyer', { style: 'primary', icon: 'transfer' }),
      prompt('plan-goa', 'Plan a Goa trip instead', 'Plan a Goa trip for two under 40,000 points', { style: 'secondary', icon: 'plane' }),
    ],
  });
  t.suggest(['Transfer to KrisFlyer', 'Plan a Goa trip for two', 'Which points expire soon?']);
  return t;
}

// ── KrisFlyer transfer ──
async function krisflyer(ctx: Ctx) {
  const { miles } = ctx.live;
  const mems = await safe(() => internal(account.listMemberships), []);
  const kf = mems.find((m) => m.partnerId === 'krisflyer');
  const t = new Turn('Transfer to KrisFlyer', 'transfer');
  t.step('link', 'Checking your KrisFlyer account', 700, kf ? `Linked · ${kf.memberNumber} · ${kf.nameOnAccount}` : 'Not linked yet', 'account.memberships');
  if (!kf) {
    t.say('Your KrisFlyer account isn’t linked yet. Link it once and I can move miles in a couple of taps.');
    t.actions([link('link-kf', 'Link KrisFlyer', '/miles/krisflyer/link', { style: 'primary', icon: 'transfer' })]);
    t.suggest(['Best use of my points']);
    return t;
  }
  t.step('miles', 'Reading your EDGE Miles', 500, `${fmtNum(miles)} EDGE Miles`, 'wallet.get').step('awards', 'Checking KrisFlyer award prices', 1100, 'Mumbai → Singapore saver: 19,500 miles', 'partners.awards');
  const amount = Math.min(10000, miles);
  t.say(`You can move EDGE Miles to KrisFlyer at 1 : 2. Moving ${fmtNum(amount)} gets you ${fmtNum(amount * 2)} KrisFlyer miles, enough for a saver seat from Mumbai to Singapore (19,500 miles plus taxes).`);
  t.card({
    type: 'comparison',
    id: 'cmp_krisflyer',
    eyebrow: 'Transfer to KrisFlyer',
    title: 'How much to move',
    subtitle: `KrisFlyer ${kf.memberNumber} · 1 EDGE Mile = 2 KrisFlyer miles`,
    columns: [
      { id: 'saver', title: `${fmtNum(amount)} EDGE Miles`, subtitle: 'Enough for a saver seat', logo: null, image: null, icon: null, recommended: true, note: null, href: `/miles/krisflyer?miles=${amount}`, cta: `Move ${fmtNum(amount)}` },
      { id: 'all', title: `All ${fmtNum(miles)}`, subtitle: 'Everything you have', logo: null, image: null, icon: null, recommended: false, note: null, href: `/miles/krisflyer?miles=${miles}`, cta: 'Move all' },
    ],
    rows: [
      { label: 'KrisFlyer miles', values: [fmtNum(amount * 2), fmtNum(miles * 2)] },
      { label: 'Covers', values: ['Saver seat BOM → SIN', `Saver seat + ${fmtNum(miles * 2 - 19500)} spare`] },
      { label: 'EDGE Miles left', values: [fmtNum(miles - amount), '0'] },
      { label: 'Arrives', values: ['Within 48 hours', 'Within 48 hours'] },
    ],
    footnote: 'Transfers can’t be reversed. KrisFlyer miles stay valid for 3 years.',
    actions: [
      confirm(
        'transfer-krisflyer',
        `Transfer ${fmtNum(amount)} EDGE Miles`,
        {
          title: `Move ${fmtNum(amount)} EDGE Miles to KrisFlyer?`,
          body: 'You’ll confirm with an OTP on the next screen. I’ve filled in the amount and your account.',
          lines: [
            ['From', `${fmtNum(amount)} EDGE Miles`],
            ['To', `${fmtNum(amount * 2)} KrisFlyer miles`],
            ['Account', `KrisFlyer ${kf.memberNumber} · ${kf.nameOnAccount}`],
            ['Arrives', 'Within 48 hours'],
          ],
          cta: 'Continue to transfer',
          note: 'Transfers to partners always need your OK, whatever your limits.',
          irreversible: true,
        },
        { style: 'primary', icon: 'transfer', href: `/miles/krisflyer?miles=${amount}` },
      ),
      link('all-partners', 'See all partners', '/miles', { icon: 'transfer' }),
    ],
  });
  t.say('Transfers can’t be undone, so I’ll always ask first.');
  t.suggest(['What’s the best use of my points?', 'Plan a Goa trip for two', 'What am I paying for every month?']);
  return t;
}

// ── Card bill with points ──
async function cardBill(ctx: Ctx) {
  const cards = await safe(() => internal(account.listCards), []);
  const credit = cards.filter((c) => c.bill);
  const card = (/atlas/.test(ctx.q) ? credit.find((c) => c.art === 'atlas') : null) ?? credit.find((c) => c.isPrimary) ?? credit[0];
  const bal = ctx.live.points;
  const worth = pointsToInr(bal);
  const t = new Turn('Card bill with points', 'bills');
  if (!card?.bill) {
    t.step('bills', 'Fetching your Axis card bills', 800, 'No bill due right now', 'cards.bills');
    t.say('You don’t have a credit card bill due right now. I’ll let you know when your next statement is out.');
    t.suggest(['What’s the best use of my points?']);
    return t;
  }
  const { totalDueInr: T, minDueInr: M, dueOn } = card.bill;
  const short = card.name.replace('Axis Bank ', '').replace(' Credit Card', '');
  const due = fmtDay(`${dueOn}T10:00:00`);
  t.step('bills', 'Fetching your Axis card bills', 820, `${short} •••• ${card.last4} · ${fmtINR(T)} due ${due}`, 'cards.bills').step('wallet', 'Checking your points', 480, `${fmtNum(bal)} pts = ${fmtINR(worth)}`, 'wallet.get');

  type Col = { id: string; title: string; sub: string; inr: number; rec: boolean };
  const cols: Col[] = [{ id: 'min', title: `Pay ${fmtINR(M)}`, sub: 'Minimum due', inr: M, rec: false }];
  if (worth >= T) cols.push({ id: 'full', title: `Pay ${fmtINR(T)}`, sub: 'Bill cleared', inr: T, rec: true });
  else {
    const mid = Math.max(M, Math.min(T, Math.floor((worth * 0.52) / 1000) * 1000));
    if (mid > M && mid < worth) cols.push({ id: 'part', title: `Pay ${fmtINR(mid)}`, sub: `Keeps ${fmtNum(bal - Math.min(bal, inrToPoints(mid)))}`, inr: mid, rec: true });
    cols.push({ id: 'all', title: `Pay ${fmtINR(worth)}`, sub: 'All points', inr: worth, rec: !cols.some((c) => c.rec) });
  }
  const pts = (inr: number) => Math.min(bal, inrToPoints(inr));
  const rec = cols.find((c) => c.rec)!;
  t.step('split', 'Working out a smart split', 560, `Pay ${fmtINR(rec.inr)}, keep ${fmtNum(bal - pts(rec.inr))} pts`, 'payments.split');

  t.say(
    worth >= T
      ? `Your ${short} card bill is ${fmtINR(T)}, due ${due}. Your points can clear all of it with ${fmtNum(pts(T))} points, leaving you ${fmtNum(bal - pts(T))}.`
      : `Your ${short} card bill is ${fmtINR(T)}, due ${due}. Your ${fmtNum(bal)} points are worth ${fmtINR(worth)}, so they can cover about half. I’d pay ${fmtINR(rec.inr)} with ${fmtNum(pts(rec.inr))} points and keep ${fmtNum(bal - pts(rec.inr))} for a weekend away.`,
  );
  const href = (inr: number) => `/bills/card?card=${card.id}&amount=${inr}`;
  t.card({
    type: 'comparison',
    id: `cmp_bill_${card.id}`,
    eyebrow: 'Pay by points',
    title: `${short} card •••• ${card.last4}`,
    subtitle: `${fmtINR(T)} due ${due} · minimum ${fmtINR(M)}`,
    columns: cols.map((c) => ({ id: c.id, title: c.title, subtitle: c.sub, logo: null, image: null, icon: null, recommended: c.rec, note: null, href: href(c.inr), cta: 'Choose' })),
    rows: [
      { label: 'Points used', values: cols.map((c) => fmtNum(pts(c.inr))) },
      { label: 'Still to pay', values: cols.map((c) => fmtINR(Math.max(0, T - c.inr))) },
      { label: 'Points left', values: cols.map((c) => fmtNum(bal - pts(c.inr))) },
    ],
    footnote: 'Points reach your card account within 2 working days. Pay the rest from your bank as usual.',
    actions: [
      link('pay-bill', `Pay ${fmtINR(rec.inr)} with points`, href(rec.inr), { style: 'primary', icon: 'card', prefilled: [`${short} •••• ${card.last4}`, fmtINR(rec.inr)] }),
      link('pay-bill-other', 'Choose another amount', `/bills/card?card=${card.id}`, { icon: 'card' }),
    ],
  });
  t.say('You’ll check the amount and confirm on the next screen.');
  const other = credit.find((c) => c.id !== card.id);
  t.suggest([other ? `Pay my ${other.name.replace('Axis Bank ', '').replace(' Credit Card', '')} card bill` : '', 'What’s the best use of my points?', 'Which points expire soon?'].filter(Boolean));
  return t;
}

// ── Gift ──
const GIFT_BRANDS = {
  flipkart: { name: 'Flipkart', logo: A('vouchers/flipkart.png'), line: 'Shops almost everything · instant' },
  croma: { name: 'Croma', logo: A('vouchers/croma.png'), line: 'Electronics · online and in-store' },
  'barbeque-nation': { name: 'Barbeque Nation', logo: A('vouchers/barbeque_nation.png'), line: 'Dinner for two · in-store' },
  bigbasket: { name: 'bigbasket', logo: A('vouchers/bigbasket.png'), line: 'Groceries · instant' },
};
type BrandKey = keyof typeof GIFT_BRANDS;

function nextBirthday(dob: string) {
  const [, mm, dd] = dob.split('-').map(Number) as [number, number, number];
  const now = new Date();
  const d = new Date(now.getFullYear(), mm - 1, dd, 9, 0, 0);
  if (d.getTime() < now.getTime()) d.setFullYear(d.getFullYear() + 1);
  return d;
}

async function giftContext(ctx: Ctx) {
  const travellers = await safe(() => internal(account.listTravellers), []);
  const named = ctx.q.match(/\b(?:to|for)\s+([a-z]+)/)?.[1];
  const who = travellers.find((x) => !x.isSelf && named && x.firstName.toLowerCase() === named) ?? travellers.find((x) => x.firstName.toLowerCase() === 'riya') ?? null;
  const first = who?.firstName ?? (named ? named[0]!.toUpperCase() + named.slice(1) : 'Riya');
  const full = who ? `${who.firstName} ${who.lastName}` : first;
  const amt = Number(ctx.q.match(/₹\s?([\d,]{3,})/)?.[1]?.replace(/,/g, '') ?? ctx.q.match(/\b(\d{1,2},?\d{3})\b/)?.[1]?.replace(/,/g, '') ?? 2000);
  const amount = Math.min(10000, Math.max(250, Math.round(amt / 50) * 50));
  const today = /today|now|right away|asap/.test(ctx.q);
  const birthday = who ? nextBirthday(who.dob) : null;
  const when = today || !birthday ? new Date() : birthday;
  return { who, first, full, amount, today, birthday, when };
}

async function gift(ctx: Ctx) {
  const g = await giftContext(ctx);
  const brandKey = ((Object.keys(GIFT_BRANDS) as BrandKey[]).find((k) => ctx.q.includes(k.split('-')[0]!)) ?? 'flipkart') as BrandKey;
  const brand = GIFT_BRANDS[brandKey];
  const pts = inrToPoints(g.amount);
  const bal = ctx.live.points;
  const t = new Turn(`Gift for ${g.first}`, 'gifts');
  t.step('who', `Finding ${g.first}`, 650, g.who ? `${g.full} · in your saved travellers` : `${g.first} · new recipient`, 'account.travellers');
  if (g.birthday && !g.today) t.step('date', 'Checking the date', 450, `Birthday on ${fmtDay(g.birthday)}`, 'calendar.events');
  t.step('brand', 'Picking a gift card she’ll use', 900, `${brand.name} · instant · valid 12 months`, 'vouchers.search').step('wallet', 'Checking your points', 420, `${fmtNum(pts)} pts · ${fmtNum(bal - pts)} left after`, 'wallet.get');

  const whenText = g.today ? 'today, within minutes' : `${fmtDay(g.when)} at 9:00 am`;
  if (/myntra|amazon|nykaa/.test(ctx.q)) t.say(`${ctx.q.match(/myntra|amazon|nykaa/)![0].replace(/^./, (c) => c.toUpperCase())} gift cards aren’t on EDGE yet, so here’s the closest match. `);
  t.say(
    g.birthday && !g.today
      ? `${g.first}’s birthday is ${fmtDay(g.birthday)}. A ${fmtINR(g.amount)} ${brand.name} gift card costs ${fmtNum(pts)} points, and I can schedule it to reach her at 9 am that day.`
      : `A ${fmtINR(g.amount)} ${brand.name} gift card costs ${fmtNum(pts)} points. It reaches ${g.first} ${whenText}.`,
  );
  const date = isoDay(g.when);
  const msg = `Happy birthday, ${g.first}! Love, ${ctx.live.firstName}`;
  const href = `/vouchers/${brandKey}/gift?amt=${g.amount}&to=${enc(g.full)}&date=${date}&message=${enc(msg)}`;
  t.card({
    type: 'plan',
    id: `plan_gift_${brandKey}_${g.amount}_${date}`,
    eyebrow: 'Gift plan',
    title: g.birthday && !g.today ? `Birthday gift for ${g.first}` : `Gift for ${g.first}`,
    subtitle: `${brand.name} e-gift card · arrives ${whenText}`,
    image: null,
    items: [
      { id: 'card', kind: 'voucher', title: `${brand.name} gift card`, lines: [`${fmtINR(g.amount)} · e-gift card`, 'Valid for 12 months'], logo: brand.logo, image: null, icon: null, price: p(pts), amount: null, href: `/vouchers/${brandKey}`, badge: null },
      { id: 'to', kind: 'delivery', title: `To ${g.full}`, lines: ['By SMS and email', g.today ? 'Sent today' : `${fmtDay(g.when)} at 9:00 am`], logo: null, image: null, icon: 'calendar', price: null, amount: null, href: null, badge: null },
      { id: 'msg', kind: 'note', title: 'Your message', lines: [`“${msg}”`], logo: null, image: null, icon: 'message', price: null, amount: null, href: null, badge: null },
    ],
    total: p(pts),
    budget: null,
    pay: { points: Math.min(pts, bal), inr: pointsToInr(Math.max(0, pts - bal)), balanceAfter: Math.max(0, bal - pts), note: null },
    highlights: ['Change or cancel until it’s sent', 'Works with any Flipkart offer'.replace('Flipkart', brand.name)],
    actions: [
      link('send-gift', `Send ${brand.name} gift`, href, { style: 'primary', icon: 'gift', prefilled: [`${fmtINR(g.amount)} ${brand.name} gift card`] }),
      prompt('other-brands', 'Try another brand', `Show other gift cards for ${g.first}`, { style: 'secondary', icon: 'gift' }),
    ],
  });
  t.say(`On the next screen the amount is set. Add ${g.first}’s mobile or email${g.today ? '' : `, choose ${fmtDay(g.when)} as the send date`}, and pay. Gifts always need your OK.`);
  t.suggest([`Show other gift cards for ${g.first}`, g.today ? `Send it on her birthday` : 'Send it today', `Make it ${fmtINR(g.amount + 1000)}`]);
  return t;
}

async function giftBrands(ctx: Ctx) {
  const g = await giftContext(ctx);
  const pts = inrToPoints(g.amount);
  const date = isoDay(g.when);
  const t = new Turn(`Gift for ${g.first}`, 'gifts');
  t.step('brands', 'Finding gift cards that work for birthdays', 950, '4 good matches', 'vouchers.search');
  t.say(`Here are four ${g.first} can use. Each is ${fmtNum(pts)} points for ${fmtINR(g.amount)}${g.birthday && !g.today ? ' and can be scheduled for her birthday' : ''}.`);
  const keys = Object.keys(GIFT_BRANDS) as BrandKey[];
  t.card({
    type: 'options',
    id: `opt_gift_brands_${g.amount}`,
    eyebrow: 'Gift cards',
    title: `Gift cards ${g.first} might like`,
    subtitle: `${fmtINR(g.amount)} each · ${fmtNum(pts)} pts`,
    metric: 'Cost',
    options: keys.map((k, i) => ({
      id: k,
      rank: i + 1,
      title: GIFT_BRANDS[k].name,
      subtitle: GIFT_BRANDS[k].line,
      logo: GIFT_BRANDS[k].logo,
      image: null,
      icon: null,
      value: `${fmtNum(pts)} pts`,
      score: null,
      note: k === 'flipkart' ? 'Most popular for birthdays' : null,
      tone: 'neutral' as const,
      badge: k === 'flipkart' ? { label: 'Popular', tone: 'brand' as const } : null,
      price: p(pts),
      href: `/vouchers/${k}/gift?amt=${g.amount}&to=${enc(g.full)}&date=${date}`,
    })),
    actions: [link('all-vouchers', 'See all gift cards', '/vouchers', { icon: 'gift' })],
  });
  t.suggest([`Gift ${fmtINR(g.amount)} to ${g.first} on Flipkart`, 'Send it today', 'What’s the best use of my points?']);
  return t;
}

// ── Subscriptions ──
type SubFeed = { monthlyInr: number; items: { id: string; name: string; logo: string; amountInr: number; renewsOn: string; href: string }[]; insight: { text: string; href: string } | null };

async function subsFeed(): Promise<SubFeed> {
  const feed = await safe(() => internal(home.homeFeed), null);
  return (
    feed?.subscriptions ?? {
      monthlyInr: 1241,
      items: [
        { id: 'netflix', name: 'Netflix', logo: logo('netflix'), amountInr: 649, renewsOn: isoDay(daysFromNow(5)), href: '/subscriptions/netflix' },
        { id: 'audible', name: 'Audible', logo: logo('audible'), amountInr: 199, renewsOn: isoDay(daysFromNow(15)), href: '/subscriptions/audible' },
      ],
      insight: { text: "You haven't opened Audible in 41 days. Pause it and save ₹199 a month?", href: '/subscriptions/audible' },
    }
  );
}

function renewalsAction(next: SubFeed['items'][number] | undefined, count: number): Action {
  return confirm(
    'remind-renewals',
    'Remind me before renewals',
    {
      title: 'Remind you before renewals?',
      body: 'I’ll message you 2 days before each subscription renews, with the amount and the option to pay with points.',
      lines: [['Subscriptions', String(count)], ...(next ? ([['First reminder', `${next.name} · ${fmtDay(daysFromNow(Math.max(0, Math.round((new Date(`${next.renewsOn}T10:00:00`).getTime() - Date.now()) / 864e5) - 2)))}`]] as [string, string][]) : [])],
      cta: 'Turn on reminders',
      note: 'Reminders only. Nothing is paid or cancelled.',
    },
    { style: 'quiet', icon: 'bell' },
  );
}

async function subscriptionsAudit(_ctx: Ctx) {
  const s = await subsFeed();
  const items = [...s.items].sort((a, b) => b.amountInr - a.amountInr);
  const max = Math.max(...items.map((i) => i.amountInr), 1);
  const flagged = s.insight ? items.find((i) => s.insight!.text.includes(i.name)) : undefined;
  const unused = s.insight?.text.match(/(\d+)\s+days/)?.[1];
  const t = new Turn('What I pay for every month', 'subscriptions');
  t.step('scan', 'Scanning 3 months of card spends', 1200, `Found ${items.length} subscriptions`, 'cards.transactions')
    .step('sum', 'Adding up what you pay', 450, `${fmtINR(s.monthlyInr)} a month`, 'subscriptions.list')
    .step('usage', 'Checking how much you use them', 800, flagged ? `${flagged.name} unused for ${unused ?? 'a while'} days` : 'All in regular use', 'subscriptions.usage');
  t.say(
    `You pay ${fmtINR(s.monthlyInr)} a month for ${items.length} subscriptions, about ${fmtINR(Math.round((s.monthlyInr * 12) / 100) * 100)} a year.${flagged ? ` One stands out: you haven’t opened ${flagged.name} in ${unused ?? 'a long time'} days.` : ''}`,
  );
  t.card({
    type: 'options',
    id: 'opt_subs',
    eyebrow: 'Subscriptions',
    title: 'What you pay every month',
    subtitle: `${fmtINR(s.monthlyInr)} a month · ${fmtINR(s.monthlyInr * 12)} a year`,
    metric: 'A month',
    options: items.map((i, k) => ({
      id: i.id,
      rank: k + 1,
      title: i.name,
      subtitle: `Renews ${fmtDay(`${i.renewsOn}T10:00:00`)}`,
      logo: i.logo,
      image: null,
      icon: null,
      value: fmtINR(i.amountInr),
      score: i.amountInr / max,
      note: i === flagged ? `Unused for ${unused ?? 'many'} days. Pause and save ${fmtINR(i.amountInr)} a month.` : `or ${fmtNum(inrToPoints(i.amountInr))} pts`,
      tone: i === flagged ? ('warning' as const) : ('neutral' as const),
      badge: i === flagged ? { label: 'Unused', tone: 'warning' as const } : null,
      price: null,
      href: i.href,
    })),
    actions: [
      ...(flagged ? [link(`review-${flagged.id}`, `Review ${flagged.name}`, flagged.href, { style: 'primary', icon: 'repeat' })] : []),
      link('all-subs', 'All subscriptions', '/subscriptions', { style: flagged ? 'secondary' : 'primary', icon: 'repeat' }),
      renewalsAction(items.slice().sort((a, b) => a.renewsOn.localeCompare(b.renewsOn))[0], items.length),
    ],
  });
  t.suggest([`Pay ${items[0]?.name ?? 'Netflix'} with points`, 'Remind me before renewals', 'What’s the best use of my points?']);
  return t;
}

async function subPayWithPoints(ctx: Ctx) {
  const s = await subsFeed();
  const sub = s.items.find((i) => ctx.q.includes(i.name.toLowerCase())) ?? s.items[0]!;
  const pts = inrToPoints(sub.amountInr);
  const t = new Turn('What I pay for every month', 'subscriptions');
  t.step('sub', `Checking your ${sub.name} plan`, 650, `${fmtINR(sub.amountInr)} · renews ${fmtDay(`${sub.renewsOn}T10:00:00`)}`, 'subscriptions.get').step('wallet', 'Checking your points', 380, `${fmtNum(ctx.live.points)} pts available`, 'wallet.get');
  const auto = allowed('subs-with-points');
  t.say(
    `${sub.name} renews ${fmtDay(`${sub.renewsOn}T10:00:00`)} for ${fmtINR(sub.amountInr)}, which is ${fmtNum(pts)} points. Turn on Pay with points and it renews from your points each month. ${auto ? 'You’ve allowed me to handle renewals, so I’ll take care of it.' : 'I’ll still ask before each renewal unless you allow it in Settings.'}`,
  );
  t.actions([link(`sub-${sub.id}`, `Turn on for ${sub.name}`, sub.href, { style: 'primary', icon: 'repeat', prefilled: ['Pay with points'] }), link('aha-settings', 'AHA! settings', '/aha/settings', { style: 'quiet', icon: 'settings' })]);
  t.suggest(['What am I paying for every month?', 'Remind me before renewals', 'What’s the best use of my points?']);
  return t;
}

async function remindRenewals(_ctx: Ctx) {
  const s = await subsFeed();
  const t = new Turn('What I pay for every month', 'subscriptions');
  t.say(`Sure. I’ll remind you 2 days before each of your ${s.items.length} subscriptions renews. Turn it on?`);
  t.actions([renewalsAction(s.items.slice().sort((a, b) => a.renewsOn.localeCompare(b.renewsOn))[0], s.items.length)]);
  return t;
}

// ── Expiring points ──
async function expiring(ctx: Ctx) {
  const exp = await safe(() => internal(wallet.expiring), null);
  const total = exp?.total ?? 2400;
  const batches = exp?.batches ?? [{ points: 1400, on: `${new Date().getFullYear()}-12-31` }];
  const sugg = exp?.suggestions ?? [];
  const first = batches[0]!;
  const day = (d: string) => fmtDay(`${d}T10:00:00`);
  const t = new Turn('Points expiring soon', 'points');
  t.step('expiry', 'Checking expiry dates', 650, `${fmtNum(total)} pts expire by ${day(batches[batches.length - 1]!.on)}`, 'wallet.expiring').step('match', `Finding things that fit ${fmtNum(total)} points`, 1000, `${sugg.length || 3} good matches`, 'catalog.search');
  t.say(
    `${fmtNum(total)} points expire soon: ${batches.map((b) => `${fmtNum(b.points)} on ${day(b.on)}`).join(' and ')}. That’s ${fmtINR(pointsToInr(total))}${sugg[0] ? `, enough for a ${sugg[0].title.replace(' e-voucher', '')} voucher with points to spare` : ''}.`,
  );
  const remindOn = new Date(`${first.on}T10:00:00`);
  remindOn.setDate(remindOn.getDate() - 7);
  const pick = sugg.find((s) => s.price.points <= first.points) ?? sugg[0];
  t.card({
    type: 'options',
    id: 'opt_expiring',
    eyebrow: 'Expiring points',
    title: 'Use them before they lapse',
    subtitle: `${fmtNum(total)} pts · first ${fmtNum(first.points)} on ${day(first.on)}`,
    metric: 'Cost',
    options: sugg.map((s, i) => {
      const left = total - s.price.points;
      return {
        id: s.id,
        rank: i + 1,
        title: s.title,
        subtitle: s.subtitle,
        logo: s.image,
        image: null,
        icon: null,
        value: `${fmtNum(s.price.points)} pts`,
        score: Math.min(1, total / s.price.points),
        note: left >= 0 ? `Fits · ${fmtNum(left)} pts to spare` : `Uses them all + ${fmtNum(-left)} more pts`,
        tone: 'neutral' as const,
        badge: i === 0 ? { label: 'Fits', tone: 'brand' as const } : null,
        price: s.price,
        href: s.href,
      };
    }),
    actions: [
      link('see-expiring', 'See expiring points', '/points/expiring', { style: 'primary', icon: 'clock' }),
      ...(pick
        ? [
            confirm(
              'auto-expiring',
              'Use them for me',
              {
                title: 'Use expiring points for you?',
                body: `On ${fmtDay(remindOn)}, if the ${fmtNum(first.points)} points are still unused, I’ll redeem them for a ${pick.title} and send it to you. I’ll message you the day before so you can stop it.`,
                lines: [
                  ['Points', `${fmtNum(first.points)} expiring ${day(first.on)}`],
                  ['Redeem for', `${pick.title} (${fmtNum(pick.price.points)} pts)`],
                  ['When', fmtDay(remindOn)],
                ],
                total: pick.price,
                cta: 'Yes, do this',
                note: `Within your ${fmtNum(settingsSlice.get().limits.perActionPoints)}-point auto limit.`,
              },
              { style: 'secondary', icon: 'sparkles' },
            ),
          ]
        : []),
    ],
  });
  t.suggest(['What’s the best use of my points?', 'Gift ₹2,000 to Riya', 'What am I paying for every month?']);
  return t;
}

// ── Trips ──
async function nextTrip(): Promise<Trip | null> {
  const list = await safe(() => internal(trips.listTrips, { query: { status: 'upcoming' } }), []);
  return [...list].sort((a, b) => a.startAt.localeCompare(b.startAt))[0] ?? null;
}

async function trackTrip(ctx: Ctx) {
  const trip = await nextTrip();
  const t = new Turn('My next trip', 'trips');
  if (!trip) {
    t.step('trips', 'Finding your trips', 700, 'No upcoming trips', 'trips.list');
    t.say('You don’t have any upcoming trips. Want me to plan one? I can build a Goa long weekend around your points.');
    t.suggest(['Plan a Goa trip for two', 'What’s the best use of my points?']);
    return t;
  }
  t.step('trips', 'Finding your trips', 650, `${trip.title} · ${fmtDay(trip.startAt)}`, 'trips.list');
  const moveCabs = allowed('move-cabs');
  const checkin = allowed('web-checkin');
  const watchLink = link('see-watch', 'What AHA! is watching', '/aha/watch', { style: 'quiet', icon: 'eye' });

  if (trip.details.type === 'flight') {
    const d = trip.details;
    const leg = d.legs[0]!;
    const lastLeg = d.legs[d.legs.length - 1]!;
    const me = d.travellers[0];
    t.step('status', `Checking live status with ${d.airline.name}`, 1100, 'On schedule', 'flights.status').step('checkin', 'Checking check-in and seat', 600, `${me?.seat ? `Seat ${me.seat} · ` : ''}check-in opens ${fmtDay(d.checkInOpensAt)}`, 'flights.checkin');
    t.say(`Your next trip is ${trip.title} on ${fmtDay(leg.departAt)}. ${d.airline.name} ${leg.flightNo} is on schedule.`);
    t.card({
      type: 'status',
      id: `status_${trip.ref}`,
      eyebrow: 'Trip status',
      title: `${d.airline.name} ${leg.flightNo}`,
      subtitle: `${trip.title} · ${fmtDay(leg.departAt)}`,
      logo: d.airline.logo,
      image: null,
      icon: null,
      status: { code: 'on_time', label: 'On time', tone: 'brand' },
      route: {
        from: { code: leg.from.code, city: leg.from.city, time: fmtTime(leg.departAt), note: leg.from.terminal ?? null },
        to: { code: lastLeg.to.code, city: lastLeg.to.city, time: fmtTime(lastLeg.arriveAt), note: lastLeg.to.terminal ?? null },
        duration: `${Math.floor(leg.durationMin / 60)}h ${leg.durationMin % 60}m`,
      },
      facts: [
        { label: 'Seat', value: me?.seat ?? 'Not picked' },
        { label: 'Bags', value: `${d.baggage.checkin} + ${d.baggage.cabin} cabin` },
        { label: 'Fare', value: d.fare },
        { label: 'PNR', value: d.pnr },
      ],
      timeline: [
        { title: 'Booked', sub: fmtDay(trip.createdAt), state: 'done' },
        { title: 'Web check-in opens', sub: `${fmtDay(d.checkInOpensAt)} · ${fmtTime(d.checkInOpensAt)}`, state: 'current' },
        { title: `Departs ${leg.from.city}`, sub: `${fmtTime(leg.departAt)}${leg.from.terminal ? ` · ${leg.from.terminal}` : ''}`, state: 'todo' },
        { title: `Lands in ${lastLeg.to.city}`, sub: `${fmtTime(lastLeg.arriveAt)}${lastLeg.to.terminal ? ` · ${lastLeg.to.terminal}` : ''}`, state: 'todo' },
      ],
      actions: [
        link('open-trip', 'Open trip', `/trips/${trip.ref}`, { style: 'primary', icon: 'plane' }),
        ...(checkin
          ? []
          : [
              confirm(
                `auto-checkin:${trip.ref}`,
                'Check me in when it opens',
                {
                  title: 'Check you in automatically?',
                  body: `When web check-in opens on ${fmtDay(d.checkInOpensAt)} at ${fmtTime(d.checkInOpensAt)}, I’ll check you in${me?.seat ? ` and keep seat ${me.seat}` : ''}, then send you the boarding pass.`,
                  lines: [
                    ['Flight', `${leg.flightNo} · ${leg.from.code} → ${lastLeg.to.code}`],
                    ['Traveller', d.travellers.map((x) => x.name).join(', ')],
                    ...(me?.seat ? ([['Seat', `${me.seat} (already yours)`]] as [string, string][]) : []),
                  ],
                  cta: 'Turn on auto check-in',
                  note: 'Free. No points are used.',
                },
                { style: 'secondary', icon: 'check' },
              ),
            ]),
      ],
    });
    t.say(
      moveCabs
        ? `I’m watching it. If it’s delayed, I’ll move your cab and tell you, like I did on your Bengaluru trip.${checkin ? ' I’ll also check you in when it opens.' : ''}`
        : 'I’m watching it. If it’s delayed, I’ll tell you straight away and ask before changing your cab.',
    );
    t.actions([watchLink]);
    t.suggest(['What if it’s delayed?', 'Plan a Goa trip for two', 'What’s the best use of my points?']);
    return t;
  }

  // Stays and experiences
  const d = trip.details;
  const facts =
    d.type === 'hotel'
      ? [
          { label: 'Check-in', value: `${fmtDay(`${d.checkIn}T12:00:00`)} · ${d.checkInTime}` },
          { label: 'Check-out', value: `${fmtDay(`${d.checkOut}T12:00:00`)} · ${d.checkOutTime}` },
          { label: 'Room', value: d.rooms[0]?.name ?? '—' },
          { label: 'Confirmation', value: d.confirmation },
        ]
      : [
          { label: 'Date', value: fmtDay(`${d.date}T12:00:00`) },
          { label: 'Slot', value: d.slot },
          { label: 'Meet at', value: d.meetingPoint },
          { label: 'Voucher', value: d.voucherCode },
        ];
  t.step('status', 'Checking your booking', 900, 'Confirmed', 'trips.get');
  t.say(`Your next trip is ${trip.title} on ${fmtDay(trip.startAt)}. Everything is confirmed.`);
  t.card({
    type: 'status',
    id: `status_${trip.ref}`,
    eyebrow: 'Trip status',
    title: trip.title,
    subtitle: trip.subtitle,
    logo: null,
    image: trip.image,
    icon: null,
    status: trip.status,
    route: null,
    facts,
    timeline: [
      { title: 'Booked', sub: fmtDay(trip.createdAt), state: 'done' },
      { title: d.type === 'hotel' ? 'Check in' : 'Experience day', sub: fmtDay(trip.startAt), state: 'current' },
    ],
    actions: [link('open-trip', 'Open trip', `/trips/${trip.ref}`, { style: 'primary', icon: d.type === 'hotel' ? 'hotel' : 'ticket' })],
  });
  t.actions([watchLink]);
  t.suggest(['What’s the best use of my points?', 'Plan a Goa trip for two']);
  return t;
}

async function delayExplainer(_ctx: Ctx) {
  const trip = await nextTrip();
  const moveCabs = allowed('move-cabs');
  const name = trip?.details.type === 'flight' ? trip.details.legs[0]!.flightNo : 'your flight';
  const t = new Turn('My next trip', 'trips');
  t.say(
    `If ${name} runs late, here’s what happens:\n\n- I check with the airline every 15 minutes from 24 hours before.\n- If it slips by more than 30 minutes, ${moveCabs ? 'I move your cab to match' : 'I ask before moving your cab'} and tell your hotel if you have one.\n- If it’s cancelled, I find the next flights and ask you before rebooking.\n\nYou can change what I’m allowed to do in Settings.`,
  );
  t.actions([link('aha-settings', 'Open AHA! settings', '/aha/settings', { style: 'secondary', icon: 'settings' }), link('see-watch', 'What AHA! is watching', '/aha/watch', { style: 'quiet', icon: 'eye' })]);
  t.suggest(['What’s happening with my trip?', 'Plan a Goa trip for two']);
  return t;
}

// ── Greeting, help, fallback ──
async function greeting(ctx: Ctx) {
  const cards = await safe(() => internal(account.listCards), []);
  const bill = cards.find((c) => c.isPrimary && c.bill)?.bill;
  const exp = await safe(() => internal(wallet.expiring), null);
  const t = new Turn('Hello', 'general');
  t.say(
    `Hi ${ctx.live.firstName}. You have ${fmtNum(ctx.live.points)} points, worth ${fmtINR(pointsToInr(ctx.live.points))}.${exp?.batches[0] ? ` ${fmtNum(exp.batches[0].points)} of them expire on ${fmtDay(`${exp.batches[0].on}T10:00:00`)}` : ''}${bill ? `, and your Burgundy bill is due on ${fmtDay(`${bill.dueOn}T10:00:00`)}` : ''}. What shall we sort?`,
  );
  t.suggest(['Plan a Goa trip for two', 'What’s the best use of my points?', 'Pay my card bill with points', 'What am I paying for every month?']);
  return t;
}

async function help(_ctx: Ctx) {
  const t = new Turn('What AHA! can do', 'general');
  t.say(
    'I’m your EDGE REWARDS agent. I can:\n\n- Plan trips with flights and stays, and book them with your points.\n- Find the best use of your points and miles.\n- Pay card bills, send gift cards and sort subscriptions.\n- Watch your trips, renewals and expiring points, and act within your limits.\n\nI always show what I did, and I ask before spending.',
  );
  t.actions([link('aha-settings', 'What AHA! may do', '/aha/settings', { style: 'secondary', icon: 'settings' })]);
  t.suggest(['Plan a Goa trip for two', 'What’s the best use of my points?', 'Gift ₹2,000 to Riya']);
  return t;
}

async function fallback(ctx: Ctx) {
  const q = ctx.text.trim().slice(0, 60);
  const hits: SearchHit[] = [];
  for (const fn of providers<(q: string) => SearchHit[] | Promise<SearchHit[]>>('search.')) {
    try {
      hits.push(...(await fn(q)));
    } catch {}
  }
  const useful = hits.filter((h) => h.type !== 'help' && h.type !== 'page').slice(0, 4);
  const t = new Turn(q.length > 32 ? `${q.slice(0, 30)}…` : q || 'Question', 'general');
  if (useful.length) {
    t.step('search', `Searching EDGE for “${q}”`, 900, `${hits.length} results`, 'search.query');
    t.say('I can’t do that directly yet, but I found these on EDGE.');
    t.card({
      type: 'options',
      id: `opt_search_${q.toLowerCase().replace(/\W+/g, '-').slice(0, 20)}`,
      eyebrow: 'Found on EDGE',
      title: `Results for “${q}”`,
      subtitle: null,
      metric: 'Price',
      options: useful.map((h, i) => ({
        id: h.id,
        rank: i + 1,
        title: h.title,
        subtitle: h.subtitle,
        logo: h.image,
        image: null,
        icon: h.image ? null : 'search',
        value: h.price ? `${fmtNum(h.price.points)} pts` : 'Open',
        score: null,
        note: null,
        tone: 'neutral' as const,
        badge: null,
        price: h.price,
        href: h.href,
      })),
      actions: [link('search-all', 'See all results', `/search?q=${enc(q)}`, { icon: 'search' })],
    });
  } else {
    t.say('I’m not able to help with that yet. I’m best at trips, points, gifts, card bills and subscriptions. Try one of these:');
  }
  t.suggest(['Plan a Goa trip for two', 'What’s the best use of my points?', 'Gift ₹2,000 to Riya', 'What’s happening with my trip?']);
  return t;
}

async function failingTurn(_ctx: Ctx) {
  const t = new Turn('Goa trip for two', 'travel');
  t.step('wallet', 'Checking your points', 600, 'Points ready', 'wallet.get').failStep('flights', 'Searching flights on Travel EDGE', 2200, 'No answer from Travel EDGE', 'flights.search');
  t.error('tool_timeout', 'Travel EDGE didn’t answer in time. Nothing was booked or charged.', true);
  return t;
}

// ── Confirm decisions ──
async function decide(ctx: Ctx, a: { id: string; decision: 'confirm' | 'decline'; label: string }) {
  const t = new Turn(ctx.convo.title, (ctx.convo.topic as Topic) ?? 'general');
  if (a.decision === 'decline') {
    t.say('No problem. I haven’t changed anything.');
    t.suggest(['What’s the best use of my points?', 'Plan a Goa trip for two']);
    return t;
  }
  const at = nowIso();
  const [kind, ...rest] = a.id.split(':');
  if (kind === 'watch-fares') {
    const [, o, b, belowS, nowS] = rest as [string, string, string, string?, string?];
    const below = Number(belowS) || 75000;
    const now = Number(nowS) || 79900;
    const out = new Date(`${o}T10:00:00`);
    const back = new Date(`${b}T10:00:00`);
    const wid = `w_fares_goi_${o}`;
    t.step('alert', 'Setting up a fare alert', 750, 'Checks every 4 hours', 'alerts.create');
    t.say(`Done. I’m watching Goa fares for you. I’ll tell you as soon as the flights for two drop below ${fmtNum(below)} points.`);
    addWatch({
      id: wid,
      kind: 'price_alert',
      title: 'Mumbai ⇄ Goa fares',
      subtitle: `${fmtDay(out)} – ${fmtDay(back)} · for 2`,
      rule: `Tell me if it drops below ${fmtNum(below)} pts`,
      logo: null,
      image: null,
      icon: 'plane',
      status: { code: 'watching', label: `Now ${fmtNum(now)} pts`, tone: 'neutral' },
      href: flightsHref(o, b),
      since: at,
      paused: false,
    });
    t.card({
      type: 'receipt',
      id: `rcpt_${wid}`,
      eyebrow: 'Done',
      title: 'Fare alert is on',
      subtitle: 'I won’t book anything without you',
      status: { code: 'active', label: 'Watching', tone: 'success' },
      lines: [
        { label: 'Route', value: 'Mumbai ⇄ Goa' },
        { label: 'Dates', value: `${fmtDay(out)} – ${fmtDay(back)}` },
        { label: 'Now', value: `${fmtNum(now)} pts for 2` },
        { label: 'Tell you below', value: `${fmtNum(below)} pts` },
        { label: 'Checks', value: 'Every 4 hours' },
      ],
      total: null,
      reference: null,
      at,
      actions: [link('see-watch', 'See everything AHA! watches', '/aha/watch', { icon: 'eye' })],
    });
    t.watch({ id: wid, title: 'Goa fares', href: '/aha/watch' });
    t.suggest(['Book flights now', 'Find a cheaper stay', 'What’s the best use of my points?']);
    return t;
  }
  if (kind === 'remind-renewals') {
    const s = await subsFeed();
    t.step('alert', 'Setting up renewal reminders', 700, `${s.items.length} subscriptions`, 'alerts.create');
    t.say('Done. You’ll hear from me 2 days before each renewal.');
    for (const i of s.items) {
      addWatch({
        id: `w_renew_${i.id}`,
        kind: 'renewal',
        title: `${i.name} renewal`,
        subtitle: `${fmtINR(i.amountInr)} · ${fmtDay(`${i.renewsOn}T10:00:00`)}`,
        rule: 'Remind me 2 days before',
        logo: i.logo,
        image: null,
        icon: null,
        status: { code: 'watching', label: 'Reminder on', tone: 'neutral' },
        href: i.href,
        since: at,
        paused: false,
      });
    }
    t.card({
      type: 'receipt',
      id: 'rcpt_renewals',
      eyebrow: 'Done',
      title: 'Renewal reminders are on',
      subtitle: 'Reminders only. Nothing is paid or cancelled.',
      status: { code: 'active', label: 'On', tone: 'success' },
      lines: s.items.map((i) => ({ label: i.name, value: `${fmtINR(i.amountInr)} · ${fmtDay(`${i.renewsOn}T10:00:00`)}` })),
      total: null,
      reference: null,
      at,
      actions: [link('see-watch', 'See everything AHA! watches', '/aha/watch', { icon: 'eye' })],
    });
    t.watch({ id: 'w_renewals', title: `${s.items.length} renewals`, href: '/aha/watch' });
    t.suggest(['Pay Netflix with points', 'What’s the best use of my points?']);
    return t;
  }
  if (kind === 'auto-expiring') {
    const exp = await safe(() => internal(wallet.expiring), null);
    const first = exp?.batches[0] ?? { points: 1400, on: `${new Date().getFullYear()}-12-31` };
    const pick = exp?.suggestions.find((s) => s.price.points <= first.points) ?? exp?.suggestions[0];
    const when = new Date(`${first.on}T10:00:00`);
    when.setDate(when.getDate() - 7);
    t.step('rule', 'Saving your instruction', 650, `Runs on ${fmtDay(when)}`, 'automations.create');
    t.say(`Done. If those ${fmtNum(first.points)} points are still unused on ${fmtDay(when)}, I’ll redeem them for you and message you the day before.`);
    watchSlice.update((w) => {
      const x = w.items.find((i) => i.id === 'w_expiring');
      if (x) {
        x.rule = `Redeem for ${pick?.title ?? 'a voucher'} on ${fmtDay(when)}`;
        x.status = { code: 'auto', label: 'Auto-use on', tone: 'brand' };
      }
    });
    t.card({
      type: 'receipt',
      id: 'rcpt_auto_expiring',
      eyebrow: 'Done',
      title: 'Expiring points are covered',
      subtitle: 'You can stop this any time before it runs',
      status: { code: 'scheduled', label: 'Scheduled', tone: 'success' },
      lines: [
        { label: 'Points', value: `${fmtNum(first.points)} expiring ${fmtDay(`${first.on}T10:00:00`)}` },
        { label: 'Redeem for', value: pick?.title ?? 'Your top pick' },
        { label: 'On', value: fmtDay(when) },
        { label: 'Heads-up', value: 'The day before' },
      ],
      total: pick?.price ?? null,
      reference: null,
      at,
      actions: [link('see-watch', 'See everything AHA! watches', '/aha/watch', { icon: 'eye' })],
    });
    t.watch({ id: 'w_expiring', title: 'Expiring points', href: '/aha/watch' });
    t.suggest(['What’s the best use of my points?', 'Gift ₹2,000 to Riya']);
    return t;
  }
  if (kind === 'auto-checkin') {
    const ref = rest[0]!;
    t.step('rule', 'Turning on auto check-in', 600, `For ${ref}`, 'automations.create');
    t.say('Done. I’ll check you in the moment it opens and send you the boarding pass.');
    watchSlice.update((w) => {
      const x = w.items.find((i) => i.id === `w_trip_${ref}`);
      if (x) x.rule = 'Check me in when it opens. If it’s delayed, move my cab and tell me.';
    });
    t.card({
      type: 'receipt',
      id: `rcpt_checkin_${ref}`,
      eyebrow: 'Done',
      title: 'Auto check-in is on',
      subtitle: null,
      status: { code: 'scheduled', label: 'Scheduled', tone: 'success' },
      lines: [
        { label: 'Booking', value: ref },
        { label: 'Seat', value: 'Keeps your current seat' },
        { label: 'Cost', value: 'Free' },
      ],
      total: null,
      reference: ref,
      at,
      actions: [link('open-trip', 'Open trip', `/trips/${ref}`, { icon: 'plane' })],
    });
    t.watch({ id: `w_trip_${ref}`, title: 'Your flight', href: '/aha/watch' });
    t.suggest(['What if it’s delayed?', 'Plan a Goa trip for two']);
    return t;
  }
  fail(409, 'action_expired', 'That option has expired. Ask again and I’ll set it up.');
}

// ── Router ──
async function route(ctx: Ctx): Promise<Turn> {
  const q = ctx.q;
  if (/#error/.test(q)) return failingTurn(ctx);
  const travelCtx = ctx.lastTopic === 'travel' || /goa/.test(q);
  if (/cheaper (stay|hotel|option)|another (hotel|stay)|different (hotel|stay)/.test(q)) return goaStays(ctx);
  if (travelCtx && /keep cliffside/.test(q)) return goaPlan(ctx, { variant: 'keep' });
  const n = q.match(/\b(\d|two|three|four|five|six)\s+nights?\b/)?.[1];
  if (travelCtx && n && /make it|back to|change|instead|nights/.test(q) && !/plan/.test(q)) {
    const nights = Number(n) || { two: 2, three: 3, four: 4, five: 5, six: 6 }[n as 'two'] || 3;
    return goaPlan(ctx, { nights: Math.min(7, Math.max(1, nights)), variant: 'nights' });
  }
  if (travelCtx && /fewer points|less points|points \+ pay|half/.test(q)) return goaPlan(ctx, { share: 0.5, variant: 'share' });
  if (travelCtx && /use all (my )?points/.test(q)) return goaPlan(ctx, { variant: 'keep', allPoints: true });
  if (travelCtx && /book flights/.test(q)) return goaPlan(ctx, { variant: 'keep' });
  if (/goa|plan .*(trip|holiday|getaway)|long weekend|weekend away/.test(q)) return goaPlan(ctx);
  if (/what if .*(delay|late)|if .* delayed/.test(q)) return delayExplainer(ctx);
  if (/krisflyer|singapore airlines|transfer|edge miles/.test(q)) return krisflyer(ctx);
  if (/best (use|way)|make the most|most value|worth the most|what (can|should) i (get|do|redeem)/.test(q)) return bestUse(ctx);
  if (/expir|lapse/.test(q)) return expiring(ctx);
  if (/other gift|another brand|different brand|gift cards? for|show .*gift/.test(q)) return giftBrands(ctx);
  if (ctx.lastTopic === 'gifts' && /send it|make it|today|on (her|his) birthday|₹|flipkart|croma|bigbasket|barbeque/.test(q)) return gift(ctx);
  if (/gift|birthday|present|riya/.test(q)) return gift(ctx);
  if (/remind me before renewals?|renewal reminder/.test(q)) return remindRenewals(ctx);
  if (/(netflix|spotify|youtube|audible|prime).*(with|using) points|pay .*(netflix|spotify|youtube|audible|prime)/.test(q)) return subPayWithPoints(ctx);
  if (/card bill|credit card|pay (my )?(\w+ )?bill|statement|atlas/.test(q)) return cardBill(ctx);
  if (/subscri|every month|monthly|paying for|renewal|netflix|audible|spotify/.test(q)) return subscriptionsAudit(ctx);
  if (/track|flight|my trip|delay|late|status|what'?s happening|boarding|pnr|check.?in/.test(q)) return trackTrip(ctx);
  if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(q)) return greeting(ctx);
  if (/what can you do|help me|how do(es)? (you|aha)|who are you/.test(q)) return help(ctx);
  return fallback(ctx);
}

// ───────────────────────── Conversations ─────────────────────────

function summary(c: Conversation): aha.ConversationSummary {
  const lastReply = [...c.messages].reverse().find((m) => m.role === 'assistant');
  const text = lastReply?.parts.find((x) => x.type === 'text');
  const raw = (text?.type === 'text' ? text.text : lastReply ? 'AHA! replied with a card.' : '').replace(/\s+/g, ' ').trim();
  // Whole sentences when they fit, otherwise cut at a word and add an ellipsis (never mid-word or mid-sentence).
  // The first whole sentence (fits two lines on a phone); a word-boundary cut only if that sentence is very long.
  const sentences = raw.match(/[^.!?]+[.!?]+/g) ?? [raw];
  let preview = (sentences[0] ?? '').trim().length <= 110 ? (sentences[0] ?? '').trim() : '';
  preview = preview.trim() || `${raw.slice(0, raw.lastIndexOf(' ', 106)).replace(/[,;:]$/, '')}…`;
  return { id: c.id, title: c.title, topic: c.topic, preview, messageCount: c.messages.length, createdAt: c.createdAt, updatedAt: c.updatedAt };
}

function userMessage(text: string, at: string, decision: Message['decision'] = null): Message {
  return { id: newId('msg'), role: 'user', createdAt: at, parts: [{ type: 'text', text }], status: 'complete', suggestions: [], error: null, durationMs: null, decision };
}

function emptyConvo(at: string): Conversation {
  return { id: newId('aha'), title: NEW_TITLE, topic: 'general', createdAt: at, updatedAt: at, messages: [] };
}

function save(c: Conversation) {
  convos.update((s) => {
    const i = s.list.findIndex((x) => x.id === c.id);
    if (i >= 0) s.list[i] = c;
    else s.list.unshift(c);
  });
}
const find = (id: string) => convos.get().list.find((c) => c.id === id);

async function ctxFor(convo: Conversation, text: string): Promise<Ctx> {
  return { text, q: text.toLowerCase().replace(/[’']/g, "'"), convo, lastTopic: convo.topic === 'general' ? null : convo.topic, live: await live() };
}

/** Folds a turn's events (no delays) — used for seeds. */
function fold(turn: Turn, id: string, at: string): Message {
  let m = aha.emptyReply(id, at);
  for (const b of turn.beats) m = aha.reduceEvent(m, b.ev);
  return aha.reduceEvent(m, { type: 'done', finishReason: turn.finish, durationMs: 4200 + Math.round(Math.random() * 1800) });
}

let seeding: Promise<void> | null = null;
function ensureSeeded() {
  if (convos.get().seeded) return Promise.resolve();
  seeding ??= (async () => {
    const seeds: [string, number, number, number][] = [
      ['What’s the best use of my points?', -1, 21, 10],
      ['Plan a Goa trip for two under 40,000 points', -3, 20, 14],
      ['What am I paying for every month?', -8, 9, 40],
    ];
    const list: Conversation[] = [];
    for (const [text, d, h, mi] of seeds) {
      const at = isoIn(d, h, mi);
      const c = emptyConvo(at);
      const turn = await route(await ctxFor(c, text));
      const reply = fold(turn, newId('msg'), isoIn(d, h, mi + 1));
      list.push({ ...c, title: turn.title, topic: turn.topic, updatedAt: reply.createdAt, messages: [userMessage(text, at), reply] });
    }
    convos.update((s) => {
      if (s.seeded) return;
      s.list.push(...list);
      s.seeded = true;
    });
  })().finally(() => {
    seeding = null;
  });
  return seeding;
}

handle(aha.starters, async () => {
  const l = await live();
  const cards = await safe(() => internal(account.listCards), []);
  const bill = cards.find((c) => c.isPrimary && c.bill);
  const trip = await nextTrip();
  const exp = await safe(() => internal(wallet.expiring), null);
  return {
    greeting: `Hi ${l.firstName}, what shall we sort today?`,
    starters: [
      { id: 'goa', title: 'Plan a Goa trip for two', sub: 'Flights and a stay, using up to 40,000 pts', prompt: 'Plan a Goa trip for two under 40,000 points', icon: 'plane' },
      { id: 'best', title: 'Best use of my points', sub: `${fmtNum(l.points)} pts · worth ${fmtINR(pointsToInr(l.points))}`, prompt: `What’s the best use of my ${fmtNum(l.points)} points?`, icon: 'sparkles' },
      { id: 'krisflyer', title: 'Transfer to KrisFlyer', sub: `How far ${fmtNum(l.miles)} EDGE Miles go`, prompt: 'Transfer my EDGE Miles to KrisFlyer', icon: 'transfer' },
      { id: 'bill', title: 'Pay my card bill with points', sub: bill?.bill ? `Burgundy •••• ${bill.last4} · ${fmtINR(bill.bill.totalDueInr)} due` : 'Clear part of your bill', prompt: 'Pay my card bill with points', icon: 'card' },
      { id: 'gift', title: 'Gift ₹2,000 to Riya', sub: 'Her birthday is on 2 Nov', prompt: 'Gift ₹2,000 to Riya on her birthday', icon: 'gift' },
      { id: 'subs', title: 'What am I paying for every month?', sub: 'Find subscriptions to pause', prompt: 'What am I paying for every month?', icon: 'repeat' },
      { id: 'expiring', title: 'Points expiring soon', sub: exp ? `${fmtNum(exp.total)} pts to use` : 'Use them before they lapse', prompt: 'Which of my points expire soon?', icon: 'clock' },
      { id: 'trip', title: 'What’s happening with my trip?', sub: trip ? `${trip.title} · ${fmtDay(trip.startAt)}` : 'Live status and check-in', prompt: 'What’s happening with my trip?', icon: 'plane-takeoff' },
    ],
  };
});

handle(aha.listConversations, async ({ query }) => {
  await ensureSeeded();
  let items = convos
    .get()
    .list.filter((c) => c.messages.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (query.q) {
    const q = query.q.toLowerCase();
    items = items.filter((c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => m.parts.some((x) => x.type === 'text' && x.text.toLowerCase().includes(q))));
  }
  return paginate(items.map(summary), query.cursor, query.limit);
});

handle(aha.getConversation, async ({ params }) => {
  await ensureSeeded();
  const c = find(params.id) ?? fail(404, 'not_found', 'We couldn’t find that conversation.');
  // A reply still marked streaming but not running any more was cut off (e.g. page refresh).
  return { ...c, messages: c.messages.map((m) => (m.status === 'streaming' && !active.has(c.id) ? { ...m, status: 'stopped' as const } : m)) };
});

handle(aha.createConversation, () => {
  const c = emptyConvo(nowIso());
  save(c);
  return c;
});

handle(aha.deleteConversation, ({ params }) => {
  convos.update((s) => {
    s.list = s.list.filter((c) => c.id !== params.id);
  });
  return { ok: true as const };
});

handleStream(aha.send, async function* ({ params, body }, signal) {
  await ensureSeeded();
  const convo = find(params.id) ?? fail(404, 'not_found', 'We couldn’t find that conversation.');
  if (active.has(convo.id)) fail(409, 'turn_in_progress', 'AHA! is still answering. Stop it or wait a moment.');
  active.add(convo.id);
  const started = Date.now();
  let reply = aha.emptyReply(newId('msg'), nowIso());
  let c: Conversation = { ...convo, messages: [...convo.messages] };
  let finished = false;
  try {
    const text = body.text ?? body.action?.label ?? '';
    if (body.retryOf) {
      c.messages = c.messages.filter((m) => m.id !== body.retryOf);
    } else {
      c.messages.push(userMessage(text, nowIso(), body.action ? { actionId: body.action.id, decision: body.action.decision } : null));
    }
    c.updatedAt = nowIso();
    save(c);

    const ctx = await ctxFor(c, body.retryOf ? text.replace(/#error/gi, '') : text);
    const turn = body.action ? await decide(ctx, body.action) : await route(ctx);
    const first = c.title === NEW_TITLE;
    if (first) c = { ...c, title: turn.title, topic: turn.topic };
    else if (c.topic === 'general' && turn.topic !== 'general') c = { ...c, topic: turn.topic };

    const start: Ev = { type: 'start', conversationId: c.id, messageId: reply.id, title: first ? turn.title : null };
    reply = aha.reduceEvent(reply, start);
    c.messages.push(reply);
    save(c);
    yield start;

    for (const b of turn.beats) {
      await sleep(b.wait, signal);
      reply = aha.reduceEvent(reply, b.ev);
      yield b.ev;
    }
    const done: Ev = { type: 'done', finishReason: turn.finish, durationMs: Date.now() - started };
    reply = aha.reduceEvent(reply, done);
    finished = true;
    c = { ...c, updatedAt: nowIso(), messages: c.messages.map((m) => (m.id === reply.id ? reply : m)) };
    save(c);
    yield done;
  } finally {
    if (!finished) {
      const stopped: Message = { ...reply, status: reply.status === 'error' ? 'error' : 'stopped' };
      const cur = find(c.id);
      if (cur) save({ ...cur, title: c.title, topic: c.topic, updatedAt: nowIso(), messages: cur.messages.some((m) => m.id === stopped.id) ? cur.messages.map((m) => (m.id === stopped.id ? stopped : m)) : [...cur.messages, stopped] });
    }
    active.delete(convo.id);
  }
});

// ───────────────────────── Watching ─────────────────────────

handle(aha.listWatch, () => {
  const w = watchSlice.get();
  return {
    items: w.items,
    alerts: [...w.alerts].sort((a, b) => b.at.localeCompare(a.at)),
    stats: { watching: w.items.filter((i) => !i.paused).length, acted: w.alerts.filter((a) => a.kind === 'acted').length, alerts: w.alerts.length },
  };
});

handle(aha.updateWatch, ({ params, body }) => {
  let out: aha.WatchItem | undefined;
  watchSlice.update((w) => {
    const x = w.items.find((i) => i.id === params.id);
    if (x) {
      x.paused = body.paused;
      out = x;
    }
  });
  return out ?? fail(404, 'not_found', 'AHA! isn’t watching that any more.');
});

handle(aha.deleteWatch, ({ params }) => {
  watchSlice.update((w) => {
    w.items = w.items.filter((i) => i.id !== params.id);
  });
  return { ok: true as const };
});

// ───────────────────────── Settings ─────────────────────────

handle(aha.getSettings, () => settingsSlice.get());

handle(aha.updateSettings, ({ body }) => {
  if (body.limits.perActionPoints > body.limits.monthlyPoints) fail(422, 'invalid_limits', 'The per-action limit can’t be more than the monthly cap.');
  const cur = settingsSlice.get();
  const keepLocked = (next: aha.Rule[], prev: aha.Rule[]) => next.map((r) => {
    const old = prev.find((x) => x.id === r.id);
    return old?.locked ? old : { ...r, locked: false };
  });
  const next: aha.Settings = {
    ...body,
    permissions: keepLocked(body.permissions, cur.permissions),
    confirmations: keepLocked(body.confirmations, cur.confirmations),
    limits: { ...body.limits, usedThisMonth: cur.limits.usedThisMonth },
  };
  settingsSlice.set(next);
  return next;
});
