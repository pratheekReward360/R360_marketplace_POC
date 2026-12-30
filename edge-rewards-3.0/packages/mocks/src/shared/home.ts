import { home, store, type HomeFeed } from '@edge/api';
import { isoDay } from '@edge/core';
import { handle, internal } from '../runtime';
import { provider } from '../providers';
import { A, dayIn, logo, nextSaturday, unsplash } from '../util';

/**
 * Stable ids the journeys must honour (home links into them):
 *  products  philips-smart-wifi-hero, micelo-martin-sunglasses-mm1001c5, milton-aura-thermosteel-750,
 *            kubra-cordless-hair-clipper, adidas-vibes-chill-zone-edp
 *  vouchers  flipkart, croma, dominos, bpcl, barbeque-nation, bigbasket, himalaya
 *  deals     flipkart, myntra, apple, ajio, samsung, amazon, bigbasket, uber, amazon-prime
 *  partners  indigo-bluchip, air-india-maharaja, krisflyer, etihad-guest, flying-blue, marriott-bonvoy
 *  bills     card-burgundy, adani-electricity, airtel-postpaid, act-fibernet, fastag
 *  subs      netflix, spotify, youtube-premium, audible, amazon-prime
 */

const p = (points: number) => ({ points, inr: Math.round(points * 0.2) });

function trip(city: string, code: string, nights: number) {
  const out = nextSaturday(14);
  const back = new Date(out);
  back.setDate(back.getDate() + nights);
  return `/travel/flights?from=BOM&to=${code}&date=${isoDay(out)}&ret=${isoDay(back)}&pax=2`;
}

function feed(): HomeFeed {
  const bills = provider<() => HomeFeed['bills']>('home.bills')?.();
  const subs = provider<() => HomeFeed['subscriptions']>('home.subscriptions')?.();
  return {
    hero: { chips: ['Plan a Goa trip for two using my points', 'Best use of my points', 'Transfer to KrisFlyer', 'Pay my card bill with points'] },
    worlds: [
      { id: 'travel', title: 'Travel EDGE', sub: 'Flights and hotels', icon: A('icons/edge_travel.svg'), href: '/travel', badge: null },
      { id: 'store', title: 'Store', sub: '500+ products', icon: A('icons/edge_store.svg'), href: '/store', badge: null },
      { id: 'vouchers', title: 'Vouchers', sub: '200+ brand gift cards', icon: A('icons/edge_voucher.svg'), href: '/vouchers', badge: null },
      { id: 'deals', title: 'Grab Deals', sub: 'Up to 50% extra', icon: A('icons/edge_deals.svg'), href: '/deals', badge: null },
      { id: 'experiences', title: 'Experiences', sub: 'Tickets, tours, dining', icon: A('icons/edge3_experience.svg'), href: '/travel/experiences', badge: null },
      { id: 'miles', title: 'Miles Transfer', sub: 'Airline and hotel', icon: A('icons/edge3_miles.svg'), href: '/miles', badge: null },
      { id: 'bills', title: 'Bill Pay', sub: 'Pay with points', icon: A('icons/edge3_bill.svg'), href: '/bills', badge: { label: 'New', tone: 'new' } },
      { id: 'subscriptions', title: 'Subscriptions', sub: 'Every renewal', icon: A('icons/edge3_subs.svg'), href: '/subscriptions', badge: { label: 'New', tone: 'new' } },
    ],
    travelPromos: [
      { id: 'te-intl', eyebrow: 'Travel EDGE', title: 'International travel just got more rewarding', body: 'Enjoy up to 30%* instant discount with Axis Bank Credit Cards.', image: unsplash('1603792835233-f4f7c2497d4f'), href: '/travel', cta: 'Explore now', terms: true },
      { id: 'te-zero', eyebrow: 'Travel EDGE', title: 'Travel with ZERO* convenience fees', body: 'Book flights and hotels on Axis Bank Travel EDGE.', image: unsplash('1603277103691-756354934c2d'), href: '/travel', cta: 'Explore now', terms: true },
    ],
    trending: [
      { id: 'goa', city: 'Goa', sub: '3N · Flight + Hotel', tag: 'Long weekend', image: unsplash('1614082242765-7c98ca0f3df3', 900), from: p(24800), href: trip('Goa', 'GOI', 3) },
      { id: 'dubai', city: 'Dubai', sub: '4N · Flight + Hotel', tag: 'Zero convenience fee', image: unsplash('1512453979798-5ea266f8880c', 900), from: p(58400), href: trip('Dubai', 'DXB', 4) },
      { id: 'bali', city: 'Bali', sub: '5N · Flight + Hotel', tag: 'Visa on arrival', image: unsplash('1711609110590-5ad5c4599e56', 900), from: p(71200), href: trip('Bali', 'DPS', 5) },
      { id: 'singapore', city: 'Singapore', sub: '4N · Flight + Hotel', tag: 'Miles sweet spot', image: unsplash('1525625293386-3f8f99389edd', 900), from: p(64900), href: trip('Singapore', 'SIN', 4) },
    ],
    products: [
      { id: 'philips-smart-wifi-hero', brand: 'Philips', name: 'Philips Smart Wi-Fi Hero table lamp', image: A('products/philips_wifi_light.png'), imageFit: 'cover', price: p(44995), href: '/store/p/philips-smart-wifi-hero', badge: { label: 'Bestseller', tone: 'brand' } },
      { id: 'micelo-martin-sunglasses-mm1001c5', brand: 'Micelo Martin', name: 'Micelo Martin aviator sunglasses MM1001C5', image: A('products/micelo_sunglasses.png'), imageFit: 'contain', price: p(11400), href: '/store/p/micelo-martin-sunglasses-mm1001c5', badge: null },
      { id: 'milton-aura-thermosteel-750', brand: 'Milton', name: 'Milton Aura Hot & Cold Thermosteel Bottle 750 ml', image: A('products/milton_bottle.png'), imageFit: 'contain', price: p(5525), href: '/store/p/milton-aura-thermosteel-750', badge: { label: 'Bestseller', tone: 'brand' } },
      { id: 'kubra-cordless-hair-clipper', brand: 'Kubra', name: 'Kubra Professional Cordless Hair Clipper', image: A('products/kubra_clipper.png'), imageFit: 'contain', price: p(11995), href: '/store/p/kubra-cordless-hair-clipper', badge: null },
      { id: 'adidas-vibes-chill-zone-edp', brand: 'Adidas', name: 'Adidas Vibes Chill Zone Eau de Parfum', image: A('products/adidas_perfume.png'), imageFit: 'contain', price: p(11000), href: '/store/p/adidas-vibes-chill-zone-edp', badge: null },
    ],
    vouchers: [
      { id: 'flipkart', brand: 'Flipkart', logo: A('vouchers/marks/flipkart.png'), from: p(2500), mode: 'online', href: '/vouchers/flipkart' },
      { id: 'croma', brand: 'Croma', logo: A('vouchers/marks/croma.png'), from: p(5000), mode: 'both', href: '/vouchers/croma' },
      { id: 'dominos', brand: "Domino's", logo: A('vouchers/marks/dominos.png'), from: p(1250), mode: 'online', href: '/vouchers/dominos' },
      { id: 'bpcl', brand: 'BPCL SmartDrive', logo: A('vouchers/marks/bpcl.png'), from: p(2500), mode: 'instore', href: '/vouchers/bpcl' },
      { id: 'barbeque-nation', brand: 'Barbeque Nation', logo: A('vouchers/marks/barbeque-nation.png'), from: p(5000), mode: 'instore', href: '/vouchers/barbeque-nation' },
      { id: 'bigbasket', brand: 'bigbasket', logo: A('vouchers/marks/bigbasket.png'), from: p(2500), mode: 'online', href: '/vouchers/bigbasket' },
    ],
    partners: [
      { id: 'croma', name: 'Croma', logo: A('partners/croma.png'), href: '/vouchers/croma', category: 'Electronics' },
      { id: 'dominos', name: "Domino's", logo: A('partners/dominos.png'), href: '/vouchers/dominos', category: 'Food' },
      { id: 'puma', name: 'Puma', logo: A('partners/puma.png'), href: '/vouchers/c/fashion', category: 'Sportswear' },
      { id: 'barista', name: 'Barista', logo: A('partners/barista.png'), href: '/vouchers/c/food', category: 'Café' },
      { id: 'mokobara', name: 'Mokobara', logo: A('partners/mokobara.png'), href: '/vouchers/c/fashion', category: 'Travel gear' },
      { id: 'himalaya', name: 'Himalaya', logo: A('partners/himalaya.png'), href: '/vouchers/himalaya', category: 'Wellness' },
    ],
    transferPartners: [
      { id: 'indigo-bluchip', name: 'IndiGo BluChip', kind: 'airline', logo: logo('indigo'), ratio: '1 : 2', href: '/miles/indigo-bluchip' },
      { id: 'air-india-maharaja', name: 'Air India Maharaja Club', kind: 'airline', logo: logo('air-india'), ratio: '1 : 2', href: '/miles/air-india-maharaja' },
      { id: 'krisflyer', name: 'Singapore KrisFlyer', kind: 'airline', logo: logo('singapore-airlines'), ratio: '1 : 2', href: '/miles/krisflyer' },
      { id: 'etihad-guest', name: 'Etihad Guest', kind: 'airline', logo: logo('etihad'), ratio: '1 : 2', href: '/miles/etihad-guest' },
      { id: 'flying-blue', name: 'Flying Blue', kind: 'airline', logo: logo('air-france'), ratio: '1 : 2', href: '/miles/flying-blue' },
      { id: 'marriott-bonvoy', name: 'Marriott Bonvoy', kind: 'hotel', logo: logo('marriott'), ratio: '1 : 2', href: '/miles/marriott-bonvoy' },
    ],
    dealPromos: [
      { id: 'gd-myntra', eyebrow: 'Grab Deals · Myntra', title: 'Flat 7% cashback or 5X EDGE REWARD Points', body: 'On Myntra via Grab Deals with Axis Bank Credit & Debit Cards.', image: unsplash('1659356577423-3f6e07b793e4'), href: '/deals/myntra', cta: 'Shop now', terms: true },
      { id: 'gd-weekend', eyebrow: 'Grab Deals · Travel', title: 'Turn every long weekend into a rewarding getaway', body: 'Up to 25% off on MakeMyTrip and Goibibo with Axis Bank Credit Cards.', image: unsplash('1561409037-c7be81613c1f'), href: '/deals/c/travel', cta: 'Know more', terms: true },
    ],
    dealBrands: [
      { id: 'flipkart', name: 'Flipkart', logo: A('brands/flipkart.jpg'), offer: '5% CB or 5X', href: '/deals/flipkart' },
      { id: 'myntra', name: 'Myntra', logo: A('brands/myntra.png'), offer: '7% CB or 5X', href: '/deals/myntra' },
      { id: 'apple', name: 'Apple', logo: logo('apple'), offer: '5X points', href: '/deals/apple' },
      { id: 'ajio', name: 'AJIO', logo: A('brands/ajio.png'), offer: '8% CB or 5X', href: '/deals/ajio' },
      { id: 'samsung', name: 'Samsung', logo: logo('samsung'), offer: '15% off', href: '/deals/samsung' },
      { id: 'amazon', name: 'Amazon', logo: A('brands/amazon.png'), offer: 'Up to 60% off', href: '/deals/amazon' },
      { id: 'bigbasket', name: 'bigbasket', logo: logo('bigbasket'), offer: '10% CB', href: '/deals/bigbasket' },
      { id: 'uber', name: 'Uber', logo: logo('uber'), offer: '10% CB or 5X', href: '/deals/uber' },
    ],
    // Same art set as the Reward Store categories: product cut-outs on the soft field.
    dealCategories: [
      { id: 'fashion', title: 'Fashion', image: A('products/store/sneaker.jpg'), href: '/deals/c/fashion' },
      { id: 'electronics', title: 'Electronics', image: A('products/store/headphones.jpg'), href: '/deals/c/electronics' },
      { id: 'beauty', title: 'Wellness & beauty', image: A('products/perfume_tile.png'), href: '/deals/c/beauty' },
      { id: 'mobiles', title: 'Mobiles', image: A('products/store/phone.jpg'), href: '/deals/c/mobiles' },
      { id: 'travel', title: 'Travel & hotels', image: A('products/store/trunk.jpg'), href: '/deals/c/travel' },
      { id: 'gifting', title: 'Gifting', image: A('products/store/giftbox.jpg'), href: '/deals/c/gifting' },
    ],
    bills: bills ?? {
      dueTotalInr: 23119,
      items: [
        { id: 'card-burgundy', name: 'Credit card', sub: 'Burgundy •••• 4521', icon: 'credit-card', amountInr: 18420, dueOn: dayIn(13), state: 'due', href: '/bills/card' },
        { id: 'adani-electricity', name: 'Electricity', sub: 'Adani Electricity', icon: 'zap', amountInr: 2340, dueOn: dayIn(7), state: 'due', href: '/bills/adani-electricity' },
        { id: 'airtel-postpaid', name: 'Mobile', sub: 'Airtel Postpaid', icon: 'smartphone', amountInr: 999, dueOn: dayIn(11), state: 'autopay', href: '/bills/airtel-postpaid' },
        { id: 'act-fibernet', name: 'Broadband', sub: 'ACT Fibernet', icon: 'wifi', amountInr: 1180, dueOn: dayIn(14), state: 'due', href: '/bills/act-fibernet' },
        { id: 'fastag', name: 'FASTag', sub: 'Axis Bank FASTag', icon: 'car', amountInr: 180, dueOn: dayIn(0), state: 'low', href: '/bills/fastag' },
      ],
    },
    subscriptions: subs ?? {
      monthlyInr: 1241,
      items: [
        { id: 'netflix', name: 'Netflix', logo: logo('netflix'), amountInr: 649, renewsOn: dayIn(5), href: '/subscriptions/netflix' },
        { id: 'spotify', name: 'Spotify', logo: logo('spotify'), amountInr: 119, renewsOn: dayIn(8), href: '/subscriptions/spotify' },
        { id: 'youtube-premium', name: 'YouTube Premium', logo: logo('youtube'), amountInr: 149, renewsOn: dayIn(13), href: '/subscriptions/youtube-premium' },
        { id: 'audible', name: 'Audible', logo: logo('audible'), amountInr: 199, renewsOn: dayIn(15), href: '/subscriptions/audible' },
        { id: 'amazon-prime', name: 'Amazon Prime', logo: A('brands/amazon_prime.png'), amountInr: 125, renewsOn: dayIn(40), href: '/subscriptions/amazon-prime' },
      ],
      insight: { text: "You haven't opened Audible in 41 days. Pause it and save ₹199 a month?", href: '/subscriptions/audible' },
    },
    morePromos: [
      { id: 'pay-by-rewards', eyebrow: 'Pay by Rewards', title: 'Pay your credit card bill with EDGE REWARD Points', body: 'Clear all or part of your Axis Bank credit card bill with points.', image: unsplash('1733503747506-773e56e4078f'), href: '/bills/card', cta: 'Pay with points', terms: true },
      { id: 'refer', eyebrow: 'Refer for rewards', title: 'Refer friends. Earn vouchers up to ₹10,000*', body: 'Get Flipkart, Myntra and BookMyShow vouchers for each friend who joins.', image: unsplash('1599318011235-904154a09c36'), href: '/points/earn', cta: 'Refer now', terms: true },
    ],
  };
}

/** Home's product rail uses the Store's own records, so cards match the Store exactly. */
async function withStoreProducts(f: HomeFeed): Promise<HomeFeed> {
  const products = await Promise.all(
    f.products.map(async (p) => {
      try {
        const x = await internal(store.getProduct, { params: { id: p.id } });
        return { ...p, brand: x.brand, name: x.name, image: x.image.src, imageFit: x.image.fit, price: x.price, badge: x.badge ?? p.badge };
      } catch {
        return p;
      }
    }),
  );
  return { ...f, products };
}

handle(home.homeFeed, () => withStoreProducts(feed()));
