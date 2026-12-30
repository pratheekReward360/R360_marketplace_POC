// Subscriptions mock back end — renewals in one place, pay with points, pause / cancel, buy plans with points.
import { subscriptions, type HomeFeed, type SearchHit } from '@edge/api';
import { fmtDate, fmtDayMonth, inrToPoints, isoDay } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { A, dayIn, isoIn, logo } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { notify } from '../shared/notifications';
import { cards } from '../shared/account';

type Sub = subscriptions.Subscription;
type Plan = subscriptions.Plan;
type Cat = subscriptions.SubCategory;

/* ------------------------------------------------------------------ helpers */

/** Keep brand names and hyphenated words whole on narrow screens ("Apple\u00a0TV+", "ad\u2011free"). */
const nbName = (s: string) => s.replace(/ /g, '\u00a0');
const nbHyphen = (s: string) => s.replace(/-/g, '\u2011');

const todayIso = () => isoDay(new Date());
const inDays = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(todayIso())) / 86_400_000);
const addDays = (iso: string, n: number) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const addMonths = (iso: string, n: number) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00');
  d.setMonth(d.getMonth() + n);
  return isoDay(d);
};
const cycleMonths = (c: Sub['plan']['cycle']) => (c === 'yearly' ? 12 : c === 'quarterly' ? 3 : 1);
const CARD = (id: string) => {
  const c = cards.find((x) => x.id === id) ?? cards[0]!;
  return { id: c.id, name: c.name.replace('Axis Bank ', ''), last4: c.last4 };
};
const CATS: { id: Cat; name: string }[] = [
  { id: 'video', name: 'Video' },
  { id: 'music', name: 'Music & audio' },
  { id: 'memberships', name: 'Memberships' },
  { id: 'productivity', name: 'Cloud storage' },
  { id: 'reading', name: 'Reading' },
];

/* ------------------------------------------------------------------ plans catalogue (buy with points) */

type Opt = { id: string; tier: string; months: number; priceInr: number; features: string[]; badge?: string };
function plan(id: string, name: string, logoSrc: string, category: Cat, tagline: string, options: Opt[], howItWorks?: string[]): Plan {
  const opts = options.map((o) => ({
    id: o.id,
    name: `${o.tier} · ${o.months === 12 ? '12 months' : o.months === 1 ? '1 month' : `${o.months} months`}`,
    tier: o.tier,
    months: o.months,
    priceInr: o.priceInr,
    price: { points: inrToPoints(o.priceInr), inr: o.priceInr },
    perMonthInr: Math.round(o.priceInr / o.months),
    features: o.features,
    badge: o.badge ?? null,
  }));
  const cheapest = Math.min(...opts.map((o) => o.perMonthInr));
  return {
    id,
    name,
    logo: logoSrc,
    category,
    tagline: nbHyphen(tagline),
    from: { points: inrToPoints(cheapest), inr: cheapest },
    options: opts.map((o) => ({ ...o, features: o.features.map(nbHyphen) })),
    howItWorks: howItWorks ?? [
      `Pay with EDGE REWARD Points, card, or both.`,
      `We send an activation link to your registered email and mobile within 2 minutes.`,
      `Sign in to ${name} with the same email to start watching or listening.`,
    ],
    ownedId: null,
    href: `/subscriptions/buy/${id}`,
  };
}

const PLANS: Plan[] = [
  plan('netflix', 'Netflix', logo('netflix'), 'video', 'Films and series, ad-free', [
    { id: 'standard-1', tier: 'Standard', months: 1, priceInr: 499, features: ['Full HD', '2 screens at once', 'Downloads on 2 devices'] },
    { id: 'premium-1', tier: 'Premium', months: 1, priceInr: 649, features: ['4K + HDR', '4 screens at once', 'Spatial audio'], badge: 'Most popular' },
    { id: 'premium-3', tier: 'Premium', months: 3, priceInr: 1947, features: ['4K + HDR', '4 screens at once', 'Spatial audio'] },
  ]),
  plan('apple-tv', 'Apple TV+', logo('apple-tv'), 'video', 'Apple Originals in 4K', [
    { id: 'tv-1', tier: 'Apple TV+', months: 1, priceInr: 99, features: ['All Apple Originals', 'Share with 5 family members', '4K HDR and Dolby Atmos'] },
    { id: 'tv-3', tier: 'Apple TV+', months: 3, priceInr: 297, features: ['All Apple Originals', 'Share with 5 family members', '4K HDR and Dolby Atmos'] },
    { id: 'tv-12', tier: 'Apple TV+', months: 12, priceInr: 999, features: ['All Apple Originals', 'Share with 5 family members', '4K HDR and Dolby Atmos'], badge: 'Save 16%' },
  ]),
  plan('youtube-premium', 'YouTube Premium', logo('youtube'), 'video', 'Ad-free YouTube and YouTube Music', [
    { id: 'individual-1', tier: 'Individual', months: 1, priceInr: 149, features: ['Ad\u2011free videos', 'Background play', 'YouTube Music Premium'] },
    { id: 'family-1', tier: 'Family', months: 1, priceInr: 299, features: ['Up to 6 accounts', 'Ad-free videos', 'YouTube Music Premium'], badge: 'Best for families' },
    { id: 'individual-12', tier: 'Individual', months: 12, priceInr: 1490, features: ['Ad\u2011free videos', 'Background play', 'YouTube Music Premium'], badge: 'Save 17%' },
  ]),
  plan('crunchyroll', 'Crunchyroll', logo('crunchyroll'), 'video', 'Anime, ad-free, an hour after Japan', [
    { id: 'fan-1', tier: 'Fan', months: 1, priceInr: 79, features: ['Ad-free anime', 'New episodes an hour after Japan'] },
    { id: 'megafan-1', tier: 'Mega Fan', months: 1, priceInr: 99, features: ['Ad-free anime', 'Watch on 4 screens', 'Offline viewing'], badge: 'Most popular' },
    { id: 'megafan-12', tier: 'Mega Fan', months: 12, priceInr: 999, features: ['Ad-free anime', 'Watch on 4 screens', 'Offline viewing'], badge: 'Save 16%' },
  ]),
  plan('spotify', 'Spotify', logo('spotify'), 'music', 'Ad-free music, offline', [
    { id: 'individual-1', tier: 'Premium Individual', months: 1, priceInr: 119, features: ['Ad-free music', 'Download to listen offline', 'Play in any order'] },
    { id: 'duo-1', tier: 'Premium Duo', months: 1, priceInr: 149, features: ['2 Premium accounts', 'Duo Mix playlist', 'Download to listen offline'] },
    { id: 'individual-12', tier: 'Premium Individual', months: 12, priceInr: 1189, features: ['Ad-free music', 'Download to listen offline', 'Play in any order'], badge: 'Save 17%' },
  ]),
  plan('apple-music', 'Apple Music', logo('apple-music'), 'music', 'Lossless audio and live lyrics', [
    { id: 'individual-1', tier: 'Individual', months: 1, priceInr: 119, features: ['Lossless audio', 'Spatial Audio', 'Live lyrics'] },
    { id: 'family-1', tier: 'Family', months: 1, priceInr: 179, features: ['Up to 6 people', 'Lossless audio', 'Spatial Audio'], badge: 'Best for families' },
  ]),
  plan('youtube-music', 'YouTube Music', logo('youtube-music'), 'music', 'Songs and videos, ad-free', [
    { id: 'individual-1', tier: 'Individual', months: 1, priceInr: 119, features: ['Ad-free music', 'Background play', 'Downloads'] },
    { id: 'family-1', tier: 'Family', months: 1, priceInr: 179, features: ['Up to 6 accounts', 'Ad-free music', 'Downloads'], badge: 'Best for families' },
  ]),
  plan('audible', 'Audible', logo('audible'), 'music', 'A new audiobook every month', [
    { id: 'premium-plus-1', tier: 'Premium Plus', months: 1, priceInr: 199, features: ['1 credit a month', 'Unlimited Plus catalogue', 'Keep your books forever'] },
    { id: 'premium-plus-12', tier: 'Premium Plus', months: 12, priceInr: 1999, features: ['12 credits upfront', 'Unlimited Plus catalogue', 'Keep your books forever'], badge: 'Save 16%' },
  ]),
  plan('amazon-prime', 'Amazon Prime', logo('amazon-prime'), 'memberships', 'Fast delivery and Prime Video', [
    { id: 'monthly-1', tier: 'Prime', months: 1, priceInr: 299, features: ['Free one-day delivery', 'Prime Video', 'Amazon Music'] },
    { id: 'quarterly-3', tier: 'Prime', months: 3, priceInr: 599, features: ['Free one-day delivery', 'Prime Video', 'Amazon Music'] },
    { id: 'yearly-12', tier: 'Prime', months: 12, priceInr: 1499, features: ['Free one-day delivery', 'Prime Video', 'Amazon Music'], badge: 'Save 58%' },
  ]),
  plan('swiggy-one', 'Swiggy One', logo('swiggy'), 'memberships', 'Free delivery on food and Instamart', [
    { id: 'one-3', tier: 'Swiggy One', months: 3, priceInr: 299, features: ['Free food delivery above ₹199', 'Free Instamart delivery', 'Up to 30% extra off'] },
    { id: 'one-12', tier: 'Swiggy One', months: 12, priceInr: 899, features: ['Free food delivery above ₹199', 'Free Instamart delivery', 'Up to 30% extra off'], badge: 'Save 25%' },
  ]),
  plan('zomato-gold', 'Zomato Gold', logo('zomato'), 'memberships', 'Free delivery and dining offers', [
    { id: 'gold-3', tier: 'Gold', months: 3, priceInr: 99, features: ['Free delivery above ₹199', 'Up to 30% off dining'] },
    { id: 'gold-12', tier: 'Gold', months: 12, priceInr: 299, features: ['Free delivery above ₹199', 'Up to 30% off dining'], badge: 'Save 25%' },
  ]),
  plan('uber-one', 'Uber One', logo('uber'), 'memberships', 'Credits back on every ride', [
    { id: 'one-1', tier: 'Uber One', months: 1, priceInr: 149, features: ['Up to 10% back on rides', 'Top-rated drivers', 'Priority support'] },
    { id: 'one-12', tier: 'Uber One', months: 12, priceInr: 1490, features: ['Up to 10% back on rides', 'Top-rated drivers', 'Priority support'], badge: 'Save 17%' },
  ]),
];
const planById = (id: string) => PLANS.find((p) => p.id === id);

/* ------------------------------------------------------------------ state */

interface RenewalRec {
  id: string;
  subId: string;
  on: string;
  amountInr: number;
  points: number;
  inr: number;
  via: string;
}
interface SubRec extends Omit<Sub, 'renewsInDays' | 'monthlyInr' | 'renewalPoints' | 'href'> {
  /** Renewal date saved before a pause / cancel, used to resume. */
  heldRenewsOn: string | null;
}
interface DetectedRec extends Omit<subscriptions.Detected, 'tracked'> {
  plan: { name: string; priceInr: number; cycle: Sub['plan']['cycle']; features: string[] };
  renewsInDays: number;
}
interface DraftRec {
  id: string;
  planId: string;
  optionId: string;
  autoRenewWithPoints: boolean;
  title: string;
  totalPoints: number;
}
interface State {
  subs: SubRec[];
  renewals: RenewalRec[];
  tracked: string[];
  drafts: Record<string, DraftRec>;
}

function seedSub(o: { id: string; name: string; logo: string; category: Cat; tier: string; priceInr: number; cycle: Sub['plan']['cycle']; features: string[]; renewIn: number; started: string; points: boolean; lastUsed: number | null; card?: string }): SubRec {
  return {
    id: o.id,
    name: o.name,
    logo: o.logo,
    category: o.category,
    plan: { name: o.tier, priceInr: o.priceInr, cycle: o.cycle, features: o.features },
    status: 'active',
    renewsOn: dayIn(o.renewIn),
    startedOn: o.started,
    payWithPoints: o.points,
    card: CARD(o.card ?? 'card_burgundy'),
    lastUsedDaysAgo: o.lastUsed,
    pause: null,
    cancel: null,
    source: 'card',
    heldRenewsOn: null,
  };
}

function seed(): State {
  const subs: SubRec[] = [
    seedSub({ id: 'netflix', name: 'Netflix', logo: logo('netflix'), category: 'video', tier: 'Premium', priceInr: 649, cycle: 'monthly', features: ['4K + HDR', '4 screens at once', 'Downloads on 6 devices'], renewIn: 5, started: '2021-03-14', points: false, lastUsed: 1 }),
    seedSub({ id: 'spotify', name: 'Spotify', logo: logo('spotify'), category: 'music', tier: 'Premium Individual', priceInr: 119, cycle: 'monthly', features: ['Ad\u2011free music', 'Offline downloads', 'Play in any order'], renewIn: 8, started: '2020-08-02', points: true, lastUsed: 0 }),
    seedSub({ id: 'youtube-premium', name: 'YouTube Premium', logo: logo('youtube'), category: 'video', tier: 'Individual', priceInr: 149, cycle: 'monthly', features: ['Ad\u2011free videos', 'Background play', 'YouTube Music Premium'], renewIn: 13, started: '2022-11-20', points: false, lastUsed: 2 }),
    seedSub({ id: 'audible', name: 'Audible', logo: logo('audible'), category: 'music', tier: 'Premium Plus', priceInr: 199, cycle: 'monthly', features: ['1 credit a month', 'Unlimited Plus catalogue'], renewIn: 15, started: '2024-01-09', points: false, lastUsed: 41 }),
    seedSub({ id: 'amazon-prime', name: 'Amazon Prime', logo: logo('amazon-prime'), category: 'memberships', tier: 'Prime yearly', priceInr: 1499, cycle: 'yearly', features: ['Free one-day delivery', 'Prime Video', 'Amazon Music'], renewIn: 40, started: '2019-11-16', points: false, lastUsed: 3, card: 'card_atlas' }),
  ];
  const renewals: RenewalRec[] = [];
  for (const s of subs) {
    const n = s.plan.cycle === 'yearly' ? 3 : 6;
    for (let k = 1; k <= n; k++) {
      const on = s.plan.cycle === 'yearly' ? addMonths(s.renewsOn!, -12 * k) : addMonths(s.renewsOn!, -k);
      const withPoints = s.payWithPoints && k <= 4;
      renewals.push({
        id: `rn_${s.id}_${k}`,
        subId: s.id,
        on,
        amountInr: s.plan.priceInr,
        points: withPoints ? inrToPoints(s.plan.priceInr) : 0,
        inr: withPoints ? 0 : s.plan.priceInr,
        via: withPoints ? 'EDGE REWARD Points' : `${s.card.name} •••• ${s.card.last4}`,
      });
    }
  }
  return { subs, renewals, tracked: [], drafts: {} };
}

const state = slice<State>('subscriptions.state', seed);

const DETECTED: DetectedRec[] = [
  { id: 'icloud-plus', name: 'iCloud+', logo: logo('icloud'), category: 'productivity', amountInr: 75, cycle: 'monthly', lastChargedOn: dayIn(-12), charges: 14, card: { name: 'Burgundy Credit Card', last4: '4521' }, plan: { name: '50 GB', priceInr: 75, cycle: 'monthly', features: ['50 GB storage', 'Private Relay', 'Hide My Email'] }, renewsInDays: 18 },
  { id: 'swiggy-one', name: 'Swiggy One', logo: logo('swiggy'), category: 'memberships', amountInr: 299, cycle: 'quarterly', lastChargedOn: dayIn(-34), charges: 3, card: { name: 'Burgundy Credit Card', last4: '4521' }, plan: { name: 'Swiggy One', priceInr: 299, cycle: 'quarterly', features: ['Free food delivery above ₹199', 'Free Instamart delivery'] }, renewsInDays: 57 },
  { id: 'uber-one', name: 'Uber One', logo: logo('uber'), category: 'memberships', amountInr: 149, cycle: 'monthly', lastChargedOn: dayIn(-21), charges: 4, card: { name: 'Atlas Credit Card', last4: '8817' }, plan: { name: 'Uber One', priceInr: 149, cycle: 'monthly', features: ['Up to 10% back on rides', 'Top-rated drivers'] }, renewsInDays: 9 },
  { id: 'crunchyroll', name: 'Crunchyroll', logo: logo('crunchyroll'), category: 'video', amountInr: 99, cycle: 'monthly', lastChargedOn: dayIn(-24), charges: 5, card: { name: 'Burgundy Credit Card', last4: '4521' }, plan: { name: 'Mega Fan', priceInr: 99, cycle: 'monthly', features: ['Ad-free anime', 'Watch on 4 screens'] }, renewsInDays: 6 },
];

/* ------------------------------------------------------------------ views */

function view(s: SubRec): Sub {
  const monthly = Math.round(s.plan.priceInr / cycleMonths(s.plan.cycle));
  return {
    ...(({ heldRenewsOn: _h, ...rest }) => rest)(s),
    monthlyInr: monthly,
    renewsInDays: s.renewsOn ? inDays(s.renewsOn) : null,
    renewalPoints: inrToPoints(s.plan.priceInr),
    href: `/subscriptions/${s.id}`,
  };
}

const ORDER = { active: 0, paused: 1, cancelled: 2 };
function list(): Sub[] {
  return state
    .get()
    .subs.map(view)
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.renewsInDays ?? 999) - (b.renewsInDays ?? 999) || a.name.localeCompare(b.name));
}

function insight(items: Sub[]): subscriptions.SubInsight | null {
  const idle = items.find((s) => s.status === 'active' && (s.lastUsedDaysAgo ?? 0) >= 30);
  if (idle) {
    return {
      subscriptionId: idle.id,
      text: `You haven't opened ${nbName(idle.name)} in ${idle.lastUsedDaysAgo}\u00a0days. Pause it and save ₹${idle.monthlyInr.toLocaleString('en-IN')} a month.`,
      saveInr: idle.monthlyInr,
      action: 'pause',
      actionLabel: 'Pause it',
      href: `/subscriptions/${idle.id}?sheet=pause`,
    };
  }
  const soon = items.find((s) => s.status === 'active' && !s.payWithPoints && (s.renewsInDays ?? 99) <= 10 && s.plan.priceInr >= 300);
  if (soon) {
    return {
      subscriptionId: soon.id,
      text: `${nbName(soon.name)} renews in ${soon.renewsInDays}\u00a0days. Renew with ${soon.renewalPoints.toLocaleString('en-IN')} points and keep ₹${soon.plan.priceInr.toLocaleString('en-IN')} off your card.`,
      saveInr: null,
      action: 'pay_with_points',
      actionLabel: 'Use points',
      href: `/subscriptions/${soon.id}`,
    };
  }
  return null;
}

function subOrFail(id: string) {
  return state.get().subs.find((s) => s.id === id) ?? fail(404, 'not_found', 'We could not find this subscription.');
}

/* ------------------------------------------------------------------ handlers */

handle(subscriptions.overview, () => {
  const items = list();
  const active = items.filter((s) => s.status === 'active');
  const monthly = active.reduce((a, s) => a + s.monthlyInr, 0);
  const next = active
    .filter((s) => s.renewsInDays !== null && s.renewsInDays <= 30)
    .map((s) => ({ id: s.id, name: s.name, logo: s.logo, on: s.renewsOn!, inDays: s.renewsInDays!, amountInr: s.plan.priceInr, payWithPoints: s.payWithPoints, href: s.href }));
  const tracked = new Set(state.get().subs.map((s) => s.id));
  return {
    monthlyInr: monthly,
    yearlyInr: active.reduce((a, s) => a + Math.round((s.plan.priceInr * 12) / cycleMonths(s.plan.cycle)), 0),
    activeCount: active.length,
    pausedSavingInr: items.filter((s) => s.status === 'paused').reduce((a, s) => a + s.monthlyInr, 0),
    items,
    next30: { totalInr: next.reduce((a, x) => a + x.amountInr, 0), pointsInr: next.filter((x) => x.payWithPoints).reduce((a, x) => a + x.amountInr, 0), items: next },
    insight: insight(items),
    detectedCount: DETECTED.filter((d) => !tracked.has(d.id)).length,
  };
});

handle(subscriptions.get, ({ params }) => {
  const s = subOrFail(params.id);
  const v = view(s);
  const renewals = state
    .get()
    .renewals.filter((r) => r.subId === s.id)
    .sort((a, b) => b.on.localeCompare(a.on))
    .map((r) => ({
      id: r.id,
      on: r.on,
      amountInr: r.amountInr,
      paid: { points: r.points, inr: r.inr },
      via: r.via,
      status: { code: 'paid', label: 'Paid', tone: 'success' as const },
    }));
  return { ...v, renewals, yearlyInr: Math.round((s.plan.priceInr * 12) / cycleMonths(s.plan.cycle)) };
});

handle(subscriptions.payWithPoints, ({ params, body }) => {
  subOrFail(params.id);
  const st = state.update((d) => {
    d.subs.find((s) => s.id === params.id)!.payWithPoints = body.enabled;
  });
  return view(st.subs.find((s) => s.id === params.id)!);
});

handle(subscriptions.pause, ({ params, body }) => {
  const s = subOrFail(params.id);
  if (s.status !== 'active') fail(409, 'not_active', `${s.name} is not active, so it cannot be paused.`);
  const from = body.from === 'today' || !s.renewsOn ? todayIso() : s.renewsOn;
  const st = state.update((d) => {
    const x = d.subs.find((y) => y.id === params.id)!;
    x.status = 'paused';
    x.heldRenewsOn = x.renewsOn;
    x.pause = { from, until: addMonths(from, body.months), reason: body.reason };
    x.renewsOn = null;
  });
  return view(st.subs.find((x) => x.id === params.id)!);
});

handle(subscriptions.resume, ({ params }) => {
  const s = subOrFail(params.id);
  if (s.status === 'active') fail(409, 'not_paused', `${s.name} is already active.`);
  if (s.status === 'cancelled' && s.cancel && inDays(s.cancel.effectiveOn) < 0) fail(409, 'not_paused', `${s.name} has ended. Buy it again from Discover.`);
  const st = state.update((d) => {
    const x = d.subs.find((y) => y.id === params.id)!;
    const held = x.heldRenewsOn && inDays(x.heldRenewsOn) > 0 ? x.heldRenewsOn : addMonths(todayIso(), cycleMonths(x.plan.cycle));
    x.status = 'active';
    x.renewsOn = held;
    x.pause = null;
    x.cancel = null;
    x.heldRenewsOn = null;
  });
  return view(st.subs.find((x) => x.id === params.id)!);
});

handle(subscriptions.cancel, ({ params, body }) => {
  const s = subOrFail(params.id);
  if (s.status === 'cancelled') fail(409, 'already_cancelled', `${s.name} is already cancelled.`);
  const effectiveOn = body.effective === 'today' ? todayIso() : (s.renewsOn ?? s.pause?.from ?? todayIso());
  const st = state.update((d) => {
    const x = d.subs.find((y) => y.id === params.id)!;
    x.heldRenewsOn = x.renewsOn ?? x.heldRenewsOn;
    x.status = 'cancelled';
    x.cancel = { effectiveOn, reason: body.reason };
    x.pause = null;
    x.renewsOn = null;
    x.payWithPoints = false;
  });
  return view(st.subs.find((x) => x.id === params.id)!);
});

function withOwned(p: Plan): Plan {
  const s = state.get().subs.find((x) => x.id === p.id && x.status !== 'cancelled');
  return { ...p, ownedId: s ? s.id : null };
}

handle(subscriptions.plans, ({ query }) => {
  const items = PLANS.filter((p) => !query.category || p.category === query.category).map(withOwned);
  const categories = CATS.map((c) => ({ ...c, count: PLANS.filter((p) => p.category === c.id).length })).filter((c) => c.count > 0);
  return { categories, items };
});

handle(subscriptions.plan, ({ params }) => withOwned(planById(params.id) ?? fail(404, 'not_found', 'This plan is not available.')));

handle(subscriptions.createDraft, ({ body }) => {
  const p = planById(body.planId) ?? fail(404, 'not_found', 'This plan is not available.');
  const o = p.options.find((x) => x.id === body.optionId) ?? fail(404, 'not_found', 'This option is not available.');
  const owned = state.get().subs.find((s) => s.id === p.id && s.status === 'active');
  if (owned) fail(409, 'already_active', `You already have ${p.name}. Manage it from Subscriptions.`);
  const d: DraftRec = { id: newId('sd'), planId: p.id, optionId: o.id, autoRenewWithPoints: body.autoRenewWithPoints, title: `${p.name} · ${o.name.split(' · ')[1]}`, totalPoints: o.price.points };
  state.update((s) => {
    s.drafts[d.id] = d;
  });
  return { id: d.id, planId: d.planId, optionId: d.optionId, title: d.title, totalPoints: d.totalPoints, expiresAt: isoIn(0, new Date().getHours() + 1, new Date().getMinutes()) };
});

handle(subscriptions.detected, () => {
  const tracked = new Set(state.get().subs.map((s) => s.id));
  return DETECTED.map(({ plan: _p, renewsInDays: _r, ...d }) => ({ ...d, tracked: tracked.has(d.id) }));
});

handle(subscriptions.track, ({ body }) => {
  const picked = DETECTED.filter((d) => body.ids.includes(d.id));
  if (!picked.length) fail(404, 'not_found', 'Nothing to track.');
  const st = state.update((s) => {
    for (const d of picked) {
      const existing = s.subs.find((x) => x.id === d.id);
      const rec: SubRec = {
        id: d.id,
        name: d.name,
        logo: d.logo,
        category: d.category,
        plan: d.plan,
        status: 'active',
        renewsOn: dayIn(d.renewsInDays),
        startedOn: addMonths(d.lastChargedOn, -cycleMonths(d.cycle) * (d.charges - 1)),
        payWithPoints: false,
        card: CARD(d.card.last4 === '8817' ? 'card_atlas' : 'card_burgundy'),
        lastUsedDaysAgo: null,
        pause: null,
        cancel: null,
        source: 'card',
        heldRenewsOn: null,
      };
      if (existing) Object.assign(existing, rec);
      else s.subs.push(rec);
      for (let k = 0; k < Math.min(d.charges, 6); k++) {
        s.renewals.push({ id: `rn_${d.id}_${k}`, subId: d.id, on: addMonths(d.lastChargedOn, -cycleMonths(d.cycle) * k), amountInr: d.amountInr, points: 0, inr: d.amountInr, via: `${d.card.name.replace(' Credit Card', ' Credit Card')} •••• ${d.card.last4}` });
      }
    }
  });
  return { tracked: st.subs.filter((s) => body.ids.includes(s.id)).map(view) };
});

/* ------------------------------------------------------------------ checkout */

onPaid('subscription', (refId, intent) => {
  const d = state.get().drafts[refId] ?? fail(409, 'draft_expired', 'This purchase expired. Start again.');
  const p = planById(d.planId)!;
  const o = p.options.find((x) => x.id === d.optionId)!;
  const cycle: Sub['plan']['cycle'] = o.months >= 12 ? 'yearly' : o.months >= 3 ? 'quarterly' : 'monthly';
  const today = todayIso();
  const card = CARD(intent.split.cardId ?? 'card_burgundy');
  const via = intent.split.inr === 0 ? 'EDGE REWARD Points' : intent.split.points > 0 ? `Points + ${card.name} •••• ${card.last4}` : `${card.name} •••• ${card.last4}`;
  const orderId = newId('so');
  state.update((s) => {
    const rec: SubRec = {
      id: p.id,
      name: p.name,
      logo: p.logo,
      category: p.category,
      plan: { name: o.tier, priceInr: o.priceInr, cycle, features: o.features },
      status: 'active',
      renewsOn: addMonths(today, o.months),
      startedOn: today,
      payWithPoints: d.autoRenewWithPoints,
      card,
      lastUsedDaysAgo: null,
      pause: null,
      cancel: null,
      source: 'edge',
      heldRenewsOn: null,
    };
    const i = s.subs.findIndex((x) => x.id === p.id);
    if (i >= 0) s.subs[i] = rec;
    else s.subs.push(rec);
    s.renewals.push({ id: orderId, subId: p.id, on: today, amountInr: o.priceInr, points: intent.split.points, inr: intent.split.inr, via });
    delete s.drafts[refId];
  });
  const renews = addMonths(today, o.months);
  recordOrder({
    id: orderId,
    kind: 'subscription',
    title: d.title,
    subtitle: `Subscription · ${o.tier} · renews ${o.months >= 10 ? fmtDate(renews) : fmtDayMonth(renews)}`,
    image: p.logo,
    status: { code: 'active', label: 'Active', tone: 'success' },
    paid: { points: intent.split.points, inr: intent.split.inr },
    createdAt: nowIso(),
    href: `/subscriptions/${p.id}`,
  });
  notify({ kind: 'order', title: `${p.name} is active`, body: `${o.name}. Activation link sent to your email and mobile.`, href: `/subscriptions/${p.id}`, image: p.logo });
  return { orderId, href: `/subscriptions/${p.id}?new=1`, title: d.title };
});

/* ------------------------------------------------------------------ providers */

provide('home.subscriptions', (): HomeFeed['subscriptions'] => {
  const items = list();
  const active = items.filter((s) => s.status === 'active');
  const ins = insight(items);
  return {
    monthlyInr: active.reduce((a, s) => a + s.monthlyInr, 0),
    items: active.map((s) => ({ id: s.id, name: s.name, logo: s.logo, amountInr: s.monthlyInr, renewsOn: s.renewsOn!, href: s.href })),
    insight: ins ? { text: ins.text, href: ins.href } : null,
  };
});

provide('search.subscriptions', (q: string): SearchHit[] => {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const hits: SearchHit[] = [];
  for (const s of list()) {
    if (!`${s.name} ${s.plan.name} subscription`.toLowerCase().includes(t)) continue;
    const sub = s.status === 'active' ? `Renews ${fmtDayMonth(s.renewsOn!)} · ₹${s.plan.priceInr.toLocaleString('en-IN')}` : s.status === 'paused' ? 'Paused' : 'Cancelled';
    hits.push({ id: `sub-${s.id}`, type: 'subscription', title: s.name, subtitle: `Your subscription · ${sub}`, image: s.logo, href: s.href, price: null });
  }
  for (const p of PLANS) {
    if (hits.some((h) => h.id === `sub-${p.id}`)) continue;
    if (!`${p.name} ${p.tagline} ${p.category}`.toLowerCase().includes(t)) continue;
    hits.push({ id: `plan-${p.id}`, type: 'subscription', title: `${p.name} with points`, subtitle: p.tagline, image: p.logo, href: p.href, price: p.from });
  }
  if (/(subscri|renewal|ott)/.test(t)) hits.unshift({ id: 'sub-home', type: 'subscription', title: 'Your subscriptions', subtitle: 'Every renewal in one place', image: null, href: '/subscriptions', price: null });
  return hits;
});
