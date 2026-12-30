// AHA! mock back end — a scripted stand-in for the real LLM agent.
//
// Each intent builds a `Turn`: a list of events with realistic delays (steps that run and finish, text in
// natural chunks, cards, actions, follow-up chips). Intents read live data from other domains through
// `internal(...)` (wallet, store, orders) and fall back to sensible values when a
// domain is not built yet. The real back end replaces `route()` with the model + tools and keeps the
// same event protocol (see packages/api/src/contract/aha.ts).
//
// Demo hooks: put "#error" in a message to see a failed tool + retry (the retry succeeds).

import { account, aha, orders, store, wallet, type SearchHit } from '@edge/api';
import { DEFAULT_POINTS_PER_ITEM, fmtDay, fmtDayMonth, fmtINR, fmtNum, inrToPoints, pointsToInr, startSplit } from '@edge/core';
import { fail, handle, handleStream, internal, sleep } from '../runtime';
import { newId, nowIso, slice } from '../slice';
import { providers } from '../providers';
import { ordersSlice } from '../shared/orders';
import { dayIn, daysFromNow, isoIn, paginate } from '../util';

type Ev = aha.Event;
type Action = aha.Action;
type Card = aha.Card;
type Topic = aha.Topic;
type Conversation = aha.Conversation;
type Message = aha.Message;

const NEW_TITLE = 'New chat';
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
    this.beats.push({ wait: 220, ev: { type: 'suggestions', suggestions: [...new Set(list)].slice(0, 6) } });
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

/** Someone AHA! remembers a birthday for: always three weeks away. */
const RIYA_BORN = `1992-${dayIn(21).slice(5)}`;

const settingsSlice = slice<aha.Settings>('aha.settings', () => ({
  permissions: [
    rule('price-alerts', 'shopping', 'Watch prices on things you like', 'Tell you when a price drops. Never buys on its own.', true),
    rule('order-updates', 'shopping', 'Follow your deliveries', 'Tell you when an order ships, runs late or arrives.', true),
    rule('expiring-points', 'points', 'Use points before they expire', 'Redeem expiring points for your top pick, with a day’s notice.', true),
  ],
  limits: { perActionPoints: 2000, monthlyPoints: 10000, usedThisMonth: 0 },
  confirmations: [
    rule('gifts', 'safety', 'Gifts and anything sent to someone else', 'You always check the name and message.', true, true),
    rule('card', 'safety', 'Anything charged to your card', 'On its own, AHA! only ever uses points.', true, true),
    rule('non-refundable', 'safety', 'Anything that can’t be returned', 'Ask even when it’s within your limits.', true),
    rule('new-brand', 'safety', 'First time with a new brand', 'Ask before using a brand you haven’t used before.', false),
  ],
  quietHours: { enabled: true, from: '22:00', to: '07:00' },
  memory: {
    enabled: true,
    facts: [
      { id: 'f1', text: `Riya’s birthday is on ${fmtDayMonth(nextBirthday(RIYA_BORN))}` },
      { id: 'f2', text: 'Prefers deliveries at the weekend' },
      { id: 'f3', text: 'Wears UK 9 shoes' },
    ],
  },
}));

interface WatchState {
  items: aha.WatchItem[];
  alerts: aha.WatchAlert[];
}

function watchSeed(): WatchState {
  const year = new Date().getFullYear();
  return {
    items: [
      {
        id: 'w_expiring',
        kind: 'expiring_points',
        title: '2,400 points expiring',
        subtitle: `First 1,400 on ${fmtDay(`${year}-12-31T10:00:00`)}`,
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
        id: 'w_price_philips-smart-wifi-hero',
        kind: 'price_alert',
        title: 'Philips Smart Wi-Fi Hero lamp',
        subtitle: 'Reward Store · 28,450 pts now',
        rule: 'Tell me if it drops below 25,000 pts',
        logo: null,
        image: null,
        icon: 'tag',
        status: { code: 'watching', label: 'Daily', tone: 'neutral' },
        href: '/store/p/philips-smart-wifi-hero',
        since: isoIn(-7, 18, 30),
        paused: false,
      },
    ],
    alerts: [
      {
        id: 'al_expiring',
        watchId: 'w_expiring',
        at: isoIn(-1, 9, 30),
        kind: 'needs_you',
        title: `1,400 points expire on ${fmtDay(`${year}-12-31T10:00:00`)}`,
        body: 'Enough for a treat from the Reward Store. Want to use them?',
        did: [],
        logo: null,
        image: null,
        icon: 'clock',
        href: '/points/expiring',
        cta: 'Use them',
        overnight: false,
      },
      {
        id: 'al_delivered',
        watchId: null,
        at: isoIn(-3, 13, 41),
        kind: 'heads_up',
        title: 'Your Puma order was delivered',
        body: 'You can return or exchange it within 10 days.',
        did: [],
        logo: null,
        image: null,
        icon: 'bag',
        href: '/orders/ord_PMA3',
        cta: 'See order',
        overnight: false,
      },
      {
        id: 'al_used',
        watchId: 'w_expiring',
        at: isoIn(-9, 20, 2),
        kind: 'acted',
        title: 'I used 1,250 expiring points for you',
        body: 'They were about to lapse, so I redeemed them for Himalaya water wipes. The order is in My orders.',
        did: [
          { at: isoIn(-10, 9, 0), text: 'Told you the points would be used the next day' },
          { at: isoIn(-9, 20, 1), text: 'Checked the points were still unused' },
          { at: isoIn(-9, 20, 2), text: 'Redeemed 1,250 points for Himalaya water wipes' },
        ],
        logo: null,
        image: null,
        icon: 'bag',
        href: '/orders/ord_WPS1',
        cta: 'See order',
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


interface Live {
  points: number;
  firstName: string;
}
async function live(): Promise<Live> {
  const w = await safe(() => internal(wallet.getWallet), null);
  const me = await safe(() => internal(account.me), null);
  return { points: w?.points ?? 48250, firstName: me?.firstName ?? 'Aarav' };
}

// ───────────────────────── Intents ─────────────────────────

interface Ctx {
  text: string;
  q: string;
  convo: Conversation;
  live: Live;
}

/** Points limit the customer gave ("under 40,000 points"), from this message or earlier in the chat. */
function budgetOf(ctx: Ctx): number | null {
  const read = (q: string) => {
    const m = q.toLowerCase().match(/(?:under|below|within|max|up to|budget of|with)\s*₹?\s*([\d,]+)\s*(k)?/);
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

// ── Shop with points ──
/** "Tell me when it drops": a price alert on a Reward Store product (never buys anything). */
function priceWatchAction(x: { id: string; name: string; price: { points: number } }): Action {
  const now = x.price.points;
  const below = Math.floor((now * 0.9) / 100) * 100;
  return confirm(
    `watch-price:${x.id}:${below}`,
    'Watch the price',
    {
      title: 'Watch this price for you?',
      body: `I’ll check every day and tell you if it drops below ${fmtNum(below)} points. I won’t buy anything.`,
      lines: [
        ['Product', x.name],
        ['Now', `${fmtNum(now)} pts`],
        ['Tell me below', `${fmtNum(below)} pts`],
      ],
      cta: 'Start watching',
      note: 'Stop any time from AHA! is watching.',
    },
    { style: 'secondary', icon: 'bell' },
  );
}

// ── Best use of points ──
async function bestUse(ctx: Ctx) {
  const { points } = ctx.live;
  const [all, offers] = await Promise.all([products({ maxPoints: points }), products({ maxPoints: points, collection: 'deals' })]);
  const picks = variety(all, 2);
  const saving = Math.max(0, ...offers.map((x) => (x.usualPoints ? Math.round((1 - x.price.points / x.usualPoints) * 100) : 0)));
  const t = new Turn('Best use of my points', 'points');
  t.step('wallet', 'Reading your balance', 600, `${fmtNum(points)} pts`, 'wallet.get').step('catalog', 'Comparing ways to redeem', 1150, 'Store offers and products', 'rewards.catalog');
  const options: Omit<aha.OptionsCard['options'][number], 'rank'>[] = [
    ...(saving > 0
      ? [{ id: 'offers', title: 'Offers in the Reward Store', subtitle: offers.slice(0, 2).map((x) => x.name.split(',')[0]).join(', '), logo: null, image: null, icon: 'tag', value: `Up to ${saving}% less`, score: 1, note: 'Fewer points than usual this week.', tone: 'brand' as const, badge: { label: 'Best value', tone: 'brand' as const }, price: null, href: '/store/c/all?collection=deals' }]
      : []),
    { id: 'store', title: 'Something from the Reward Store', subtitle: picks.length ? `${picks.map((x) => x.name.split(',')[0]).join(', ')} and more` : 'Brands you know', logo: null, image: null, icon: 'bag', value: '₹0.20 / pt', score: 0.8, note: 'Delivered free.', tone: 'neutral', badge: null, price: null, href: '/store' },
  ];
  t.card({
    type: 'options',
    id: 'opt_best_use',
    eyebrow: 'Best use',
    title: 'Where your points go furthest',
    subtitle: `${fmtNum(points)} pts (worth ${fmtINR(pointsToInr(points))})`,
    metric: 'What each point gets you',
    options: options.map((o, i) => ({ ...o, rank: i + 1 })),
    actions: [
      saving > 0 ? link('see-offers', 'See store offers', '/store/c/all?collection=deals', { style: 'primary', icon: 'tag' }) : link('open-store', 'Open the Reward Store', '/store', { style: 'primary', icon: 'bag' }),
      prompt('shop-points', 'Shop with my points', 'What can I buy with my points?', { style: 'secondary', icon: 'bag' }),
    ],
  });
  t.say(saving > 0 ? 'Store offers cost fewer points than usual. Everywhere else a point is worth ₹0.20.' : 'A point is worth ₹0.20 on every product, so pick what you’ll use.');
  t.suggest(['What can I buy with my points?', 'Gift ideas for Riya', 'Which points expire soon?']);
  return t;
}

// ── Reward Store ──
type Pick = store.ProductSummary;
async function products(query: { q?: string; maxPoints?: number; collection?: 'deals' }): Promise<Pick[]> {
  const list = await safe(async () => (await internal(store.listProducts, { query: { ...query, limit: 40 } })).items, [] as Pick[]);
  return list.filter((x) => x.stock !== 'out_of_stock');
}
/** The first product from each category in turn, so a short list never shows four of the same thing. */
function variety(list: Pick[], n: number) {
  const seen = new Set<string>();
  const firsts = list.filter((x) => !seen.has(x.category) && seen.add(x.category));
  return [...firsts, ...list.filter((x) => !firsts.includes(x))].slice(0, n);
}
const SHOP = /\b(buy|shop|shopping|store|products?|purchase)\b/;
/** Not a shopping question, or something EDGE doesn’t sell: these go to the other intents or the fallback. */
const NOT_SHOP = /gift|birthday|present|subscri|flight|hotel|ticket|trip|\bbill|insurance|\border|deliver|return|refund|where is/;
const FILLER = new Set(
  'a an the i me my mine we our you your some any something anything thing things what whats which can could should do does is are will would to for with using use of on in at from and or under below within max up budget points point pts rupees rs inr cash buy shop shopping store reward edge product products purchase want need looking look find show get give suggest recommend please good best nice new top around about have this that there it aha'.split(' '),
);
/** What the customer is shopping for, without the words around it ("find headphones under 30,000 points" → "headphones"). */
const wanted = (q: string) =>
  q
    .replace(/[₹]?\s*\d[\d,]*\s*k?\b/g, ' ')
    .replace(/[^a-z\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !FILLER.has(w))
    .map((w) => (/^(shoes?|sneakers?|trainers)$/.test(w) ? 'footwear' : w))
    .join(' ');

async function findProducts(ctx: Ctx) {
  const said = budgetOf({ ...ctx, convo: { ...ctx.convo, messages: [] } });
  const cap = said && /₹|rupee|\brs\b|\binr\b/.test(ctx.q) ? inrToPoints(said) : said;
  const item = wanted(ctx.q);
  const limit = cap ? { maxPoints: cap } : {};
  let found = item ? await products({ q: item, ...limit }) : [];
  if (item && !found.length && /s$/.test(item)) found = await products({ q: item.replace(/s$/, ''), ...limit });
  return { item, cap, found };
}

/** Products as rows of an options card, each with the member's own way to pay. */
const productOptions = (list: Pick[], points: number): aha.OptionsCard['options'] =>
  list.map((x, i) => {
    const split = startSplit(DEFAULT_POINTS_PER_ITEM, x.price.points, points);
    return {
      id: x.id,
      rank: i + 1,
      title: x.name,
      subtitle: `Arrives in ${x.deliveryDays} days`,
      logo: x.image.src,
      image: null,
      icon: null,
      value: `${fmtNum(x.price.points)} pts`,
      score: null,
      note: split.inr > 0 && split.points > 0 ? `or ${fmtNum(split.points)} pts + ${fmtINR(split.inr)}` : split.inr > 0 ? `or ${fmtINR(split.inr)} by card` : 'Your points cover it',
      tone: 'neutral',
      badge: null,
      price: x.price,
      href: x.href,
    };
  });

async function shop(ctx: Ctx, search?: Awaited<ReturnType<typeof findProducts>>) {
  const { points } = ctx.live;
  const { item, cap, found } = search ?? (await findProducts(ctx));
  const matched = found.length > 0;
  const list = matched ? found.slice(0, 4) : variety(await products({ maxPoints: cap ?? points }), 4);
  const t = new Turn(matched ? `Shopping for ${item}`.slice(0, 40) : 'Shop with my points', 'shopping');
  t.step('wallet', 'Reading your balance', 500, `${fmtNum(points)} pts`, 'wallet.get').step('products', 'Looking through the Reward Store', 900, matched ? `${found.length === 40 ? '40+' : found.length} ${found.length === 1 ? 'match' : 'matches'}` : `${list.length} picks`, 'catalog.search');
  if (!list.length) {
    t.say(`Nothing in the Reward Store costs under ${fmtNum(cap ?? points)} points. You can pay part with points and the rest by card on any product.`);
    t.actions([link('open-store', 'Open the Reward Store', '/store', { style: 'primary', icon: 'bag' })]);
    return t;
  }
  const href = `/store/c/all${matched ? `?q=${enc(item)}${cap ? `&max=${cap}` : ''}` : `?max=${cap ?? points}`}`;
  t.card({
    type: 'options',
    id: `opt_store_${(matched ? item : 'picks').replace(/\W+/g, '-').slice(0, 20)}`,
    eyebrow: 'Reward Store',
    title: matched ? `Top picks for ${item}` : 'Picks from the store',
    subtitle: `${fmtNum(points)} pts to spend`,
    metric: 'Full price',
    options: productOptions(list, points),
    actions: [link('see-store', matched && found.length > list.length ? `See all ${item}` : matched ? 'Open in the store' : 'See more in the store', href, { style: 'primary', icon: 'bag' }), priceWatchAction(list[0]!)],
  });
  t.say(item && !matched ? `Nothing in the store matches “${item}” yet, so here are some other picks.` : 'Pick one and I’ll open it. You choose how many points to use.');
  t.suggest([...(matched ? ['What can I buy with my points?'] : ['Find watches under 50,000 points']), 'What’s the best use of my points?', 'Which points expire soon?']);
  return t;
}

// ── Gift ideas ──
function nextBirthday(dob: string) {
  const [, mm, dd] = dob.split('-').map(Number) as [number, number, number];
  const now = new Date();
  const d = new Date(now.getFullYear(), mm - 1, dd, 9, 0, 0);
  if (d.getTime() < now.getTime()) d.setFullYear(d.getFullYear() + 1);
  return d;
}

/** Products that suit the person. The store's own gift search knows who "her", "dad" or "kids" are. */
async function giftIdeas(ctx: Ctx) {
  const { points } = ctx.live;
  const riya = /\briya\b/.test(ctx.q);
  const who = riya ? 'her' : ctx.q.match(/\b(?:for|to)\s+(?:my\s+|a\s+)?([a-z]+)/)?.[1];
  const rupees = Number(ctx.q.match(/₹\s?([\d,]{3,})/)?.[1]?.replace(/,/g, '')) || null;
  const cap = rupees ? inrToPoints(rupees) : (budgetOf(ctx) ?? points);
  let q = who ? `gift for ${who}` : 'gift ideas';
  let found = await products({ q, maxPoints: cap });
  if (!found.length && who) found = await products({ q: (q = 'gift ideas'), maxPoints: cap });
  const list = found.slice(0, 4);
  const t = new Turn(riya ? 'Gift ideas for Riya' : 'Gift ideas', 'shopping');
  if (riya) t.step('date', 'Checking the date', 450, `Birthday on ${fmtDay(nextBirthday(RIYA_BORN))}`, 'calendar.events');
  t.step('wallet', 'Checking your points', 420, `${fmtNum(points)} pts`, 'wallet.get').step('products', 'Looking for gifts in the Reward Store', 900, list.length ? `${found.length === 40 ? '40+' : found.length} ideas` : 'Nothing at that price', 'catalog.search');
  if (!list.length) {
    t.say(`Nothing in the Reward Store costs under ${fmtNum(cap)} points. You can pay part with points and the rest by card on any product.`);
    t.actions([link('open-store', 'Open the Reward Store', '/store', { style: 'primary', icon: 'bag' })]);
    return t;
  }
  t.card({
    type: 'options',
    id: `opt_gift_${riya ? 'riya' : (who ?? 'any')}_${cap}`,
    eyebrow: 'Gift ideas',
    title: riya ? 'Gifts Riya might like' : 'Gifts they might like',
    subtitle: `Up to ${fmtNum(cap)} pts`,
    metric: 'Full price',
    options: productOptions(list, points),
    actions: [link('see-gifts', 'See more gift ideas', `/store/c/all?q=${enc(q)}&max=${cap}`, { style: 'primary', icon: 'gift' })],
  });
  t.say('Pick one and I’ll open it. Gift wrap is free at checkout.');
  t.suggest(['What can I buy with my points?', 'What’s the best use of my points?', 'Which points expire soon?']);
  return t;
}

// ── Expiring points ──
/** The day AHA! uses points that are about to go: two days before, but never before tomorrow. */
function autoUseOn(on: string) {
  const d = new Date(`${on}T10:00:00`);
  d.setDate(d.getDate() - 2);
  const tomorrow = daysFromNow(1);
  return d < tomorrow ? tomorrow : d;
}

async function expiring(ctx: Ctx) {
  const exp = await safe(() => internal(wallet.expiring), null);
  const total = exp?.total ?? 2400;
  const batches = exp?.batches ?? [{ points: 1400, on: `${new Date().getFullYear()}-12-31` }];
  const sugg = exp?.suggestions ?? [];
  const first = batches[0]!;
  const day = (d: string) => fmtDay(`${d}T10:00:00`);
  const t = new Turn('Points expiring soon', 'points');
  t.step('expiry', 'Checking expiry dates', 650, `${fmtNum(total)} pts expire by ${day(batches[batches.length - 1]!.on)}`, 'wallet.expiring').step('match', `Finding things that fit ${fmtNum(total)} points`, 1000, `${sugg.length || 3} good matches`, 'catalog.search');
  const remindOn = autoUseOn(first.on);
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
                body: `On ${fmtDay(remindOn)}, if the ${fmtNum(first.points)} points are still unused, I’ll redeem them for ${pick.title} and send it to you. I’ll message you the day before so you can stop it.`,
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
  t.say(sugg.length ? 'Your oldest points are always used first.' : 'Nothing is about to expire.');
  t.suggest(['What’s the best use of my points?', 'Gift ideas for Riya', 'What can I buy with 10,000 points?']);
  return t;
}

// ── Orders ──
async function trackOrder(_ctx: Ctx) {
  const list = await safe(() => internal(orders.listOrders, { query: { kind: 'store', limit: 1 } } as never), null);
  const last = list?.items[0];
  const o = last ? await safe(() => internal(store.getOrder, { params: { id: last.id } }), null) : null;
  const t = new Turn('My latest order', 'orders');
  if (!last || !o) {
    t.step('orders', 'Finding your orders', 700, 'No store orders yet', 'orders.list');
    t.say('You don’t have a Reward Store order yet. When you do, ask me here and I’ll show where it is.');
    t.actions([link('open-store', 'Browse the store', '/store', { style: 'primary', icon: 'bag' })]);
    t.suggest(['What can I buy with 10,000 points?', 'What’s the best use of my points?']);
    return t;
  }
  const delivered = o.status.code === 'delivered';
  t.step('orders', 'Finding your latest order', 600, last.title, 'orders.list').step('courier', o.courier ? `Checking with ${o.courier.name}` : 'Checking with the store', 900, o.status.label, 'orders.track');
  t.say(
    delivered
      ? `Your latest order, ${last.title}, was delivered${o.deliveredAt ? ` on ${fmtDay(o.deliveredAt)}` : ''}.${o.actions.canReturn && o.actions.returnBy ? ` You can return or exchange it until ${fmtDay(`${o.actions.returnBy}T10:00:00`)}.` : ''}`
      : `Your latest order is ${last.title}. Status: ${o.status.label.toLowerCase()}, due by ${fmtDay(`${o.deliveryBy}T10:00:00`)}.`,
  );
  t.card({
    type: 'status',
    id: `status_${o.id}`,
    eyebrow: 'Order status',
    title: last.title,
    subtitle: `Order ${o.id}`,
    logo: null,
    image: last.image,
    icon: 'bag',
    status: o.status,
    facts: [
      { label: delivered ? 'Delivered' : 'Arriving by', value: fmtDay(delivered && o.deliveredAt ? o.deliveredAt : `${o.deliveryBy}T10:00:00`) },
      { label: 'Delivery to', value: `${o.address.label}, ${o.address.city}` },
      { label: 'Paid', value: [o.payment.paid.points ? `${fmtNum(o.payment.paid.points)} pts` : '', o.payment.paid.inr ? fmtINR(o.payment.paid.inr) : ''].filter(Boolean).join(' + ') },
      ...(o.courier ? [{ label: 'Courier', value: o.courier.name }] : []),
    ],
    timeline: o.tracking.map((x) => ({ title: x.title, sub: x.sub, state: x.state })),
    actions: [link('open-order', 'Open order', last.href, { style: 'primary', icon: 'bag' }), link('all-orders', 'All orders', '/orders', { icon: 'receipt' })],
  });
  t.suggest(['What can I buy with 10,000 points?', 'What’s the best use of my points?', 'Which points expire soon?']);
  return t;
}

// ── Greeting, help, fallback ──
async function greeting(ctx: Ctx) {
  const t = new Turn('Hello', 'general');
  t.say(`Hi ${ctx.live.firstName}. What shall we sort?`);
  t.suggest(['What’s the best use of my points?', 'What can I buy with 10,000 points?', 'Gift ideas for Riya', 'Where is my order?']);
  return t;
}

async function help(_ctx: Ctx) {
  const t = new Turn('What AHA! can do', 'general');
  t.say(
    'I’m your EDGE REWARDS agent. I can:\n\n- Find the best use of your points.\n- Find products in the Reward Store that fit your points.\n- Suggest gifts and track your orders.\n- Watch prices and expiring points, and act within your limits.\n\nI always show what I did, and I ask before spending above your limit.',
  );
  t.actions([link('aha-settings', 'What AHA! may do', '/aha/settings', { style: 'secondary', icon: 'settings' })]);
  t.suggest(['What’s the best use of my points?', 'What can I buy with 10,000 points?', 'Gift ideas for Riya']);
  return t;
}

/** Questions about returning, cancelling or refunding an order. */
async function returnOrder(_ctx: Ctx) {
  const o = ordersSlice.get().find((x) => x.kind === 'store');
  const t = new Turn('Return an order', 'orders');
  if (!o) return t.say('You have no Reward Store orders yet.').actions([link('store', 'Open the Reward Store', '/store', { icon: 'bag' })]);
  t.step('orders', 'Checking your orders', 700, o.status.label, 'orders.list');
  t.say(`Open the order and pick the items. You see the refund before you confirm.\n\nYour latest order is ${o.title}.`);
  t.actions([link('order', 'Open the order', o.href, { style: 'primary', icon: 'bag' }), link('orders', 'My orders', '/orders')]);
  return t.suggest(['Where is my order?', 'What’s the best use of my points?']);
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
    t.say('I can’t do that myself yet, but these may help.');
  } else {
    t.say('I can’t help with that yet. The Help centre may have the answer.');
    t.actions([link('help', 'Help centre', '/help', { icon: 'search' })]);
  }
  t.suggest(['What’s the best use of my points?', 'What can I buy with 10,000 points?', 'Gift ideas for Riya', 'Where is my order?']);
  return t;
}

async function failingTurn(_ctx: Ctx) {
  const t = new Turn('Shop with points', 'shopping');
  t.step('wallet', 'Checking your points', 600, 'Points ready', 'wallet.get').failStep('store', 'Searching the Reward Store', 2200, 'No answer from the store', 'store.search');
  t.error('tool_timeout', 'The Reward Store didn’t answer in time. Nothing was bought or charged.', true);
  return t;
}

// ── Confirm decisions ──
async function decide(ctx: Ctx, a: { id: string; decision: 'confirm' | 'decline'; label: string }) {
  const t = new Turn(ctx.convo.title, (ctx.convo.topic as Topic) ?? 'general');
  if (a.decision === 'decline') {
    t.say('No problem. I haven’t changed anything.');
    t.suggest(['What’s the best use of my points?', 'What can I buy with 10,000 points?']);
    return t;
  }
  const at = nowIso();
  const [kind, ...rest] = a.id.split(':');
  if (kind === 'watch-price') {
    const id = rest[0]!;
    const below = Number(rest[1]) || 0;
    const x = await safe(() => internal(store.getProduct, { params: { id } }), null);
    if (!x) fail(409, 'action_expired', 'That product isn’t in the store any more.');
    const wid = `w_price_${id}`;
    t.step('alert', 'Setting up a price alert', 750, 'Checks every day', 'alerts.create');
    t.say(`Done. I’ll tell you as soon as it drops below ${fmtNum(below)} points.`);
    addWatch({
      id: wid,
      kind: 'price_alert',
      title: x.name,
      subtitle: `Reward Store · ${fmtNum(x.price.points)} pts now`,
      rule: `Tell me if it drops below ${fmtNum(below)} pts`,
      logo: null,
      image: null,
      icon: 'tag',
      status: { code: 'watching', label: 'Daily', tone: 'neutral' },
      href: x.href,
      since: at,
      paused: false,
    });
    t.card({
      type: 'receipt',
      id: `rcpt_${wid}`,
      eyebrow: 'Done',
      title: 'Price alert is on',
      subtitle: 'I won’t buy anything without you',
      status: { code: 'active', label: 'Watching', tone: 'success' },
      lines: [
        { label: 'Product', value: x.name },
        { label: 'Now', value: `${fmtNum(x.price.points)} pts` },
        { label: 'Tell you below', value: `${fmtNum(below)} pts` },
        { label: 'Checks', value: 'Every day' },
      ],
      total: null,
      reference: null,
      at,
      actions: [link('see-watch', 'See everything AHA! watches', '/aha/watch', { icon: 'eye' })],
    });
    t.watch({ id: wid, title: 'Price alert', href: '/aha/watch' });
    t.suggest(['What can I buy with 10,000 points?', 'What’s the best use of my points?']);
    return t;
  }
  if (kind === 'auto-expiring') {
    const exp = await safe(() => internal(wallet.expiring), null);
    const first = exp?.batches[0] ?? { points: 1400, on: `${new Date().getFullYear()}-12-31` };
    const pick = exp?.suggestions.find((s) => s.price.points <= first.points) ?? exp?.suggestions[0];
    const when = autoUseOn(first.on);
    t.step('rule', 'Saving your instruction', 650, `Runs on ${fmtDay(when)}`, 'automations.create');
    watchSlice.update((w) => {
      const x = w.items.find((i) => i.id === 'w_expiring');
      if (x) {
        x.rule = `Redeem for ${pick?.title ?? 'your top pick'} on ${fmtDay(when)}`;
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
    t.suggest(['What’s the best use of my points?', 'Gift ideas for Riya']);
    return t;
  }
  fail(409, 'action_expired', 'That option has expired. Ask again and I’ll set it up.');
}

// ── Router ──
async function route(ctx: Ctx): Promise<Turn> {
  const q = ctx.q;
  if (/#error/.test(q)) return failingTurn(ctx);
  if (SHOP.test(q) && !NOT_SHOP.test(q)) return shop(ctx);
  if (/best (use|way)|make the most|most value|worth the most|what (can|should) i (get|do|redeem)/.test(q)) return bestUse(ctx);
  if (/expir|lapse/.test(q)) return expiring(ctx);
  if (/gift|birthday|present|riya/.test(q)) return giftIdeas(ctx);
  if (/\b(return|refund|replace|cancel|damaged)\b/.test(q)) return returnOrder(ctx);
  if (/track|order|deliver|parcel|package|courier|status|where'?s my|where is my/.test(q)) return trackOrder(ctx);
  if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(q)) return greeting(ctx);
  if (/what can you do|help me|how do(es)? (you|aha)|who are you/.test(q)) return help(ctx);
  // A product named on its own ("headphones under 30,000 points") is a shopping question too.
  if (!NOT_SHOP.test(q)) {
    const search = await findProducts(ctx);
    if (search.found.length) return shop(ctx, search);
  }
  return fallback(ctx);
}

// ───────────────────────── Conversations ─────────────────────────

function summary(c: Conversation): aha.ConversationSummary {
  const lastReply = [...c.messages].reverse().find((m) => m.role === 'assistant');
  const text = lastReply?.parts.find((x) => x.type === 'text');
  const card = lastReply?.parts.find((x) => x.type === 'card');
  const raw = (card?.type === 'card' ? `${card.card.title}${card.card.subtitle ? `, ${card.card.subtitle}` : ''}` : text?.type === 'text' ? text.text : '').replace(/\s+/g, ' ').trim();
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
  return { text, q: text.toLowerCase().replace(/[’']/g, "'"), convo, live: await live() };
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
      ['Find a birthday gift for Riya under 10,000 points', -3, 20, 14],
      ['What can I buy with 10,000 points?', -8, 9, 40],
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
  const exp = await safe(() => internal(wallet.expiring), null);
  const birthday = nextBirthday(RIYA_BORN);
  return {
    greeting: `Hi ${l.firstName}, what shall we sort today?`,
    starters: [
      { id: 'shop', title: 'Shop with 10,000 points', sub: 'Popular picks from the Reward Store', prompt: 'What can I buy with 10,000 points?', icon: 'bag' },
      { id: 'best', title: 'Best use of my points', sub: `${fmtNum(l.points)} pts · worth ${fmtINR(pointsToInr(l.points))}`, prompt: `What’s the best use of my ${fmtNum(l.points)} points?`, icon: 'sparkles' },
      { id: 'gift', title: 'Gift ideas for Riya', sub: `Birthday on ${fmtDayMonth(birthday)}`, prompt: 'Find a birthday gift for Riya under 10,000 points', icon: 'gift' },
      { id: 'expiring', title: 'Points expiring soon', sub: exp ? `${fmtNum(exp.total)} pts to use` : 'Use them before they lapse', prompt: 'Which of my points expire soon?', icon: 'clock' },
      { id: 'order', title: 'Where is my order?', sub: 'Live status and delivery date', prompt: 'Where is my order?', icon: 'receipt' },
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
