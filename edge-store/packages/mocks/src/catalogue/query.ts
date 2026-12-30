import type { store } from '@edge/api';
import { brandParam, inTitle, PLACE_LEAD, pointsToInr, splitBrands } from '@edge/core';
import { fail } from '../runtime';
import { EDGES, LEVELS, type Database, type Row } from './db';
import { DEAR, lookOf, orderOf, SHOP_BY, TILE_PRODUCTS } from './presentation';
import scenes from './scenes.json';
import { planSearch, Vocabulary, type Plan } from './search';
import { pathOf, placeAt, TAXONOMY, type Node } from './taxonomy';

type Summary = store.ProductSummary;
type Product = store.Product;
type Img = Product['gallery'][number];
type Query = { category?: string; sub?: string; ids?: string; q?: string; sort: store.ProductSort; brands?: string; minPoints?: number; maxPoints?: number; maxDeliveryDays?: number; inStock?: boolean; brandQ?: string; specs?: string; collection?: 'under-10k' | 'new' | 'deals'; cursor?: string; limit: number };

/** What `card` and `full` hold in the database. */
export type Card = Pick<Summary, 'brand' | 'byline' | 'fact' | 'name' | 'image' | 'requiresChoice' | 'badge'>;
export type Full = Pick<Product, 'type' | 'keyFacts' | 'gallery' | 'description' | 'highlights' | 'specs' | 'variants' | 'warranty' | 'returnDays'>;

const POINT_RANGES = [
  { id: 'u5', label: 'Under 5,000', min: null, max: 5000 },
  { id: '5-15', label: '5,000 – 15,000', min: 5000, max: 15000 },
  { id: '15-50', label: '15,000 – 50,000', min: 15000, max: 50000 },
  { id: '50+', label: '50,000 and above', min: 50000, max: null },
];
const DELIVERY = [
  { days: 2, label: 'In 2 days' },
  { days: 3, label: 'In 3 days' },
  { days: 5, label: 'In 5 days' },
];
const BRANDS_SHOWN = 60;
/** Products whose first photo is a scene, not the product on white (scripts/scene-photos.mjs). */
const SCENES = new Set(scenes);
/** Searches and the shelves they are about, first shelf first. "+" when only the products named so belong on top: a bat before the gloves beside it. */
const SHELF_WORD: Record<string, string> = Object.fromEntries(
  ([
    ['phone phones mobile mobiles smartphone cellphone', 'phones-smartphones'], ['iphone iphones', '+phones-smartphones'], ['ipad ipads', '+phones-tablets'], ['macbook macbooks', '+computers-laptops'],
    ['charger chargers', 'phones-chargers-cables'], ['tv television', 'tv-gaming-televisions'], ['earphone earphones earbud earbuds', 'audio-earbuds'], ['speaker speakers', 'audio-portable-speakers'],
    ['pillow pillows', 'bed-bath-pillows'], ['iron irons', 'appliances-irons-steamers'], ['fan fans heater heaters', '+appliances-fans-heaters'], ['kettle kettles', '+appliances-kettles-toasters'],
    ['shoe shoes sneaker sneakers', 'footwear-running-shoes footwear-walking-shoes'], ['ring rings', 'accessories-rings wearables-smart-rings'], ['fitness gym', 'fitness-yoga-mats fitness-dumbbells-kettlebells fitness-treadmills-cycles'], ['perfume perfumes fragrance fragrances', 'fragrance-eau-de-parfum fragrance-eau-de-toilette-cologne'],
    ['tshirt tshirts t|shirt t|shirts', '+sportswear-training-tops'],
    ['cycle cycles bicycle bike bikes', 'outdoor-bicycles outdoor-electric-cycles'], ['kids|cycle kids|cycles kids|bike kids|bicycle', 'ride-ons-kids-bikes'], ['bat bats cricket|bat cricket|bats', '+sports-cricket'],
    ['bottle bottles water|bottle water|bottles', 'cookware-bottles-flasks'],
    ['monitor monitors', 'computers-monitors'], ['keyboard keyboards', 'tv-gaming-gaming-mice-keyboards'], ['mouse', '+tv-gaming-gaming-mice-keyboards'],
    ['cleanser cleansers', '+skincare-cleansers-toners'], ['suitcase suitcases', 'luggage-cabin-suitcases luggage-check-in-suitcases'],
  ] as const).flatMap(([words, shelves]) => words.split(' ').map((w) => [w.replaceAll('|', ' '), shelves])),
);

/** A sub-category is shown once it holds this many products. Until then its products appear one level up. */
export const FULL_SHELF = 20;

/** Counts for one mix of sub-category, brand, points band, delivery days and stock. */
type Cell = { child: number; b: number; band: number; days: number; oos: number; n: number };
/** Lowest and highest points a band can hold. */
const span = (band: number): [number, number] => (band % 2 ? [EDGES[(band - 1) / 2]!, EDGES[(band - 1) / 2]!] : [band ? EDGES[band / 2 - 1]! + 1 : 0, band / 2 < EDGES.length ? EDGES[band / 2]! - 1 : Infinity]);
const BANDS = Array.from({ length: EDGES.length * 2 + 1 }, (_, i) => span(i));

/** The products a list starts from, before the member's filters: a place in the store, a search, a hand-picked set. */
interface Base {
  key: string;
  node: Node | null;
  /** what a search puts first: one condition after another, then the rest */
  first?: string[];
  from: string;
  where: string[];
  args: (string | number)[];
  /** true when the summary table can count it */
  whole: boolean;
  /** a fixed order, for hand-picked sets */
  ranks: number[] | null;
}

const list = (ns: number[]) => ns.map((n) => Math.trunc(n)).join(',') || '0';

export class Store {
  readonly vocabulary: Vocabulary;
  private readonly brands: { k: number; name: string; n: number; low: string; letter: string }[];
  private readonly brandByName: Map<string, number>;
  private readonly brandByKey: Map<number, { name: string; n: number }>;
  private readonly places: Map<number, { n: number; low: number; top: number }>;
  private readonly cache = new Map<string, unknown>();
  readonly total: number;

  /** `fullShelf`: products a sub-category needs before it is shown. */
  constructor(readonly db: Database, private readonly fullShelf = FULL_SHELF) {
    this.brands = db.prepare('SELECT k, name, n FROM brand').all().map((r) => {
      const name = String(r.name);
      const low = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      return { k: Number(r.k), name, n: Number(r.n), low, letter: /^[a-z]/.test(low) ? low[0]!.toUpperCase() : '#' };
    });
    this.brands.sort((a, b) => (a.low < b.low ? -1 : 1));
    this.brandByName = new Map(this.brands.map((b) => [b.name, b.k]));
    this.brandByKey = new Map(this.brands.map((b) => [b.k, b]));
    this.places = new Map(db.prepare('SELECT node, n, low, top FROM place').all().map((r) => [Number(r.node), { n: Number(r.n), low: Number(r.low), top: Number(r.top) }]));
    this.total = Number(db.prepare('SELECT COUNT(*) n FROM p').get()!.n);
    this.vocabulary = new Vocabulary(db.prepare('SELECT term FROM vocabulary').all().map((r) => String(r.term)));
  }

  /** Remembers answers that only change when products are loaded again. */
  private remember<T>(key: string, make: () => T): T {
    if (this.cache.has(key)) {
      const hit = this.cache.get(key) as T;
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit;
    }
    const made = make();
    this.cache.set(key, made);
    if (this.cache.size > 200) this.cache.delete(this.cache.keys().next().value!);
    return made;
  }

  /* ---------------- Products ---------------- */

  private summaryOf(r: Row): Summary {
    const card = JSON.parse(r.card as string) as Card;
    const points = Number(r.points);
    return {
      id: String(r.id),
      ...card,
      category: TAXONOMY.all[Number(r.d) - 1]!.id,
      sub: TAXONOMY.all[Number(r.c) - 1]!.id,
      price: { points, inr: pointsToInr(points) },
      usualPoints: r.usual === null ? null : Number(r.usual),
      deliveryDays: Number(r.days),
      stock: r.oos ? 'out_of_stock' : 'in_stock',
      href: `/store/p/${r.id}`,
    };
  }

  /** Cards for these ranks, in this order. */
  cards(ranks: number[]): Summary[] {
    if (!ranks.length) return [];
    const rows = this.db.prepare(`SELECT p.*, card FROM p JOIN doc ON doc.rank = p.rank WHERE p.rank IN (${list(ranks)})`).all();
    const by = new Map(rows.map((r) => [Number(r.rank), r]));
    return ranks.map((r) => by.get(r)).filter((r): r is Row => !!r).map((r) => this.summaryOf(r));
  }

  products(ids: string[]): Product[] {
    const one = this.db.prepare('SELECT p.*, card, full FROM p JOIN doc ON doc.rank = p.rank WHERE p.id = ?');
    return ids.flatMap((id) => {
      const r = one.get(id);
      if (!r) return [];
      const s = this.summaryOf(r);
      return [{ ...s, ...(JSON.parse(r.full as string) as Full), path: this.path(TAXONOMY.all[Number(r.s) - 1]!), maxQty: s.price.points > 100000 ? 2 : 5 }];
    });
  }

  product(id: string): Product {
    const [p] = this.products([id]);
    if (!p) fail(404, 'not_found', 'We could not find that product. It may have been removed from the store.');
    return p;
  }

  ranksOf(ids: string[]): number[] {
    const one = this.db.prepare('SELECT rank FROM p WHERE id = ?');
    return ids.flatMap((id) => {
      const r = one.get(id);
      return r ? [Number(r.rank)] : [];
    });
  }

  /** The same kind of product at the nearest price, then a few favourites from elsewhere. */
  similar(id: string): Summary[] {
    const me = this.db.prepare('SELECT * FROM p WHERE id = ?').get(id);
    if (!me) fail(404, 'not_found', 'We could not find that product.');
    const picked: number[] = [];
    for (const col of ['s', 'c', 'd'] as const) {
      if (picked.length >= 6) break;
      const near = [
        ...this.db.prepare(`SELECT rank, points FROM p WHERE ${col} = ? AND oos = 0 AND points >= ? ORDER BY points LIMIT 14`).all(me[col], me.points),
        ...this.db.prepare(`SELECT rank, points FROM p WHERE ${col} = ? AND oos = 0 AND points < ? ORDER BY points DESC LIMIT 14`).all(me[col], me.points),
      ];
      near.sort((a, b) => Math.abs(Number(a.points) - Number(me.points)) - Math.abs(Number(b.points) - Number(me.points)));
      for (const r of near) if (picked.length < 6 && r.rank !== me.rank && !picked.includes(Number(r.rank))) picked.push(Number(r.rank));
    }
    const others = this.db.prepare('SELECT rank FROM p WHERE d <> ? AND oos = 0 ORDER BY rank LIMIT ?').all(me.d, 8 - picked.length);
    return this.cards([...picked, ...others.map((r) => Number(r.rank))]);
  }

  /** The first products of a place, in featured order. */
  best(node: Node | null, n: number, where = 'oos = 0', args: (string | number)[] = []): number[] {
    const col = node && LEVELS[node.level]!.col;
    return this.db.prepare(`SELECT rank FROM p WHERE ${col ? `${col} = ${node.k} AND ` : ''}${where} ORDER BY rank LIMIT ?`).all(...args, n).map((r) => Number(r.rank));
  }

  /** Products that look right in a banner's round frame: on plain white, set in from the edge. Scenes only when there is nothing else. */
  onWhite(node: Node, n: number, skip = new Set<number>()): Summary[] {
    const all = this.cards(this.best(node, 80).filter((r) => !skip.has(r)));
    const plain = all.filter((c) => !SCENES.has(c.id)).map((c) => ({ ...c, image: { ...c.image, fit: 'contain' as const } }));
    return (plain.length ? plain : all).slice(0, n);
  }

  /* ---------------- Categories ---------------- */

  node(id: string) {
    return placeAt(id);
  }
  count(n: Node) {
    return this.places.get(n.k)?.n ?? 0;
  }
  /** A category shows as soon as it has a product; a sub-category once it is full, unless it is all its category holds: "Tablets" opens "Tablets". */
  shown(n: Node): boolean {
    if (n.level < 3) return this.count(n) > 0;
    return this.count(n) >= this.fullShelf && this.count(n) < this.count(n.parent!);
  }
  /** The place itself, or the nearest one above it that is shown. */
  open(id: string): Node | undefined {
    let n = this.node(id);
    while (n && !this.shown(n)) n = n.parent ?? undefined;
    return n;
  }
  inside(n: Node | null): Node[] {
    return (n?.children ?? TAXONOMY.departments).filter((c) => this.shown(c));
  }
  private path(n: Node) {
    return pathOf(n).filter((x) => this.shown(x)).map(ref);
  }
  lowest(n: Node) {
    return this.places.get(n.k)?.low ?? 0;
  }
  /** The photo that stands for a category: the first product of the first sub-category in it, so "Laptops & computers" shows a laptop. */
  images(nodes: Node[]): Map<Node, Img> {
    const first = (n: Node): Node => {
      const c = n.children.find((x) => this.shown(x)) ?? n.children.find((x) => this.count(x));
      return c ? first(c) : n;
    };
    const tops = nodes.flatMap((n) => (this.places.has(n.k) ? [[n, this.places.get(first(n).k)!.top] as const] : []));
    const rows = tops.length ? this.db.prepare(`SELECT rank, card FROM doc WHERE rank IN (${list(tops.map(([, r]) => r))})`).all() : [];
    const by = new Map(rows.map((r) => [Number(r.rank), (JSON.parse(r.card as string) as Card).image]));
    return new Map(tops.map(([n, r]) => [n, this.tile(n) ?? by.get(r)!]));
  }
  /** The picture that stands for a place: the one chosen for it, else its first product on plain white. */
  private tile(n: Node): Img | undefined {
    // A department has a photo of its own: public/assets/categories/store, one per department id.
    if (n.level === 1) return { src: `/EdgeStore/assets/categories/store/${n.id}.webp`, alt: n.name, fit: 'cover' };
    return this.remember(`tile ${n.k}`, () => {
      const chosen = TILE_PRODUCTS[n.id];
      const [card] = chosen ? this.cards(this.ranksOf([chosen])) : [];
      if (card) return card.image;
      const [first] = this.cards(this.best(n, 40)).filter((c) => !SCENES.has(c.id));
      return first?.image;
    });
  }
  link(n: Node): store.CategoryLink {
    return { ...ref(n), count: this.count(n) };
  }
  menu(): store.StoreMenu {
    return this.remember('menu', () => {
      const departments = this.inside(null);
      const images = this.images(departments);
      return {
        departments: departments.map((d) => ({ ...this.link(d), blurb: d.blurb, icon: d.icon, image: images.get(d) ?? null, categories: this.inside(d).map((c) => this.link(c)) })),
        total: this.total,
        brandTotal: this.brands.length,
      };
    });
  }

  category(id: string): store.CategoryPage {
    const n = this.open(id);
    if (!n) fail(404, 'not_found', 'That category does not exist.');
    return this.remember(`category ${n.id}`, () => {
      const kids = this.inside(n);
      const images = this.images([n, ...kids]);
      const brands = this.count(n) ? this.brandCounts(this.cells(this.baseOf(n))) : [];
      return {
        ...this.link(n),
        level: n.level,
        blurb: n.blurb,
        icon: n.icon,
        path: this.path(n),
        image: images.get(n) ?? null,
        children: kids.map((c) => ({ ...this.link(c), image: images.get(c) ?? null, children: this.inside(c).map((x) => this.link(x)) })),
        brands: brands.slice(0, 12).map((b) => ({ ...b, href: `${ref(n).href}${n.level === 1 ? '?' : '&'}brands=${brandParam(b.name)}` })),
        brandTotal: brands.length,
        featured: this.cards(this.best(n, 3)),
      };
    });
  }

  /** A department as a shop front. Every product appears once. */
  department(id: string): store.DepartmentPage {
    const d = this.open(id);
    if (!d || d.level !== 1 || d.id !== id) fail(404, 'not_found', 'That department does not exist.');
    return this.remember(`department ${d.id}`, () => {
      const kids = this.inside(d);
      const images = this.images(kids);
      const used = new Set<number>();
      const take = (n: Node, count: number) => {
        const ranks = this.best(n, count + used.size).filter((r) => !used.has(r)).slice(0, count);
        ranks.forEach((r) => used.add(r));
        return ranks;
      };
      const tones = ['burgundy', 'lavender', 'blush'] as const;
      // Banners lead to one kind of thing (sofas, drills); the aisles below lead to whole categories. So no title is said twice.
      // A category that is itself one kind of thing (tablets) stands for itself.
      const kinds = kids.filter((c) => this.count(c) >= this.fullShelf).flatMap((c) => (this.inside(c).length ? this.inside(c).slice(0, 2) : [c]));
      const within = (n: Node) => (n.level === 2 ? n : n.parent);
      const first = (n: Node, i: number) => kinds.findIndex((x) => within(x) === within(n)) === i;
      const spread = [...kinds.filter(first), ...kinds.filter((n, i) => !first(n, i))];
      const banners = [...new Set([...spread, ...kids])].slice(0, 3).flatMap((c, i) => {
        const [lead, ...more] = this.onWhite(c, 3, used);
        if (!lead) return [];
        used.add(this.ranksOf([lead.id])[0]!);
        return [{ id: c.id, lead: PLACE_LEAD, accent: inTitle(c.name), cta: 'Shop now', href: ref(c).href, tone: tones[i]!, images: [lead, ...more].map((p) => p.image), product: lead }];
      });
      const cells = this.cells(this.baseOf(d));
      const all = cells.reduce((a, c) => a + c.n, 0);
      const holds = (from: boolean, points: number) => cells.reduce((a, c) => a + ((from ? BANDS[c.band]![0] >= points : BANDS[c.band]![1] <= points) ? c.n : 0), 0);
      const points = (DEAR.has(d.id) ? [[false, 50000], [true, 50000]] as const : [[false, 5000], [false, 15000], [false, 25000], [false, 50000]] as const)
        .map(([from, n]) => ({ points: n, from, count: holds(from, n), href: `${ref(d).href}?${from ? 'min' : 'max'}=${n}${from ? '' : '&sort=points_desc'}` }))
        .filter((x) => x.count >= 5 && x.count < all * 0.9) // one that covers nearly everything narrows nothing
        .slice(0, 2);
      const aisles: store.DepartmentPage['aisles'] = [];
      // The first shelf is about something other than the first banner.
      const about = spread[0] && within(spread[0]);
      for (const c of kids.length > 2 && about === kids[0] ? [...kids.slice(1, 2), kids[0]!, ...kids.slice(2)] : kids) {
        if (aisles.length === 4) break;
        const ranks = take(c, 8);
        const items = this.cards(ranks);
        // The picture is one that is not on the shelf beside it, nor on the banners.
        if (items.length >= 5) aisles.push({ ...this.link(c), image: (this.onWhite(c, 1, used)[0] ?? items.at(-1)!).image, children: this.inside(c).map((x) => this.link(x)), items });
      }
      const brands = this.brandCounts(cells);
      return {
        ...this.link(d),
        front: kids.length > 1 && this.count(d) >= 60,
        categories: kids.map((c) => ({ ...this.link(c), image: images.get(c)! })),
        banners,
        points,
        shopBy: this.shopBy(d),
        brands: brands.length < 4 ? [] : brands.slice(0, 12).map((b) => ({ ...b, href: `${ref(d).href}?brands=${brandParam(b.name)}` })),
        aisles,
        items: this.cards(take(d, 12)),
      };
    });
  }
  private shopBy(d: Node): store.DepartmentPage['shopBy'] {
    const [lead, accent, category, label] = SHOP_BY[d.id]!;
    const c = this.node(category)!;
    if (!this.shown(c)) return null;
    const rows = this.db.prepare('SELECT value, COUNT(*) n FROM spec JOIN p ON p.rank = spec.rank WHERE p.c = ? AND label = ? GROUP BY value').all(c.k, label) as unknown as { value: string; n: number }[];
    const top = this.topValues(rows.filter((r) => r.n > 1 && !r.value.startsWith('All')), 10);
    return top.length < 3 ? null : { lead, accent, values: top.map((r) => ({ value: r.value, count: r.n, href: `${ref(c).href}&specs=${encodeURIComponent(`${label}:${r.value}`)}` })) };
  }

  /* ---------------- Brands ---------------- */

  brandList(q: { letter?: string; q?: string; cursor?: string; limit: number }) {
    const text = q.q?.trim().toLowerCase();
    const hits = this.brands.filter((b) => (!text || b.low.includes(text)) && (!q.letter || b.letter === q.letter.toUpperCase()));
    const start = Number(q.cursor) || 0;
    const letters = this.remember('letters', () => {
      const by = new Map<string, number>();
      for (const b of this.brands) by.set(b.letter, (by.get(b.letter) ?? 0) + 1);
      return [...by].map(([letter, count]) => ({ letter, count })).sort((a, b) => a.letter.localeCompare(b.letter));
    });
    return { items: hits.slice(start, start + q.limit).map(brandLink), total: hits.length, nextCursor: start + q.limit < hits.length ? String(start + q.limit) : null, letters };
  }
  topBrands(n: number) {
    return this.remember(`brands ${n}`, () => [...this.brands].sort((a, b) => b.n - a.n || (a.low < b.low ? -1 : 1)).slice(0, n).map((b) => ({ name: b.name, count: b.n })));
  }

  /* ---------------- Suggestions ---------------- */

  /** Places with a word of their name starting like this, widest first. */
  private namedLike(text: string) {
    const starts = (name: string) => ` ${name.toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`.includes(` ${text}`);
    return TAXONOMY.all.filter((n) => this.shown(n) && starts(n.name)).sort((a, b) => a.level - b.level || this.count(b) - this.count(a));
  }

  /** What a search shows first: the shelf it names, or else the products that carry every word in their own name. */
  private order(plan: Plan, node: Node | null): string[] | undefined {
    const col = (n: Node) => LEVELS[n.level]!.col!;
    const named = plan.named.every((f) => f.length) ? plan.named.map((f) => `(${f.map((w) => `'-' || p.id || '-' LIKE '%-${w}-%'`).join(' OR ')})`).join(' AND ') : null;
    const known = node ? undefined : SHELF_WORD[plan.about];
    if (known) {
      const nodes = known.replace('+', '').split(' ').map((id) => this.node(id)!).filter((n) => this.count(n));
      const inside = nodes.length ? `p.s IN (${list(nodes.map((n) => n.k))})` : null;
      if (inside && !known.startsWith('+')) return [inside];
      return [...(inside && named ? [`(${inside} AND ${named})`] : []), ...(named ? [named] : [])];
    }
    const shelf = node ? undefined : this.mostAbout(plan.about);
    if (shelf) return [`p.${col(shelf[0]!)} IN (${list(shelf.map((n) => n.k))})`];
    return named ? [named] : undefined;
  }

  /** The shelves named after a search, inside the widest place that is: "coffee" → ground, beans, instant. */
  private mostAbout(text: string): Node[] | undefined {
    // Whole words only, one or many: "table" is not "tablets".
    const forms = [text, `${text}s`, `${text}es`];
    const named = (n: Node) => forms.some((f) => ` ${n.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${f} `));
    const places = TAXONOMY.all.filter((n) => this.count(n) >= 5 && named(n)).sort((a, b) => a.level - b.level || this.count(b) - this.count(a));
    const top = places[0];
    if (!top) return undefined;
    // Sub-categories too small to have a page of their own still count here.
    const inside = TAXONOMY.all.filter((n) => n.level === 3 && this.count(n) >= 5 && named(n) && (n === top || n.parent === top || n.parent?.parent === top));
    return inside.length ? inside : [top];
  }

  suggest(raw: string): store.Suggestions {
    const text = raw.trim().toLowerCase();
    if (text.length < 2) return { categories: [], brands: [], products: [] };
    return this.remember(`suggest ${text}`, () => {
      const categories = this.namedLike(text).slice(0, 4);
      const brands = this.brands.filter((b) => ` ${b.low}`.includes(` ${text}`)).sort((a, b) => b.n - a.n).slice(0, 3);
      const plan = planSearch(this, raw, true);
      const products = plan.empty ? [] : (plan.ranks?.slice(0, 5) ?? this.page(this.baseOf(null, plan), plan.max === null ? [] : [`points <= ${plan.max}`], [], plan.cheapestFirst ? 'points_asc' : 'popular', undefined, 5).ranks);
      return { categories: categories.map((n) => ({ ...this.link(n), within: n.parent?.name ?? null })), brands: brands.map(brandLink), products: this.cards(products) };
    });
  }

  /* ---------------- Lists ---------------- */

  private baseOf(node: Node | null, plan?: Plan, collection?: string, ranks?: number[], specs: Spec[] = []): Base {
    const col = node && LEVELS[node.level]!.col;
    const base: Base = { key: `${node?.k ?? 0}`, node, from: 'p', where: col ? [`p.${col} = ${node.k}`] : [], args: [], whole: true, ranks: null };
    const narrow = (key: string, where: string) => {
      base.key += `|${key}`;
      base.where.push(where);
      base.whole = false;
    };
    const fixed = ranks ?? plan?.ranks;
    if (fixed) {
      narrow(`ranks ${fixed.join()}`, `p.rank IN (${list(fixed)})`);
      base.ranks = fixed;
    } else if (plan?.match) {
      base.from = 'words JOIN p ON p.rank = words.rowid';
      base.key += `|${plan.match}`;
      base.where.unshift('words MATCH ?');
      base.args.push(plan.match);
      base.whole = false;
      // "Coffee" shows coffee before coffee tables.
      if (plan.about.length > 1) base.first = this.order(plan, node);
    }
    if (plan?.empty) narrow('empty', '0');
    for (const s of specs) {
      narrow(`spec ${s.label}=${s.values.join('|')}`, `p.rank IN (SELECT rank FROM spec WHERE label = ? AND value IN (${s.values.map(() => '?').join(',')}))`);
      base.args.push(s.label, ...s.values);
    }
    if (collection === 'new') narrow('new', 'added <= 30');
    if (collection === 'deals') narrow('deals', 'usual IS NOT NULL');
    return base;
  }

  /** How the products of a base are spread, points filter left aside. */
  private cells(base: Base): Cell[] {
    return this.remember(`cells ${base.key}`, () => {
      const child = LEVELS[base.node?.level ?? 0]!.child;
      const sql = base.whole
        ? `SELECT child, b, band, days, oos, n FROM tally WHERE node = ${base.node?.k ?? 0}`
        : `SELECT ${child} child, b, band, days, oos, COUNT(*) n FROM ${base.from} WHERE ${base.where.join(' AND ') || '1'} GROUP BY ${child}, b, band, days, oos`;
      return this.db.prepare(sql).all(...base.args) as unknown as Cell[];
    });
  }
  /** Bands a points filter covers whole come from the cells; a band it cuts through is counted product by product. */
  private cellsWithin(base: Base, min: number, max: number): Cell[] {
    if (min <= 0 && max === Infinity) return this.cells(base);
    const whole = new Set(BANDS.flatMap(([lo, hi], i) => (min <= lo && hi <= max ? [i] : [])));
    const cut = BANDS.flatMap(([lo, hi], i) => (!whole.has(i) && lo <= max && hi >= min ? [[Math.max(lo, min), Math.min(hi, max)]] : []));
    const inside = this.cells(base).filter((c) => whole.has(c.band));
    if (!cut.length) return inside;
    return this.remember(`cut ${base.key} ${min} ${max}`, () => {
      const child = LEVELS[base.node?.level ?? 0]!.child;
      const cond = cut.map(([lo, hi]) => (hi === Infinity ? `points >= ${lo}` : `points BETWEEN ${lo} AND ${hi}`)).join(' OR ');
      const part = this.db.prepare(`SELECT ${child} child, b, band, days, oos, COUNT(*) n FROM ${base.from} WHERE ${[...base.where, 'oos IN (0, 1)', `(${cond})`].join(' AND ')} GROUP BY ${child}, b, band, days, oos`).all(...base.args) as unknown as Cell[];
      return [...inside, ...part];
    });
  }
  private brandCounts(cells: Cell[], keep: (c: Cell) => boolean = () => true) {
    const by = new Map<number, number>();
    for (const c of cells) if (keep(c)) by.set(c.b, (by.get(c.b) ?? 0) + c.n);
    return [...by].map(([k, count]) => ({ name: this.brandByKey.get(k)!.name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /** One page of ranks, read off the index that already holds this order. */
  private page(base: Base, filters: string[], args: (string | number)[], sort: store.ProductSort, cursor: string | undefined, limit: number): { ranks: number[]; next: string | null } {
    const where = [...base.where, ...filters];
    const all = [...base.args, ...args];
    const run = (extra: string[], more: (string | number)[], order: string, n: number) => this.db.prepare(`SELECT p.rank, points, added FROM ${base.from} WHERE ${[...where, ...extra].join(' AND ') || '1'} ORDER BY ${order} LIMIT ${n}`).all(...all, ...more);

    if (base.ranks && sort === 'popular') {
      const ok = new Set(run([], [], 'p.rank', base.ranks.length).map((r) => Number(r.rank)));
      const kept = base.ranks.filter((r) => ok.has(r));
      const start = Number(cursor) || 0;
      return { ranks: kept.slice(start, start + limit), next: start + limit < kept.length ? String(start + limit) : null };
    }
    if (sort === 'popular') {
      const key = base.from === 'p' ? 'p.rank' : 'words.rowid';
      if (base.first) {
        const [part0, from] = cursor ? cursor.split('.').map(Number) : [0, 0];
        const rows: { rank: number; part: number }[] = [];
        for (let part = part0 || 0; part <= base.first.length && rows.length <= limit; part++) {
          const after = part === part0 && from ? from : 0;
          rows.push(...run([...base.first.slice(0, part).map((c) => `NOT (${c})`), ...(base.first[part] ? [base.first[part]] : []), `${key} > ?`], [after], key, limit + 1 - rows.length).map((r) => ({ rank: Number(r.rank), part })));
        }
        const last = rows[limit - 1];
        return { ranks: rows.slice(0, limit).map((r) => r.rank), next: rows.length > limit && last ? `${last.part}.${last.rank}` : null };
      }
      const rows = run(cursor ? [`${key} > ?`] : [], cursor ? [Number(cursor) || 0] : [], key, limit + 1);
      const ranks = rows.slice(0, limit).map((r) => Number(r.rank));
      return { ranks, next: rows.length > limit ? String(ranks.at(-1)) : null };
    }
    // In-stock products first, then the rest, each in order. The cursor says how far we got: stock, value, rank.
    const col = sort === 'new' ? 'added' : 'points';
    const down = sort === 'points_desc';
    const [oos0, value, rank] = cursor ? cursor.split('.').map(Number) : [0, null, null];
    const rows: (Row & { part: number })[] = [];
    for (let oos = oos0 || 0; oos < 2 && rows.length <= limit; oos++) {
      const from = value !== null && value !== undefined && oos === oos0;
      rows.push(...run([`oos = ${oos}`, ...(from ? [`(${col}, p.rank) ${down ? '<' : '>'} (?, ?)`] : [])], from ? [value, rank!] : [], `${col} ${down ? 'DESC' : 'ASC'}, p.rank ${down ? 'DESC' : 'ASC'}`, limit + 1 - rows.length).map((r) => ({ ...r, part: oos })));
    }
    const shown = rows.slice(0, limit);
    const last = shown.at(-1);
    return { ranks: shown.map((r) => Number(r.rank)), next: rows.length > limit && last ? `${last.part}.${last[col]}.${last.rank}` : null };
  }

  list(q: Query) {
    const id = q.sub ?? (q.category && q.category !== 'all' ? q.category : undefined);
    const node = id ? this.open(id) : null;
    if (id && !node) fail(404, 'not_found', 'That category does not exist.');
    const plan = q.q?.trim() ? this.remember(`plan ${q.q}`, () => planSearch(this, q.q!)) : undefined;
    const ids = q.ids === undefined ? undefined : this.ranksOf(q.ids.split(',').filter(Boolean).slice(0, 100));
    const specs = specsOf(q.specs);
    const make = (s: Spec[]) => this.baseOf(node ?? null, plan, q.collection, ids, s);
    const base = make(specs);

    // The member's filters
    const min = q.minPoints ?? 0;
    const max = Math.min(q.maxPoints ?? Infinity, plan?.max ?? Infinity, q.collection === 'under-10k' ? 10000 : Infinity);
    const names = [...new Set(splitBrands(q.brands ?? ''))].slice(0, 50);
    const brandKeys = new Set(names.map((b) => this.brandByName.get(b) ?? 0));
    const sort = q.sort === 'popular' && plan?.cheapestFirst ? 'points_asc' : q.sort;
    const filters: string[] = [];
    if (min > 0) filters.push(`points >= ${Math.trunc(min)}`);
    if (max !== Infinity) filters.push(`points <= ${Math.trunc(max)}`);
    if (q.maxDeliveryDays !== undefined) filters.push(`days <= ${Math.trunc(q.maxDeliveryDays)}`);
    if (q.inStock) filters.push('oos = 0');
    if (brandKeys.size) filters.push(`b IN (${list([...brandKeys])})`);
    const { ranks, next } = this.page(base, filters, [], sort, q.cursor, q.limit);

    return {
      items: this.cards(ranks),
      nextCursor: next,
      corrected: plan?.corrected ?? null,
      path: node ? this.path(node) : [],
      ...this.counts(base, this.specFacets(node ?? null, make, specs, filters), { min, max, names, brandKeys, days: q.maxDeliveryDays, inStock: !!q.inStock, look: q.brandQ?.trim().toLowerCase() }),
    };
  }

  /** The total and the filter counts. Each group ignores its own filter, so it tells the member what changing it would give. */
  private counts(base: Base, specs: store.ProductFacets['specs'], f: { min: number; max: number; names: string[]; brandKeys: Set<number>; days?: number; inStock: boolean; look?: string }) {
    return this.remember(`counts ${base.key} ${JSON.stringify([specs.map((s) => s.label), f.min, f.max === Infinity ? null : f.max, f.names, f.days, f.inStock, f.look])}`, () => {
      const inBrand = (c: Cell) => !f.brandKeys.size || f.brandKeys.has(c.b);
      const inDays = (c: Cell) => f.days === undefined || c.days <= f.days;
      const inStock = (c: Cell) => !f.inStock || !c.oos;
      const sum = (cells: Cell[], keep: (c: Cell) => boolean) => cells.reduce((a, c) => (keep(c) ? a + c.n : a), 0);
      const every = this.cells(base);
      const cells = this.cellsWithin(base, f.min, f.max);
      const brands = this.brandCounts(cells, (c) => inDays(c) && inStock(c));
      const shown = (f.look ? brands.filter((b) => b.name.toLowerCase().includes(f.look!)) : brands).slice(0, BRANDS_SHOWN);
      for (const b of f.names) if (!shown.some((x) => x.name === b)) shown.unshift(brands.find((x) => x.name === b) ?? { name: b, count: 0 });
      return {
        total: sum(cells, (c) => inBrand(c) && inDays(c) && inStock(c)),
        facets: {
          type: base.node && base.from === 'p' && !base.ranks ? (lookOf(base.node)?.type ?? null) : null,
          specs,
          subs: this.subs(base, f.brandKeys),
          brands: shown,
          brandTotal: brands.length,
          points: this.range(base),
          inStock: sum(cells, (c) => inBrand(c) && inDays(c) && !c.oos),
          delivery: DELIVERY.map((d) => ({ ...d, count: sum(cells, (c) => c.days <= d.days && inBrand(c) && inStock(c)) })),
          pointRanges: POINT_RANGES.map((r) => ({ ...r, count: sum(every, (c) => inBrand(c) && inDays(c) && inStock(c) && BANDS[c.band]![0] >= (r.min ?? 0) && BANDS[c.band]![1] <= (r.max ?? Infinity)) })),
        },
      };
    });
  }

  /**
   * The facts worth filtering on here: ones many of these products share, with a real choice between values.
   * A group ignores its own ticks, so it tells the member what adding another would give.
   */
  private specFacets(node: Node | null, make: (s: Spec[]) => Base, picked: Spec[], filters: string[]): store.ProductFacets['specs'] {
    if (!node || node.level === 1) return [];
    const rowsOf = (base: Base) =>
      this.remember(`specs ${base.key} ${filters.join()}`, () =>
        this.db.prepare(`SELECT label, value, COUNT(*) n FROM spec JOIN (SELECT p.rank r FROM ${base.from} WHERE ${[...base.where, ...filters].join(' AND ')}) ON r = spec.rank GROUP BY label, value`).all(...base.args) as unknown as { label: string; value: string; n: number }[],
      );
    // Which facts to offer depends on the category alone, so groups never jump about while filtering.
    const labels = this.labels(node);
    return [...new Set([...labels, ...picked.map((s) => s.label)])].map((label) => {
      const mine = picked.find((s) => s.label === label)?.values ?? [];
      const rows = rowsOf(make(picked.filter((s) => s.label !== label))).filter((r) => r.label === label);
      const top = this.topValues(rows, 10);
      for (const v of mine) if (!top.some((r) => r.value === v)) top.push(rows.find((r) => r.value === v) ?? { value: v, n: 0 });
      return { label, values: top.map((r) => ({ value: r.value, count: r.n })) };
    }).filter((g) => g.values.length);
  }
  /** The commonest values, numbers and sizes from low to high. */
  private topValues(rows: { value: string; n: number }[], n: number) {
    const top = [...rows].sort((a, b) => b.n - a.n || a.value.localeCompare(b.value, 'en', { numeric: true })).slice(0, n);
    // Mostly numbers or sizes: those in order, any words after them.
    const known = top.filter((r) => orderOf(r.value) !== null);
    if (known.length * 2 <= top.length) return top;
    return [...known.sort((a, b) => orderOf(a.value)! - orderOf(b.value)!), ...top.filter((r) => orderOf(r.value) === null)];
  }
  private labels(node: Node): string[] {
    const col = LEVELS[node.level]!.col;
    return this.remember(`labels ${node.k}`, () => {
      const by = new Map<string, number[]>();
      for (const r of this.db.prepare(`SELECT label, value, COUNT(*) n FROM spec JOIN p ON p.rank = spec.rank WHERE p.${col} = ? GROUP BY label, value`).all(node.k)) by.set(String(r.label), [...(by.get(String(r.label)) ?? []), Number(r.n)]);
      const need = Math.max(8, this.count(node) * 0.3);
      return lookOf(node)!.filters.filter((label) => {
        const shared = (by.get(label) ?? []).filter((n) => n > 1);
        return shared.length > 1 && shared.reduce((a, n) => a + n, 0) >= need;
      });
    });
  }

  private range(base: Base) {
    return this.remember(`range ${base.key}`, () => {
      const cells = this.cells(base);
      if (!cells.length) return { min: 0, max: 0 };
      // The two ends of the points index.
      const end = (fn: string) => Number(this.db.prepare(`SELECT ${fn}(x) x FROM (SELECT ${fn}(points) x FROM ${base.from} WHERE ${[...base.where, 'oos = 0'].join(' AND ')} UNION ALL SELECT ${fn}(points) FROM ${base.from} WHERE ${[...base.where, 'oos = 1'].join(' AND ')})`).get(...base.args, ...base.args)!.x);
      return { min: end('MIN'), max: end('MAX') };
    });
  }

  /** One level down, with counts; at the lowest level, the neighbours. */
  private subs(base: Base, brands: Set<number>): store.ProductFacets['subs'] {
    return this.remember(`subs ${base.key} ${[...brands].join()}`, () => {
      const n = base.node;
      const leaf = n?.level === 3;
      const kids = leaf ? n.parent!.children : (n?.children ?? TAXONOMY.departments);
      const count = new Map<number, number>();
      if (leaf) for (const k of kids) count.set(k.k, base.whole ? this.count(k) : 0);
      // A brand's own page shows only the departments it is in.
      const only = !n && brands.size > 0;
      if (!leaf || !base.whole) for (const c of this.cells(base)) if (!only || brands.has(c.b)) count.set(c.child, (count.get(c.child) ?? 0) + c.n);
      const some = kids.filter((k) => this.shown(k) && count.get(k.k));
      if (only && some.length < 2) return [];
      const images = this.images(some);
      return some.map((k) => ({ id: k.id, name: k.name, count: count.get(k.k)!, image: images.get(k)! }));
    });
  }
}

type Spec = { label: string; values: string[] };
/** "Material:Steel|Material:Glass" → one entry for each label. */
function specsOf(raw?: string): Spec[] {
  const by = new Map<string, string[]>();
  for (const part of (raw ?? '').split('|').slice(0, 30)) {
    const i = part.indexOf(':');
    if (i > 0 && i < part.length - 1) by.set(part.slice(0, i), [...(by.get(part.slice(0, i)) ?? []), part.slice(i + 1)]);
  }
  return [...by].map(([label, values]) => ({ label, values }));
}

const ref = (n: Node): store.CategoryRef => {
  const d = pathOf(n)[0]!;
  return { id: n.id, name: n.name, href: n === d ? `/store/c/${n.id}` : `/store/c/${d.id}?sub=${n.id}` };
};
const brandLink = (b: { name: string; n: number }): store.BrandLink => ({ name: b.name, count: b.n, href: `/store/c/all?brands=${brandParam(b.name)}` });
