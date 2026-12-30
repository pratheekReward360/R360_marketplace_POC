import { search, type SearchHit } from '@edge/api';
import { handle } from '../runtime';
import { providers } from '../providers';

/**
 * Global search. Every journey feeds results with `provide('search.<domain>', (q) => SearchHit[])`;
 * this domain merges them with built-in "go to" pages, ranks, de-duplicates and groups them.
 */

type HitType = SearchHit['type'];

const GROUPS: { type: HitType; label: string }[] = [
  { type: 'trip', label: 'Your trips' },
  { type: 'flight', label: 'Flights' },
  { type: 'hotel', label: 'Hotels' },
  { type: 'experience', label: 'Experiences' },
  { type: 'product', label: 'Reward Store' },
  { type: 'voucher', label: 'Gift vouchers' },
  { type: 'deal', label: 'Grab Deals' },
  { type: 'transfer', label: 'Points/Miles Transfer' },
  { type: 'bill', label: 'Bill Pay' },
  { type: 'subscription', label: 'Subscriptions' },
  { type: 'page', label: 'Go to' },
  { type: 'help', label: 'Help' },
];

/** Built-in pages: always searchable, even before a journey registers its own results. */
const PAGES: { id: string; title: string; subtitle: string; href: string; keys: string }[] = [
  { id: 'points', title: 'My Points', subtitle: 'Balance, expiring points and ways to earn', href: '/points', keys: 'points balance edge reward wallet' },
  { id: 'points-history', title: 'Points history', subtitle: 'Every point earned, redeemed and transferred', href: '/points/history', keys: 'statement transactions earned redeemed ledger' },
  { id: 'points-expiring', title: 'Expiring points', subtitle: 'Use them before they expire', href: '/points/expiring', keys: 'expiry expire lapse' },
  { id: 'points-earn', title: 'Ways to earn', subtitle: 'Card spends, Grab Deals, referrals', href: '/points/earn', keys: 'earn more refer referral friend code' },
  { id: 'points-tier', title: 'Your Burgundy tier', subtitle: 'Benefits and milestone bonus', href: '/points/tier', keys: 'tier burgundy milestone benefits lounge' },
  { id: 'orders', title: 'My orders', subtitle: 'Everything you bought or booked', href: '/orders', keys: 'orders purchases bookings track' },
  { id: 'trips', title: 'My trips', subtitle: 'Upcoming and past bookings', href: '/trips', keys: 'trips bookings pnr itinerary' },
  { id: 'vouchers-wallet', title: 'My vouchers', subtitle: 'Codes and PINs for vouchers you bought', href: '/vouchers/wallet', keys: 'voucher codes gift card wallet pin' },
  { id: 'travel', title: 'Book flights', subtitle: 'Travel EDGE · zero convenience fee', href: '/travel', keys: 'flight flights fly air ticket travel edge' },
  { id: 'hotels', title: 'Book hotels', subtitle: 'Travel EDGE · pay with points', href: '/travel/hotels', keys: 'hotel hotels stay room resort' },
  { id: 'experiences', title: 'Experiences', subtitle: 'Tickets, tours and dining', href: '/travel/experiences', keys: 'experience tours activities things to do' },
  { id: 'store', title: 'Reward Store', subtitle: '500+ products with points', href: '/store', keys: 'store shop products buy redeem' },
  { id: 'vouchers', title: 'Gift vouchers', subtitle: '200+ brands, delivered instantly', href: '/vouchers', keys: 'voucher vouchers gift card brands' },
  { id: 'deals', title: 'Grab Deals', subtitle: 'Cashback or 5X points at 300+ brands', href: '/deals', keys: 'deals offers cashback discount grab' },
  { id: 'miles', title: 'Points/Miles Transfer', subtitle: 'Move EDGE Miles to airline and hotel partners', href: '/miles', keys: 'transfer miles airline partner krisflyer maharaja club bonvoy' },
  { id: 'bills', title: 'Bill Pay', subtitle: 'Electricity, mobile, FASTag and more on BBPS', href: '/bills', keys: 'bill bills pay electricity mobile recharge fastag bbps utility' },
  { id: 'card-bill', title: 'Pay credit card bill with points', subtitle: 'Use points on your Axis card bill', href: '/bills/card', keys: 'credit card bill pay statement due' },
  { id: 'subscriptions', title: 'Subscriptions', subtitle: 'Netflix, Spotify and more in one place', href: '/subscriptions', keys: 'subscription subscriptions ott netflix spotify renew' },
  { id: 'aha', title: 'Ask AHA!', subtitle: 'Your EDGE assistant', href: '/aha', keys: 'aha assistant ai chat help plan' },
  { id: 'account', title: 'My account', subtitle: 'Profile, cards and preferences', href: '/account', keys: 'account profile settings' },
  { id: 'addresses', title: 'Addresses', subtitle: 'Delivery addresses', href: '/account/addresses', keys: 'address delivery pincode home work' },
  { id: 'travellers', title: 'Saved travellers', subtitle: 'Names, dates of birth, passports', href: '/account/travellers', keys: 'traveller travellers passport family' },
  { id: 'cards', title: 'My Axis cards', subtitle: 'Cards that earn points', href: '/account/cards', keys: 'cards credit debit burgundy atlas' },
  { id: 'memberships', title: 'Loyalty memberships', subtitle: 'Linked airline and hotel programmes', href: '/account/memberships', keys: 'membership loyalty frequent flyer link programme' },
  { id: 'preferences', title: 'Preferences', subtitle: 'Notifications, language, motion', href: '/account/preferences', keys: 'preferences settings notifications language' },
  { id: 'notifications', title: 'Notifications', subtitle: 'Alerts and updates', href: '/notifications', keys: 'notifications alerts inbox' },
  { id: 'help', title: 'Help centre', subtitle: 'FAQs and service requests', href: '/help', keys: 'help support faq customer care' },
  { id: 'contact', title: 'Contact us', subtitle: 'Raise a service request', href: '/help/contact', keys: 'contact complaint request ticket call phone' },
  { id: 'terms', title: 'Terms and conditions', subtitle: 'EDGE REWARDS programme terms', href: '/legal/terms', keys: 'terms conditions legal t&c' },
  { id: 'privacy', title: 'Privacy policy', subtitle: 'How we use your data', href: '/legal/privacy', keys: 'privacy data policy' },
];

const TRENDING = ['Goa flights', 'iPhone', 'Amazon voucher', 'Pay card bill', 'KrisFlyer', 'Netflix', 'Expiring points'];

const VOCAB = [
  'Goa flights', 'Goa hotels', 'Delhi flights', 'Dubai', 'Bangkok', 'Singapore Airlines', 'IndiGo', 'Air India', 'Marriott', 'Taj hotels',
  'iPhone', 'AirPods', 'Smart watch', 'Headphones', 'Bottle', 'Sunglasses', 'Perfume',
  'Amazon voucher', 'Flipkart voucher', 'Myntra', "Domino's", 'Swiggy', 'Zomato', 'bigbasket', 'Starbucks', 'BookMyShow',
  'Pay card bill', 'Electricity bill', 'Mobile recharge', 'FASTag', 'Netflix', 'Spotify', 'YouTube Premium',
  'KrisFlyer', 'Maharaja Club', 'Marriott Bonvoy', 'Points history', 'Expiring points', 'Refer a friend', 'My orders', 'Cancel booking', 'Refund',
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

function journeyHits(q: string): (SearchHit & { _s: number })[] {
  const out: (SearchHit & { _s: number })[] = [];
  for (const fn of providers<(q: string) => SearchHit[]>('search.')) {
    let hits: SearchHit[] = [];
    try {
      hits = fn(q) ?? [];
    } catch {
      continue; // one journey failing never breaks search
    }
    hits.forEach((h, i) => {
      // Providers return their best first; keep their order but rank text matches higher.
      const s = Math.max(score(q, h.title, h.subtitle), 1) + Math.max(0, 3 - i * 0.2);
      out.push({ ...h, _s: s });
    });
  }
  return out;
}

function allHits(q: string, type?: HitType) {
  const seen = new Set<string>();
  return [...journeyHits(q), ...pageHits(q)]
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

handle(search.query, ({ query }) => {
  const hits = allHits(query.q, query.type);
  const groups = GROUPS.map((g) => ({ type: g.type, label: g.label, items: hits.filter((h) => h.type === g.type).slice(0, query.type ? 50 : 8).map(strip) })).filter((g) => g.items.length);
  // Strongest group first, keeping the natural order for ties.
  const best = (g: (typeof groups)[number]) => Math.max(...hits.filter((h) => h.type === g.type).map((h) => h._s));
  groups.sort((a, b) => best(b) - best(a));
  return { q: query.q, total: hits.length, groups };
});

handle(search.suggest, ({ query }) => {
  const q = norm(query.q);
  if (!q) return { suggestions: TRENDING.slice(0, 5), hits: [] };
  const hits = allHits(q).slice(0, 5).map(strip);
  const fromVocab = VOCAB.filter((v) => norm(v).startsWith(q) || norm(v).split(' ').some((w) => w.startsWith(q)));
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
    { id: 'flights', title: 'Flights', icon: 'plane', href: '/travel' },
    { id: 'vouchers', title: 'Vouchers', icon: 'gift', href: '/vouchers' },
    { id: 'card-bill', title: 'Card bill', icon: 'credit-card', href: '/bills/card' },
    { id: 'orders', title: 'My orders', icon: 'package', href: '/orders' },
  ],
}));
