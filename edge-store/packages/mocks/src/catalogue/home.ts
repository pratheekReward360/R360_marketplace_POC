import type { store } from '@edge/api';
import { CATEGORIES } from '../domains/store-catalogue';
import type { Store } from './query';

/** What the store front shows, by hand: banners, the weekly shelf, shelves by department. Everything else is read from the database. */

/** This week's shelf: fewer points for the same product (sample of a brand- or bank-funded offer). */
export const WEEKLY = ['wildcraft-laptop-backpack-28-l', 'casio-vintage-a158wa', 'forest-essentials-facial-tonic-mist-130-ml', 'philips-oneblade-trimmer-and-shaver', 'vincent-chase-aviator-sunglasses', 'mokobara-the-packing-cubes-set-of-4', 'ikea-stockholm-cushion-cover', 'fastrack-wayfarer-sunglasses'];
const DAILY = ['bialetti-moka-express-6-cup', 'mokobara-transit-cabin', 'philips-smart-wifi-hero', 'fujifilm-instax-mini-12', 'puma-softride-enzo', 'xbox-wireless-controller', 'apple-watch-se-44'];

type Banner = Omit<store.StoreBanner, 'images' | 'product'> & { products: [string, string, string] };
const BANNERS: Banner[] = [
  { id: 'phones', lead: 'Phones, laptops, ', accent: 'tablets', cta: 'Shop now', href: '/store/c/electronics', tone: 'burgundy', products: ['apple-iphone-18-pro-256-gb', 'apple-airpods-pro-2-with-usb-c-case', 'apple-ipad-air-11-inch-m3-128-gb'] },
  { id: 'kitchen', lead: 'Good mornings ', accent: 'start here', cta: 'Shop the kitchen', href: '/store/c/home-kitchen', tone: 'lavender', products: ['delonghi-dedica-espresso-machine', 'bialetti-moka-express-6-cup', 'philips-air-fryer-essential-xl'] },
  { id: 'watches', lead: 'Dressed for ', accent: 'the season', cta: 'Shop accessories', href: '/store/c/fashion', tone: 'blush', products: ['titan-edge-ceramic-watch', 'swarovski-attract-stud-earrings', 'coach-tabby-shoulder-bag-26'] },
  { id: 'travel', lead: 'Pack light, ', accent: 'go far', cta: 'Shop travel', href: '/store/c/travel-gear', tone: 'burgundy', products: ['mokobara-transit-cabin', 'mokobara-em-trunk', 'osprey-farpoint-40-travel-pack'] },
  { id: 'gaming', lead: 'Game night, ', accent: 'sorted', cta: 'Shop gaming', href: '/store/c/electronics?sub=tv-gaming', tone: 'lavender', products: ['xbox-wireless-controller', 'sony-playstation-5-slim', 'nintendo-switch-2'] },
  { id: 'beauty', lead: 'Glow up ', accent: 'on points', cta: 'Shop beauty', href: '/store/c/beauty-wellness', tone: 'blush', products: ['adidas-vibes-chill-zone-edp', 'dyson-airwrap-multi-styler', 'charlotte-tilbury-pillow-talk-matte-revolution-lipstick'] },
];

/** Banner wall, in the order it is laid out (first two are the large ones). */
const TILES: [category: string, line: string][] = [
  ['audio', 'Turn it up'],
  ['footwear', 'Fresh pairs, every pace'],
  ['watches', 'Right on time'],
  ['luggage', 'Wheels up'],
  ['fragrance', 'Find your scent'],
  ['appliances', 'Kitchen, upgraded'],
  ['learning', 'Build something big'],
  ['sports', 'Game on'],
];
const AISLES: [department: string, lead: string, accent: string][] = [
  ['electronics', 'Tech that ', 'turns heads'],
  ['fashion', 'Wear it ', 'your way'],
  ['home-kitchen', 'Home, ', 'but better'],
  ['beauty-wellness', 'Beauty, ', 'on points'],
  ['kids', 'Play, draw, ', 'write'],
  ['sports-fitness', 'Get up ', 'and go'],
  ['large-appliances', 'The big jobs, ', 'made easy'],
  ['travel-gear', 'Pack up ', 'and go'],
];

/** The names people know first, then the largest ranges. */
const KNOWN = ['Apple', 'Samsung', 'Sony', 'Nike', 'Dyson', 'LEGO', 'Titan', 'Adidas', 'Philips', 'Bose', 'Forest Essentials', 'Mokobara', 'Fossil', 'Coach', 'FabIndia', 'Decathlon', 'Nintendo', 'Swarovski', 'Kama Ayurveda', 'IKEA', 'Canon', 'JBL', 'Puma', 'Casio', 'Nicobar', 'Nestasia', 'Parker'];
function brandWall(s: Store): store.StoreHome['brands'] {
  const all = s.topBrands(5000);
  const by = new Map(all.map((b) => [b.name.toLowerCase(), b]));
  return [...new Set([...KNOWN.flatMap((n) => by.get(n.toLowerCase()) ?? []), ...all])].slice(0, 36);
}

export function home(s: Store): store.StoreHome {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const day = Math.floor(midnight.getTime() / 86_400_000);
  const shown = [...BANNERS.flatMap((b) => b.products), ...WEEKLY, ...DAILY];
  const by = new Map(s.cards(s.ranksOf([...new Set(shown)])).map((c) => [c.id, c]));
  const card = (id: string) => by.get(id)!;
  // What a banner already shows is not repeated in the first shelves.
  const onBanner = new Set(BANNERS.map((b) => b.products[0]));
  const picks = s.cards(s.best(null, 10 + BANNERS.length)).filter((c) => !onBanner.has(c.id)).slice(0, 10);
  const tileNodes = TILES.map(([id]) => s.node(id)!);
  const tileImages = s.images(tileNodes);
  // Every department with something in it.
  const departments = s.inside(null);
  const pictures = s.images([...departments, ...departments.flatMap((d) => s.inside(d))]);
  const front = new Map(CATEGORIES.map((c) => [c.id, c]));
  return {
    banners: BANNERS.map(({ products, ...b }) => ({ ...b, images: products.map((id) => card(id).image), product: card(products[0]) })),
    total: s.total,
    weekly: { items: WEEKLY.map(card), endsAt: new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((8 - now.getDay()) % 7 || 7)).toISOString() },
    daily: { product: card(DAILY[day % DAILY.length]!), endsAt: midnight.toISOString() },
    tiles: TILES.map(([, line], i) => {
      const n = tileNodes[i]!;
      return { id: n.id, name: n.name, line, fromPoints: s.lowest(n), image: tileImages.get(n)!, href: s.link(n).href };
    }),
    aisles: AISLES.filter(([id]) => s.shown(s.node(id)!)).map(([department, lead, accent]) => {
      // One from each category in turn, then one from each of its shelves, so an aisle never shows two of the same thing side by side.
      const lanes = s.node(department)!.children.filter((c) => s.shown(c)).map((c) => [...new Set([...s.inside(c).flatMap((x) => s.best(x, 1)).sort((a, b) => a - b), ...s.best(c, 8)])]);
      const ranks: number[] = [];
      for (let i = 0; ranks.length < 8 && i < 8; i++) for (const l of lanes) if (l[i] && ranks.length < 8) ranks.push(l[i]!);
      const items = s.cards(ranks);
      return { category: department, lead, accent, image: (s.onWhite(s.node(department)!, 1, new Set([...ranks, ...s.ranksOf(shown)]))[0] ?? items[0]!).image, items };
    }),
    brands: brandWall(s),
    categories: departments.map((d) => ({
      id: d.id,
      name: d.name,
      blurb: d.blurb,
      image: front.get(d.id)?.image ?? pictures.get(d)!,
      count: s.count(d),
      href: `/store/c/${d.id}`,
      subs: s.inside(d).map((x) => ({ ...s.link(x), image: pictures.get(x)! })),
    })),
    collections: [
      { id: 'big-wishes', title: 'Big wishes, points + cash', sub: 'Your points take the first share. Your card covers the rest.', href: '/store/c/all?min=50000', items: s.cards(s.best(null, 24, 'oos = 0 AND points > 50000')) },
      { id: 'bestsellers', title: 'Our picks', sub: 'Ten to start with', href: '/store/c/all', items: picks },
      { id: 'under-10k', title: 'Under 10,000 points', sub: 'Little luxuries, easy on your balance', href: '/store/c/all?max=10000&sort=points_desc', items: s.cards(s.best(null, 10, 'oos = 0 AND points <= 10000')) },
      { id: 'new', title: 'New in the store', sub: 'Fresh arrivals from brands you love', href: '/store/c/all?sort=new', items: s.cards(s.db.prepare('SELECT rank FROM p WHERE oos = 0 ORDER BY added, rank LIMIT 10').all().map((r) => Number(r.rank))) },
    ],
  };
}
