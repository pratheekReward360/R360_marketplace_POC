import { search, type SearchHit } from '@edge/api';
import { fail, handle } from '../runtime';
import { providers } from '../providers';
import { correctWord } from '../catalogue/words';

/**
 * Global search. Every journey feeds results with `provide('search.<domain>', (q) => SearchHit[])`;
 * this domain merges them with built-in "go to" pages, ranks, de-duplicates and groups them.
 */

type HitType = SearchHit['type'];

const GROUPS: { type: HitType; label: string }[] = [
  { type: 'product', label: 'Reward Store' },
  { type: 'page', label: 'Go to' },
  { type: 'help', label: 'Help' },
];

/** Built-in pages: always searchable, even before a journey registers its own results. */
const PAGES: { id: string; title: string; subtitle: string; href: string; keys: string }[] = [
  { id: 'points', title: 'My Points', subtitle: 'Balance, expiring points and ways to earn', href: '/points', keys: 'points balance edge reward wallet' },
  { id: 'points-history', title: 'Points history', subtitle: 'Every point earned and redeemed', href: '/points/history', keys: 'statement transactions earned redeemed ledger' },
  { id: 'points-expiring', title: 'Expiring points', subtitle: 'Use them before they expire', href: '/points/expiring', keys: 'expiry expire lapse' },
  { id: 'points-earn', title: 'Ways to earn', subtitle: 'Card spends, referrals, milestones', href: '/points/earn', keys: 'earn more refer referral friend code' },
  { id: 'points-tier', title: 'Your Burgundy tier', subtitle: 'Benefits and milestone bonus', href: '/points/tier', keys: 'tier burgundy milestone benefits lounge' },
  { id: 'orders', title: 'My orders', subtitle: 'Everything you bought', href: '/orders', keys: 'orders purchases track delivery' },
  { id: 'store', title: 'Reward Store', subtitle: 'Phones, fashion, home and more', href: '/store', keys: 'store shop products buy redeem' },
  { id: 'aha', title: 'Ask AHA!', subtitle: 'Your EDGE assistant', href: '/aha', keys: 'aha assistant ai chat help plan' },
  { id: 'account', title: 'My account', subtitle: 'Profile, cards and preferences', href: '/account', keys: 'account profile settings' },
  { id: 'addresses', title: 'Addresses', subtitle: 'Delivery addresses', href: '/account/addresses', keys: 'address delivery pincode home work' },
  { id: 'cards', title: 'My Axis cards', subtitle: 'Cards that earn points', href: '/account/cards', keys: 'cards credit debit burgundy atlas' },
  { id: 'preferences', title: 'Preferences', subtitle: 'Notifications, language, motion', href: '/account/preferences', keys: 'preferences settings notifications language' },
  { id: 'notifications', title: 'Notifications', subtitle: 'Alerts and updates', href: '/notifications', keys: 'notifications alerts inbox' },
  { id: 'help', title: 'Help centre', subtitle: 'FAQs and service requests', href: '/help', keys: 'help support faq customer care' },
  { id: 'contact', title: 'Contact us', subtitle: 'Raise a service request', href: '/help/contact', keys: 'contact complaint request ticket call phone' },
  { id: 'terms', title: 'Terms and conditions', subtitle: 'EDGE REWARDS terms', href: '/legal/terms', keys: 'terms conditions legal t&c' },
  { id: 'privacy', title: 'Privacy policy', subtitle: 'How we use your data', href: '/legal/privacy', keys: 'privacy data policy' },
];

const TRENDING = ['iPhone', 'Perfume', 'Watches', 'Headphones', 'Air fryer', 'Expiring points'];

const VOCAB = [
  'iPhone', 'AirPods', 'Smart watch', 'Headphones', 'Bottle', 'Sunglasses', 'Perfume',
  'Watches', 'Suitcases', 'Air fryer', 'Board games', 'Backpack',
  'Points history', 'Expiring points', 'Refer a friend', 'My orders', 'Cancel order', 'Refund',
];

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Higher is better; 0 = no match. Every query word must appear somewhere. */
function score(q: string, title: string, rest: string) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return 0;
  const t = norm(title);
  const r = norm(rest);
  let s = 0;
  for (const w of words) {
    if (t.startsWith(w)) s += 6;
    else if (t.split(' ').some((x) => x.startsWith(w))) s += 4;
    else if (t.includes(w)) s += 2;
    else if (r.split(' ').some((x) => x.startsWith(w))) s += 1;
    else return 0;
  }
  if (t === norm(q)) s += 10;
  return s;
}

function pageHits(q: string): (SearchHit & { _s: number })[] {
  return PAGES.map((p) => ({ p, s: score(q, p.title, `${p.subtitle} ${p.keys}`) }))
    .filter((x) => x.s > 0)
    .map(({ p, s }) => ({ id: `page-${p.id}`, type: 'page' as const, title: p.title, subtitle: p.subtitle, image: null, href: p.href, price: null, _s: s }));
}

async function journeyHits(q: string, onFail: () => void): Promise<(SearchHit & { _s: number })[]> {
  const out: (SearchHit & { _s: number })[] = [];
  // One journey failing never breaks search, but the page says so.
  const found = await Promise.all(providers<(q: string) => SearchHit[] | Promise<SearchHit[]>>('search.').map(async (fn) => { try { return (await fn(q)) ?? []; } catch { onFail(); return []; } }));
  for (const hits of found) {
    hits.forEach((h, i) => {
      // Providers return their best first; keep their order but rank text matches higher.
      const s = Math.max(score(q, h.title, h.subtitle), 1) + Math.max(0, 3 - i * 0.2);
      out.push({ ...h, _s: s });
    });
  }
  return out;
}

async function allHits(q: string, onFail: () => void, type?: HitType) {
  const seen = new Set<string>();
  return [...(await journeyHits(q, onFail)), ...pageHits(q)]
    .filter((h) => (type ? h.type === type : true))
    .filter((h) => {
      const k = `${h.type}:${h.href}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => b._s - a._s);
}

const strip = ({ _s, ...h }: SearchHit & { _s: number }): SearchHit => {
  void _s;
  return h;
};

const VOCAB_WORDS = new Set([...VOCAB, ...PAGES.flatMap((p) => [p.title, p.keys])].flatMap((t) => norm(t).split(' ')).filter((w) => w.length > 3));

/** Hits for what was typed; if there are none, for the nearest spelling. */
async function findAll(q: string, type?: HitType) {
  let incomplete = false;
  const onFail = () => (incomplete = true);
  const direct = await allHits(q, onFail, type);
  if (direct.length) return { hits: direct, corrected: null, incomplete };
  // "No results" would be untrue when part of the site didn't answer.
  if (incomplete) fail(503, 'search_unavailable', 'Search is not answering right now.');
  const words = norm(q).split(' ');
  const fixed = words.map((w) => correctWord(w, VOCAB_WORDS)).join(' ');
  const hits = fixed === norm(q) ? [] : await allHits(fixed, onFail, type);
  return { hits, corrected: hits.length ? fixed : null, incomplete };
}

handle(search.query, async ({ query }) => {
  const { hits, corrected, incomplete } = await findAll(query.q, query.type);
  const groups = GROUPS.map((g) => ({ type: g.type, label: g.label, items: hits.filter((h) => h.type === g.type).slice(0, query.type ? 50 : 8).map(strip) })).filter((g) => g.items.length);
  // Strongest group first, keeping the natural order for ties.
  const best = (g: (typeof groups)[number]) => Math.max(...hits.filter((h) => h.type === g.type).map((h) => h._s));
  groups.sort((a, b) => best(b) - best(a));
  return { q: query.q, corrected, incomplete, total: hits.length, groups };
});

handle(search.suggest, async ({ query }) => {
  const q = norm(query.q);
  if (!q) return { suggestions: TRENDING.slice(0, 5), hits: [] };
  const near = correctWord(q.split(' ').at(-1)!, VOCAB_WORDS);
  const hits = (await findAll(q)).hits.slice(0, 5).map(strip);
  const fromVocab = VOCAB.filter((v) => norm(v).startsWith(q) || norm(v).split(' ').includes(near) || norm(v).split(' ').some((w) => w.startsWith(q)));
  const fromHits = hits.map((h) => h.title).filter((t) => t.length <= 40);
  const seen = new Set<string>([q]);
  const suggestions = [...fromVocab, ...fromHits]
    .filter((t) => {
      const k = norm(t);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 6);
  return { suggestions, hits };
});

handle(search.trending, () => ({
  terms: TRENDING,
  shortcuts: [
    { id: 'store', title: 'Reward Store', icon: 'bag', href: '/store' },
    { id: 'points', title: 'My Points', icon: 'sparkles', href: '/points' },
    { id: 'orders', title: 'My orders', icon: 'package', href: '/orders' },
  ],
}));
