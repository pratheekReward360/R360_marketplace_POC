import { vouchers, wallet, type SearchHit } from '@edge/api';
import { fmtNum, isoDay } from '@edge/core';
import { fail, handle, internal } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { A, dayIn, isoIn } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { notify } from '../shared/notifications';

/**
 * Gift cards & e-vouchers mock back end.
 * Catalogue (static) + persistent state: drafts, orders and the voucher wallet (codes).
 * Brand ids used by home: flipkart, croma, dominos, bpcl, barbeque-nation, bigbasket, himalaya.
 * Seeded orders referenced by points history and My orders: vo_DOM1, vo_BB1.
 */

type B = vouchers.VoucherBrand;
type Detail = vouchers.VoucherBrandDetail;
type Code = vouchers.VoucherCode;
type GiftInput = vouchers.GiftInput;
type GiftInfo = vouchers.GiftInfo;
type Mode = 'online' | 'instore' | 'both';

const PTS_PER_INR = 5; // 1 pt = ₹0.20
const price = (inr: number) => ({ points: inr * PTS_PER_INR, inr });

/* ---------------- Catalogue ---------------- */

const CATEGORIES = [
  { id: 'shopping', title: 'Shopping', icon: 'shopping' },
  { id: 'food', title: 'Food & dining', icon: 'food' },
  { id: 'fuel', title: 'Fuel', icon: 'fuel' },
  { id: 'electronics', title: 'Electronics', icon: 'electronics' },
  { id: 'fashion', title: 'Fashion', icon: 'fashion' },
  { id: 'grocery', title: 'Grocery', icon: 'grocery' },
  { id: 'travel', title: 'Travel', icon: 'travel' },
  { id: 'entertainment', title: 'Entertainment', icon: 'entertainment' },
  { id: 'wellness', title: 'Wellness', icon: 'wellness' },
];

interface Seed {
  id: string;
  name: string;
  tagline: string;
  color: string;
  cats: string[];
  mode: Mode;
  amounts: number[];
  popular: number;
  validity: number;
  partial: boolean;
  pin: boolean;
  online?: [label: string, url: string];
  instore?: string;
  badge?: string;
  about: string;
  /** code pattern: A = letter/digit, 9 = digit, anything else is kept */
  pattern?: string;
  extraTerms?: string[];
}

const S: Seed[] = [
  { id: 'flipkart', name: 'Flipkart', tagline: 'Mobiles, fashion, home and more', color: '#2874F0', cats: ['shopping', 'electronics', 'fashion'], mode: 'online', amounts: [500, 1000, 2000, 5000, 10000], popular: 1000, validity: 12, partial: true, pin: true, online: ['flipkart.com or the Flipkart app', 'https://www.flipkart.com'], badge: 'Bestseller', pattern: '9999 9999 9999 9999', about: "India's biggest online store. Use the gift card on anything sold on Flipkart, from phones to groceries." },
  { id: 'amazon', name: 'Amazon Pay', tagline: 'Shop crores of products on Amazon', color: '#FF9900', cats: ['shopping'], mode: 'online', amounts: [250, 500, 1000, 2000, 5000, 10000], popular: 1000, validity: 12, partial: true, pin: false, online: ['amazon.in or the Amazon app', 'https://www.amazon.in'], badge: 'Popular', pattern: 'AAAA-AAAAAA-AAAA', about: 'Adds to your Amazon Pay balance. Use it on Amazon shopping, bill payments, recharges and travel bookings.' },
  { id: 'swiggy', name: 'Swiggy', tagline: 'Food delivery, Instamart and Dineout', color: '#FC8019', cats: ['food', 'grocery'], mode: 'online', amounts: [250, 500, 1000, 2000, 5000], popular: 500, validity: 12, partial: true, pin: true, online: ['the Swiggy app', 'https://www.swiggy.com'], badge: 'Popular', about: 'Pay for food delivery, Instamart groceries and Dineout table bookings across 600+ cities.' },
  { id: 'dominos', name: "Domino's", tagline: 'Hot pizza, delivered in 30 minutes', color: '#006491', cats: ['food'], mode: 'both', amounts: [250, 500, 1000, 2000], popular: 500, validity: 6, partial: false, pin: false, online: ['dominos.co.in or the app', 'https://www.dominos.co.in'], instore: '1,900+ outlets', badge: 'Bestseller', pattern: 'DPZ-AAAA-AAAA', about: 'Pizzas, sides and desserts at every Domino\'s in India — order online or pay at the counter.' },
  { id: 'myntra', name: 'Myntra', tagline: 'Fashion, beauty and home', color: '#FF3F6C', cats: ['fashion'], mode: 'online', amounts: [500, 1000, 2000, 5000], popular: 1000, validity: 12, partial: true, pin: true, online: ['myntra.com or the Myntra app', 'https://www.myntra.com'], about: 'Over 6,000 fashion and beauty brands. The balance stays in your Myntra account until you use it.' },
  { id: 'zomato', name: 'Zomato', tagline: 'Order from 3 lakh+ restaurants', color: '#E23744', cats: ['food'], mode: 'online', amounts: [250, 500, 1000, 2000], popular: 500, validity: 12, partial: true, pin: false, online: ['the Zomato app', 'https://www.zomato.com'], pattern: 'ZOM-AAAA-AAAA-AA', about: 'Adds money to Zomato Money. Use it for food delivery and dining out.' },
  { id: 'bigbasket', name: 'bigbasket', tagline: 'Groceries in minutes with bb now', color: '#84C225', cats: ['grocery'], mode: 'online', amounts: [500, 1000, 2000, 5000], popular: 1000, validity: 12, partial: true, pin: true, online: ['bigbasket.com or the app', 'https://www.bigbasket.com'], pattern: '9999 9999 9999 9999', about: 'Fruits, vegetables, staples and household essentials, delivered fast.' },
  { id: 'croma', name: 'Croma', tagline: 'Electronics and home appliances', color: '#12A89D', cats: ['electronics'], mode: 'both', amounts: [1000, 2000, 5000, 10000], popular: 5000, validity: 12, partial: true, pin: true, online: ['croma.com', 'https://www.croma.com'], instore: '550+ stores', badge: 'Popular', about: 'A Tata Enterprise. Phones, laptops, TVs and appliances online or at any Croma store.' },
  { id: 'bookmyshow', name: 'BookMyShow', tagline: 'Movies, plays, concerts and events', color: '#C4242B', cats: ['entertainment'], mode: 'online', amounts: [250, 500, 1000, 2000], popular: 500, validity: 6, partial: true, pin: true, online: ['bookmyshow.com or the app', 'https://in.bookmyshow.com'], about: 'Movie tickets, live events, plays and sports. Add the gift card at payment.' },
  { id: 'starbucks', name: 'Starbucks', tagline: 'Coffee, food and merchandise', color: '#006241', cats: ['food'], mode: 'instore', amounts: [250, 500, 1000, 2000], popular: 500, validity: 12, partial: true, pin: true, instore: '400+ stores', about: 'Your favourite handcrafted beverages and food at Tata Starbucks stores across India.' },
  { id: 'uber', name: 'Uber', tagline: 'Rides in 120+ Indian cities', color: '#1B1B22', cats: ['travel'], mode: 'online', amounts: [250, 500, 1000, 2000], popular: 500, validity: 12, partial: true, pin: false, online: ['the Uber app', 'https://www.uber.com/in/en/'], pattern: 'UBR-AAAA-AAAA', about: 'Adds to Uber Cash. Use it on Uber Go, Premier, Auto and Moto rides.' },
  { id: 'apple', name: 'Apple', tagline: 'Apps, games, iCloud+ and more', color: '#1B1B22', cats: ['electronics', 'entertainment'], mode: 'online', amounts: [500, 1000, 2000, 5000], popular: 1000, validity: 60, partial: true, pin: false, online: ['the App Store or apple.com', 'https://www.apple.com/in/shop/gift-cards'], pattern: 'XAAAAAAAAAAAAAAA', about: 'One card for everything Apple: apps, games, music, iCloud+ and accessories.' },
  { id: 'bpcl', name: 'BPCL Fuel', tagline: 'Fuel at Bharat Petroleum pumps', color: '#0065B3', cats: ['fuel'], mode: 'instore', amounts: [500, 1000, 2000, 5000], popular: 1000, validity: 12, partial: true, pin: true, instore: '20,000+ fuel stations', badge: 'Popular', pattern: '9999 9999 9999 9999', about: 'Pay for petrol, diesel and CNG at any Bharat Petroleum (BPCL) fuel station in India.' },
  { id: 'ajio', name: 'AJIO', tagline: 'Fashion from 5,000+ brands', color: '#2C4152', cats: ['fashion'], mode: 'online', amounts: [500, 1000, 2000, 5000], popular: 1000, validity: 12, partial: true, pin: false, online: ['ajio.com or the AJIO app', 'https://www.ajio.com'], about: 'Curated fashion, footwear and accessories from Indian and international labels.' },
  { id: 'barbeque-nation', name: 'Barbeque Nation', tagline: 'Unlimited grills and buffet', color: '#E5531A', cats: ['food'], mode: 'instore', amounts: [1000, 2000, 5000], popular: 2000, validity: 6, partial: false, pin: true, instore: '220+ restaurants', about: 'Live grills at your table and a full buffet. Valid for lunch and dinner on all days.', extraTerms: ['Book a table in advance on weekends and holidays.'] },
  { id: 'puma', name: 'Puma', tagline: 'Sportswear and sneakers', color: '#1B1B22', cats: ['fashion'], mode: 'both', amounts: [1000, 2000, 5000], popular: 2000, validity: 12, partial: false, pin: true, online: ['in.puma.com', 'https://in.puma.com'], instore: '400+ stores', about: 'Running shoes, sneakers and sportswear at Puma stores and in.puma.com.' },
  { id: 'himalaya', name: 'Himalaya Wellness', tagline: 'Herbal wellness and personal care', color: '#00704A', cats: ['wellness'], mode: 'both', amounts: [500, 1000, 2000], popular: 1000, validity: 12, partial: false, pin: false, online: ['himalayawellness.in', 'https://himalayawellness.in'], instore: '650+ stores', about: 'Herbal health, skin care, baby care and wellness products since 1930.' },
  { id: 'samsung', name: 'Samsung', tagline: 'Phones, TVs and appliances', color: '#1428A0', cats: ['electronics'], mode: 'online', amounts: [1000, 2000, 5000, 10000], popular: 5000, validity: 12, partial: false, pin: true, online: ['samsung.com/in', 'https://www.samsung.com/in/'], about: 'Galaxy phones, tablets, watches, TVs and home appliances on Samsung Shop.' },
  { id: 'joyalukkas', name: 'Joyalukkas', tagline: 'Jewellery for every occasion', color: '#A6192E', cats: ['shopping'], mode: 'instore', amounts: [1000, 2000, 5000, 10000], popular: 5000, validity: 12, partial: false, pin: true, instore: '160+ stores', about: 'Jewellery for every occasion at Joyalukkas showrooms in India and abroad.', extraTerms: ['Not valid on gold coins, bullion or gold schemes.'] },
  { id: 'kalyan-jewellers', name: 'Kalyan Jewellers', tagline: 'Gold, diamond and silver jewellery', color: '#C8102E', cats: ['shopping'], mode: 'instore', amounts: [1000, 2000, 5000, 10000], popular: 5000, validity: 12, partial: false, pin: true, instore: '270+ stores', about: 'Gold, diamond and precious-stone jewellery at Kalyan showrooms across India.', extraTerms: ['Not valid on gold coins, bullion or gold schemes.'] },
  { id: 'natures-basket', name: "Nature's Basket", tagline: 'Gourmet and imported groceries', color: '#1E2A4A', cats: ['grocery'], mode: 'both', amounts: [500, 1000, 2000], popular: 1000, validity: 12, partial: true, pin: false, online: ['naturesbasket.co.in', 'https://www.naturesbasket.co.in'], instore: '35+ stores', about: 'Fresh produce, cheese, wine accompaniments and imported pantry staples.' },
  { id: 'mokobara', name: 'Mokobara', tagline: 'Luggage and travel essentials', color: '#1B1B22', cats: ['travel', 'fashion'], mode: 'both', amounts: [1000, 2000, 5000], popular: 5000, validity: 12, partial: false, pin: true, online: ['mokobara.com', 'https://mokobara.com'], instore: '25+ stores', about: 'Suitcases, backpacks and travel accessories designed in India.' },
  { id: 'myg', name: 'myG', tagline: 'Mobiles, laptops and appliances', color: '#F26722', cats: ['electronics'], mode: 'instore', amounts: [1000, 2000, 5000], popular: 2000, validity: 12, partial: false, pin: true, instore: '120+ stores in Kerala', about: 'Kerala\'s favourite digital store for phones, laptops and home appliances.' },
  { id: 'barista', name: 'Barista', tagline: 'Coffee and quick bites', color: '#E85B2A', cats: ['food'], mode: 'instore', amounts: [250, 500, 1000], popular: 500, validity: 6, partial: true, pin: false, instore: '200+ cafés', about: 'Espresso, cold coffee and snacks at Barista cafés.' },
  { id: 'celio', name: 'celio*', tagline: "Men's casual fashion", color: '#E2001A', cats: ['fashion'], mode: 'instore', amounts: [1000, 2000], popular: 1000, validity: 12, partial: false, pin: true, instore: '60+ stores', about: 'French casual wear for men: shirts, denim, chinos and more.' },
  { id: 'spykar', name: 'Spykar', tagline: 'Denim and casual wear', color: '#E31E24', cats: ['fashion'], mode: 'instore', amounts: [1000, 2000], popular: 1000, validity: 12, partial: false, pin: true, instore: '250+ stores', about: 'Jeans, jackets and casual wear for men and women.' },
];

const mark = (id: string) => A(`vouchers/marks/${id}.png`);
/** Square logos live under /assets/brands/vouchers so shared list thumbnails treat them as brand marks. */
const logoSq = (id: string) => A(`brands/vouchers/${id}.png`);
const thumb = (id: string) => A(`vouchers/marks/${id}-thumb.png`);

const BY_ID = new Map(S.map((s) => [s.id, s]));
const rank = new Map(S.map((s, i) => [s.id, i]));

function summary(s: Seed): B {
  return {
    id: s.id,
    name: s.name,
    tagline: s.tagline,
    mark: mark(s.id),
    logo: logoSq(s.id),
    thumb: thumb(s.id),
    color: s.color,
    category: s.cats[0]!,
    categories: s.cats,
    mode: s.mode,
    from: price(s.amounts[0]!),
    badge: s.badge ? { label: s.badge, tone: 'brand' } : null,
    href: `/vouchers/${s.id}`,
  };
}

const seedOrFail = (id: string) => BY_ID.get(id) ?? fail(404, 'not_found', 'We could not find that brand');

function howToUse(s: Seed): Detail['howToUse'] {
  const out: Detail['howToUse'] = [];
  if (s.mode !== 'instore')
    out.push({
      mode: 'online',
      steps: [
        `Shop on ${s.online?.[0] ?? s.name} and go to payment.`,
        s.pin ? 'Pick “Gift card”, then enter the code and the PIN.' : 'Pick “Gift card / voucher” and enter the code.',
        s.partial ? 'The amount is taken off your bill. Any balance stays on the card.' : 'The full value is used on one order — no change is given.',
      ],
    });
  if (s.mode !== 'online')
    out.push({
      mode: 'instore',
      steps: [
        'Open the voucher in My vouchers before you reach the counter.',
        'Show the QR code or read out the code' + (s.pin ? ' and PIN.' : '.'),
        'The cashier takes the voucher value off your bill.',
      ],
    });
  return out;
}

function terms(s: Seed): string[] {
  return [
    `Valid for ${s.validity >= 12 ? `${s.validity / 12} year${s.validity > 12 ? 's' : ''}` : `${s.validity} months`} from the date of issue. It can't be extended.`,
    s.partial ? 'You can use it more than once until the balance runs out.' : 'Single use — the full value must be used in one bill.',
    'Can’t be exchanged for cash, refunded or cancelled once issued.',
    'Up to 5 vouchers can be used on one order.',
    'Keep the code safe. Anyone with the code' + (s.pin ? ' and PIN' : '') + ' can use it.',
    ...(s.extraTerms ?? []),
    `${s.name} terms apply. Issued by Axis Bank through its gift card partner.`,
  ];
}

function detail(s: Seed): Detail {
  const similar = S.filter((x) => x.id !== s.id && x.cats.some((c) => s.cats.includes(c)))
    .sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
    .slice(0, 6)
    .map(summary);
  return {
    ...summary(s),
    categoryTitle: CATEGORIES.find((c) => c.id === s.cats[0])?.title ?? 'Gift cards',
    about: s.about,
    denominations: s.amounts.map((inr) => ({ inr, price: price(inr), popular: inr === s.popular })),
    maxQty: 5,
    validityMonths: s.validity,
    partialUse: s.partial,
    pin: s.pin,
    redeem: {
      online: s.online ? { label: s.online[0], url: s.online[1] } : null,
      instore: s.instore ? { label: s.instore } : null,
    },
    howToUse: howToUse(s),
    terms: terms(s),
    similar,
  };
}

const DESIGNS = [
  { id: 'celebrate', name: 'Celebrate', headline: 'Congratulations', theme: 'celebrate' as const },
  { id: 'birthday', name: 'Birthday', headline: 'Happy birthday', theme: 'birthday' as const },
  { id: 'thanks', name: 'Thank you', headline: 'Thank you', theme: 'thanks' as const },
  { id: 'festive', name: 'Festive', headline: 'Happy Diwali', theme: 'festive' as const },
];

/* ---------------- State ---------------- */

interface CodeRec {
  id: string;
  orderId: string | null;
  brandId: string;
  inr: number;
  balanceInr: number;
  code: string;
  pin: string | null;
  issuedAt: string;
  expiresOn: string;
  status: 'active' | 'used';
  usedAt: string | null;
  revealed: boolean;
  source: 'bought' | 'gift_sent' | 'gift_received';
  gift: GiftInfo | null;
}

interface OrderRec {
  id: string;
  brandId: string;
  inr: number;
  qty: number;
  paid: { points: number; inr: number };
  createdAt: string;
  gift: GiftInfo | null;
}

interface DraftRec {
  id: string;
  brandId: string;
  inr: number;
  qty: number;
  gift: GiftInput | null;
  expiresAt: string;
}

interface State {
  orders: OrderRec[];
  codes: CodeRec[];
  drafts: Record<string, DraftRec>;
}

const plusMonths = (iso: string, months: number) => {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + months);
  return isoDay(d);
};

const seed = (): State => {
  const dom = isoIn(-9, 20, 2);
  const bb = isoIn(-44, 18, 20);
  const sbx = isoIn(-353, 11, 15);
  const bms = isoIn(-200, 19, 40);
  return {
    orders: [
      { id: 'vo_DOM1', brandId: 'dominos', inr: 250, qty: 1, paid: { points: 1250, inr: 0 }, createdAt: dom, gift: null },
      { id: 'vo_BB1', brandId: 'bigbasket', inr: 500, qty: 1, paid: { points: 2500, inr: 0 }, createdAt: bb, gift: null },
    ],
    codes: [
      { id: 'vc_DOM1', orderId: 'vo_DOM1', brandId: 'dominos', inr: 250, balanceInr: 250, code: 'DPZ-7K4M-Q9XT', pin: null, issuedAt: dom, expiresOn: plusMonths(dom, 6), status: 'active', usedAt: null, revealed: true, source: 'bought', gift: null },
      { id: 'vc_SBX1', orderId: null, brandId: 'starbucks', inr: 500, balanceInr: 500, code: '6264 8810 2471 0938', pin: '330719', issuedAt: sbx, expiresOn: dayIn(12), status: 'active', usedAt: null, revealed: false, source: 'gift_received', gift: { recipientName: 'You', channel: 'email', to: 'yo•••@gmail.com', message: 'Coffee is on me this time. Happy work anniversary!', fromName: 'Ananya', designId: 'celebrate', sendOn: null, state: 'opened' } },
      { id: 'vc_BB1', orderId: 'vo_BB1', brandId: 'bigbasket', inr: 500, balanceInr: 0, code: '7023 4418 9935 6612', pin: '482915', issuedAt: bb, expiresOn: plusMonths(bb, 12), status: 'used', usedAt: isoIn(-41, 9, 12), revealed: true, source: 'bought', gift: null },
      { id: 'vc_BMS1', orderId: null, brandId: 'bookmyshow', inr: 500, balanceInr: 500, code: 'BMS4 TQ8P W2KD', pin: '905126', issuedAt: bms, expiresOn: dayIn(-17), status: 'active', usedAt: null, revealed: true, source: 'gift_received', gift: { recipientName: 'You', channel: 'sms', to: '+91 ••••• 43210', message: 'Happy birthday! Catch a movie on me.', fromName: 'Rohan', designId: 'birthday', sendOn: null, state: 'opened' } },
    ],
    drafts: {},
  };
};

const state = slice<State>('vouchers', seed);

/* ---------------- Helpers ---------------- */

const today = () => isoDay(new Date());
const statusOf = (c: CodeRec): Code['status'] => (c.status === 'used' ? 'used' : c.expiresOn < today() ? 'expired' : 'active');

function giftState(g: GiftInfo | null): GiftInfo | null {
  if (!g) return null;
  if (g.state === 'scheduled' && g.sendOn && g.sendOn <= today()) return { ...g, state: 'sent' };
  return g;
}

function toCode(c: CodeRec): Code {
  const s = BY_ID.get(c.brandId)!;
  return {
    id: c.id,
    orderId: c.orderId,
    brand: summary(s),
    inr: c.inr,
    balanceInr: c.balanceInr,
    code: c.code,
    pin: c.pin,
    issuedAt: c.issuedAt,
    expiresOn: c.expiresOn,
    status: statusOf(c),
    usedAt: c.usedAt,
    revealed: c.revealed,
    source: c.source,
    gift: giftState(c.gift),
    redeemUrl: s.online?.[1] ?? null,
  };
}

const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = (set: string) => set[Math.floor(Math.random() * set.length)]!;
function makeCode(s: Seed) {
  const pattern = s.pattern ?? 'AAAA-AAAA-AAAA-AAAA';
  const code = pattern.replace(/[A9]/g, (ch) => (ch === '9' ? rnd('0123456789') : rnd(ALNUM)));
  const pin = s.pin ? Array.from({ length: 6 }, () => rnd('0123456789')).join('') : null;
  return { code, pin };
}

function maskTo(channel: 'email' | 'sms', to: string) {
  if (channel === 'sms') return `+91 ••••• ${to.replace(/\D/g, '').slice(-5)}`;
  const [user = '', domain = ''] = to.split('@');
  return `${user.slice(0, 2)}•••@${domain}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function checkGift(g: GiftInput) {
  if (g.channel === 'email' && !EMAIL.test(g.to)) fail(422, 'invalid_recipient', 'Enter a valid email address');
  if (g.channel === 'sms' && !/^[6-9]\d{9}$/.test(g.to.replace(/\D/g, '').slice(-10))) fail(422, 'invalid_recipient', 'Enter a valid 10-digit mobile number');
  if (!DESIGNS.some((d) => d.id === g.designId)) fail(422, 'invalid_design', 'Pick a card design');
  if (g.sendOn) {
    const min = dayIn(1);
    const max = dayIn(90);
    if (g.sendOn < min || g.sendOn > max) fail(422, 'invalid_send_date', 'Pick a date between tomorrow and 90 days from now');
  }
}

function draftOut(d: DraftRec) {
  const s = BY_ID.get(d.brandId)!;
  return { id: d.id, brand: summary(s), inr: d.inr, qty: d.qty, total: price(d.inr * d.qty), gift: d.gift, expiresAt: d.expiresAt };
}

function orderOut(o: OrderRec) {
  const s = BY_ID.get(o.brandId)!;
  const codes = state.get().codes.filter((c) => c.orderId === o.id).map(toCode);
  const gift = giftState(o.gift);
  const status = gift?.state === 'scheduled' ? { code: 'scheduled', label: 'Scheduled', tone: 'brand' as const } : { code: 'delivered', label: gift ? 'Gift sent' : 'Delivered', tone: 'success' as const };
  return { id: o.id, brand: summary(s), inr: o.inr, qty: o.qty, total: price(o.inr * o.qty), paid: o.paid, createdAt: o.createdAt, status, gift, codes };
}

function matches(s: Seed, q: string) {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const cats = s.cats.map((c) => CATEGORIES.find((x) => x.id === c)?.title ?? c).join(' ');
  return `${s.name} ${s.id} ${s.tagline} ${cats}`.toLowerCase().includes(t);
}

const modeOk = (m: Mode, want?: 'online' | 'instore') => !want || m === want || m === 'both';

/* ---------------- Handlers ---------------- */

handle(vouchers.getHome, async () => {
  const w = await internal(wallet.getWallet);
  const codes = state.get().codes.filter((c) => c.source !== 'gift_sent' && statusOf(c) === 'active');
  const soon = dayIn(30);
  const dom = BY_ID.get('dominos')!;
  return {
    categories: CATEGORIES.map((c) => ({ ...c, count: S.filter((s) => s.cats.includes(c.id)).length })),
    partners: ['croma', 'dominos', 'puma', 'starbucks', 'himalaya', 'mokobara', 'kalyan-jewellers', 'barista', 'joyalukkas', 'natures-basket', 'celio', 'spykar'].map((id) => {
      const s = BY_ID.get(id)!;
      return { id, name: s.name, logo: logoSq(id), mark: mark(id), href: `/vouchers/${id}`, stores: s.instore ?? '' };
    }),
    tip: w.expiring
      ? {
          text: `${fmtNum(w.expiring.points)} points expire on ${new Date(w.expiring.on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. Turn them into a ${dom.name} voucher — from ${fmtNum(price(dom.amounts[0]!).points)} points.`,
          cta: "See Domino's",
          href: '/vouchers/dominos?amt=250',
        }
      : null,
    wallet: { active: codes.length, expiringSoon: codes.filter((c) => c.expiresOn <= soon).length },
  };
});

handle(vouchers.listBrands, ({ query }) => {
  const category = query.category ? CATEGORIES.find((c) => c.id === query.category) : undefined;
  if (query.category && !category) fail(404, 'not_found', 'We could not find that category');
  let base = S.filter((s) => (!category || s.cats.includes(category.id)) && matches(s, query.q ?? ''));
  const counts = { all: base.length, online: base.filter((s) => modeOk(s.mode, 'online')).length, instore: base.filter((s) => modeOk(s.mode, 'instore')).length };
  base = base.filter((s) => modeOk(s.mode, query.mode));
  if (query.sort === 'points') base = [...base].sort((a, b) => a.amounts[0]! - b.amounts[0]! || rank.get(a.id)! - rank.get(b.id)!);
  else if (query.sort === 'name') base = [...base].sort((a, b) => a.name.localeCompare(b.name));
  const start = query.cursor ? Number(query.cursor) || 0 : 0;
  const items = base.slice(start, start + query.limit).map(summary);
  return {
    items,
    total: base.length,
    nextCursor: start + query.limit < base.length ? String(start + query.limit) : null,
    category: category ? { ...category, count: S.filter((s) => s.cats.includes(category.id)).length } : null,
    counts,
  };
});

handle(vouchers.getBrand, ({ params }) => detail(seedOrFail(params.id)));

handle(vouchers.listGiftDesigns, () => DESIGNS);

handle(vouchers.createDraft, ({ body }) => {
  const s = seedOrFail(body.brandId);
  if (!s.amounts.includes(body.inr)) fail(422, 'invalid_amount', `${s.name} vouchers come in ${s.amounts.map((a) => `₹${fmtNum(a)}`).join(', ')}`);
  if (body.qty > 5) fail(422, 'qty_limit', 'You can buy up to 5 vouchers of one amount at a time');
  if (body.gift) checkGift(body.gift);
  const d: DraftRec = { id: newId('vd'), brandId: s.id, inr: body.inr, qty: body.qty, gift: body.gift ? { ...body.gift, to: body.gift.channel === 'sms' ? body.gift.to.replace(/\D/g, '').slice(-10) : body.gift.to.trim() } : null, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() };
  state.update((st) => {
    // keep the store small: drop expired drafts
    for (const [k, v] of Object.entries(st.drafts)) if (v.expiresAt < nowIso()) delete st.drafts[k];
    st.drafts[d.id] = d;
  });
  return draftOut(d);
});

handle(vouchers.getDraft, ({ params }) => {
  const d = state.get().drafts[params.id];
  if (!d) fail(404, 'not_found', 'This order is no longer available');
  if (d.expiresAt < nowIso()) fail(410, 'draft_expired', 'This order was held for 30 minutes and has expired');
  return draftOut(d);
});

handle(vouchers.getOrder, ({ params }) => {
  const o = state.get().orders.find((x) => x.id === params.id);
  if (!o) fail(404, 'not_found', 'We could not find that voucher order');
  return orderOut(o);
});

handle(vouchers.resendGift, ({ params }) => {
  const o = state.get().orders.find((x) => x.id === params.id);
  if (!o) fail(404, 'not_found', 'We could not find that voucher order');
  const g = giftState(o.gift);
  if (!g) fail(409, 'not_a_gift', 'This voucher was not sent as a gift');
  if (g.state === 'scheduled') fail(409, 'scheduled', `This gift goes out on ${g.sendOn}`);
  return { ok: true as const, sentTo: g.to };
});

handle(vouchers.listWallet, ({ query }) => {
  const all = state.get().codes.map(toCode).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  const mine = all.filter((c) => c.source !== 'gift_sent');
  const groups = {
    active: mine.filter((c) => c.status === 'active').sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)),
    gifted: all.filter((c) => c.source === 'gift_sent'),
    used: mine.filter((c) => c.status === 'used'),
    expired: mine.filter((c) => c.status === 'expired'),
  };
  const q = (query.q ?? '').trim().toLowerCase();
  const hit = (c: Code) => !q || `${c.brand.name} ${c.brand.tagline} ${c.code} ${c.gift?.recipientName ?? ''} ${c.gift?.fromName ?? ''}`.toLowerCase().includes(q);
  return {
    items: groups[query.tab].filter(hit),
    counts: { active: groups.active.length, gifted: groups.gifted.length, used: groups.used.length, expired: groups.expired.length },
    activeBalanceInr: groups.active.reduce((a, c) => a + c.balanceInr, 0),
  };
});

const codeOrFail = (id: string) => state.get().codes.find((c) => c.id === id) ?? fail(404, 'not_found', 'We could not find that voucher');

handle(vouchers.getCode, ({ params }) => toCode(codeOrFail(params.id)));

handle(vouchers.revealCode, ({ params }) => {
  codeOrFail(params.id);
  const st = state.update((s) => {
    const c = s.codes.find((x) => x.id === params.id)!;
    c.revealed = true;
  });
  return toCode(st.codes.find((x) => x.id === params.id)!);
});

handle(vouchers.markUsed, ({ params, body }) => {
  const c = codeOrFail(params.id);
  if (c.source === 'gift_sent') fail(409, 'not_yours', 'This voucher belongs to the person you sent it to');
  if (statusOf(c) === 'expired') fail(409, 'expired', 'This voucher has expired');
  const st = state.update((s) => {
    const x = s.codes.find((y) => y.id === params.id)!;
    x.status = body.used ? 'used' : 'active';
    x.usedAt = body.used ? nowIso() : null;
    x.revealed = true;
  });
  return toCode(st.codes.find((x) => x.id === params.id)!);
});

/* ---------------- Payment fulfilment ---------------- */

onPaid('voucher', (refId, intent) => {
  const d = state.get().drafts[refId];
  if (!d) fail(409, 'draft_expired', 'This order expired before payment. Nothing was charged.');
  const s = BY_ID.get(d.brandId)!;
  const id = `vo_${newRef(6)}`;
  const createdAt = nowIso();
  const gift: GiftInfo | null = d.gift
    ? {
        recipientName: d.gift.recipientName,
        channel: d.gift.channel,
        to: maskTo(d.gift.channel, d.gift.to),
        message: d.gift.message,
        fromName: d.gift.fromName,
        designId: d.gift.designId,
        sendOn: d.gift.sendOn,
        state: d.gift.sendOn ? 'scheduled' : 'sent',
      }
    : null;
  const expiresOn = plusMonths(createdAt, s.validity);
  const codes: CodeRec[] = Array.from({ length: d.qty }, (_, i) => ({
    id: `vc_${id.slice(3)}${i + 1}`,
    orderId: id,
    brandId: s.id,
    inr: d.inr,
    balanceInr: d.inr,
    ...makeCode(s),
    issuedAt: createdAt,
    expiresOn,
    status: 'active',
    usedAt: null,
    revealed: false,
    source: gift ? 'gift_sent' : 'bought',
    gift,
  }));
  state.update((st) => {
    st.orders.unshift({ id, brandId: s.id, inr: d.inr, qty: d.qty, paid: { points: intent.split.points, inr: intent.split.inr }, createdAt, gift });
    st.codes.unshift(...codes);
    delete st.drafts[refId];
  });

  const amount = `₹${fmtNum(d.inr)} × ${d.qty}`;
  const title = gift ? `${s.name} gift for ${gift.recipientName}` : `${s.name} e-voucher`;
  recordOrder({
    id,
    kind: 'voucher',
    title,
    subtitle: gift ? `${amount} · ${gift.state === 'scheduled' ? `Sends ${new Date(gift.sendOn!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : `Sent to ${gift.to}`}` : `${amount} · Instant`,
    image: logoSq(s.id),
    status: gift?.state === 'scheduled' ? { code: 'scheduled', label: 'Scheduled', tone: 'brand' } : { code: 'delivered', label: gift ? 'Gift sent' : 'Delivered', tone: 'success' },
    paid: { points: intent.split.points, inr: intent.split.inr },
    createdAt,
    href: `/vouchers/orders/${id}`,
  });
  notify({
    kind: 'order',
    title: gift ? (gift.state === 'scheduled' ? `Gift for ${gift.recipientName} is scheduled` : `Your gift is on its way to ${gift.recipientName}`) : `Your ${s.name} e-voucher is ready`,
    body: gift ? `${s.name} ${amount}. We'll let you know when it's opened.` : `${amount}. Scratch to reveal your code.`,
    href: `/vouchers/orders/${id}`,
    image: logoSq(s.id),
  });
  return { orderId: id, href: `/vouchers/orders/${id}?new=1`, title };
});

/* ---------------- Search ---------------- */

provide('search.vouchers', (q: string): SearchHit[] =>
  S.filter((s) => matches(s, q))
    .slice(0, 8)
    .map((s) => ({
      id: `voucher-${s.id}`,
      type: 'voucher' as const,
      title: `${s.name} e-voucher`,
      subtitle: `${CATEGORIES.find((c) => c.id === s.cats[0])?.title ?? 'Gift card'} · instant e-voucher`, // the price shows in its own column
      image: logoSq(s.id),
      href: `/vouchers/${s.id}`,
      price: price(s.amounts[0]!),
    })),
);
