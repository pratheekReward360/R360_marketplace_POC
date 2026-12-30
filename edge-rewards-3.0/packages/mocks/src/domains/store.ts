// store mock back end — owned by the Store journey.
// Catalogue + wishlist + cart + checkout drafts + store orders (tracking, cancel, return).
import { store, type Address, type SearchHit } from '@edge/api';
import { fmtDay, fmtDayMonth, isoDay, pointsToInr } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, nowIso, onChange, slice } from '../slice';
import { provide } from '../providers';
import { daysFromNow, isoIn, paginate } from '../util';
import { onPaid } from '../shared/payments';
import { ordersSlice, recordOrder } from '../shared/orders';
import { refundPoints } from '../shared/wallet';
import { notify } from '../shared/notifications';
import { addressesSlice, cards } from '../shared/account';
import { CATEGORIES, PRODUCTS, reviewsFor, type Def } from './store-catalogue';

type ProductSummary = store.ProductSummary;
type Product = store.Product;
type CartLine = store.CartLine;
type StoreOrder = store.StoreOrder;
type StoreOrderLine = store.StoreOrderLine;

const price = (points: number) => ({ points, inr: pointsToInr(points) });
const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
const catName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? 'Store';

function getDef(id: string): Def {
  const d = byId.get(id);
  if (!d) fail(404, 'not_found', 'We could not find that product. It may have been removed from the store.');
  return d;
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

function summary(d: Def): ProductSummary {
  return {
    id: d.id,
    brand: d.brand,
    name: d.name,
    category: d.category,
    image: d.gallery[0]!,
    price: price(d.points),
    rating: d.rating,
    ratingCount: d.ratingCount,
    deliveryDays: d.days,
    stock: d.stock ?? 'in_stock',
    requiresChoice: (d.variants ?? []).some((g) => g.id === 'size'),
    badge: d.badge ?? null,
    href: `/store/p/${d.id}`,
  };
}

function detail(d: Def): Product {
  return {
    ...summary(d),
    gallery: d.gallery,
    description: d.description,
    highlights: d.highlights,
    specs: d.specs.map(([label, value]) => ({ label, value })),
    variants: d.variants ?? [],
    warranty: d.warranty,
    returnDays: d.returnDays,
    maxQty: maxQtyFor(d),
    reviews: reviewsFor(d, (n) => isoDay(daysFromNow(-n))),
  };
}

const visible = PRODUCTS.filter((p) => p.category !== 'gift-cards');

function sortDefs(list: Def[], sort: store.ProductSort) {
  const l = [...list];
  if (sort === 'points_asc') l.sort((a, b) => a.points - b.points);
  else if (sort === 'points_desc') l.sort((a, b) => b.points - a.points);
  else if (sort === 'new') l.sort((a, b) => a.added - b.added);
  else l.sort((a, b) => b.pop - a.pop);
  // Out-of-stock items sink to the end of every sort.
  return l.sort((a, b) => Number(a.stock === 'out_of_stock') - Number(b.stock === 'out_of_stock'));
}

const matches = (d: Def, q: string) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = `${d.brand} ${d.name} ${catName(d.category)} ${d.highlights.join(' ')}`.toLowerCase();
  return words.every((w) => hay.includes(w));
};

const POINT_RANGES = [
  { id: 'u5', label: 'Under 5,000', min: null, max: 5000 },
  { id: '5-15', label: '5,000 – 15,000', min: 5000, max: 15000 },
  { id: '15-50', label: '15,000 – 50,000', min: 15000, max: 50000 },
  { id: '50+', label: '50,000 and above', min: 50000, max: null },
];

const DELIVERY_BUCKETS = [
  { days: 2, label: 'In 2 days' },
  { days: 3, label: 'In 3 days' },
  { days: 5, label: 'In 5 days' },
];

handle(store.getHome, () => {
  const bestsellers = sortDefs(visible, 'popular').filter((d) => d.stock !== 'out_of_stock');
  const under10 = sortDefs(
    visible.filter((d) => d.points <= 10000),
    'popular',
  );
  const fresh = sortDefs(visible, 'new').slice(0, 8);
  return {
    total: visible.length,
    categories: CATEGORIES.map((c) => ({
      id: c.id,
      name: c.name,
      blurb: c.blurb,
      image: c.image,
      count: c.href ? 200 : visible.filter((p) => p.category === c.id).length,
      href: c.href ?? `/store/c/${c.id}`,
    })),
    collections: [
      { id: 'bestsellers', title: 'Bestsellers', sub: 'What EDGE members redeem most this month', href: '/store/c/all?collection=bestsellers', items: bestsellers.slice(0, 8).map(summary) },
      { id: 'under-10k', title: 'Under 10,000 points', sub: 'Little luxuries, easy on your balance', href: '/store/c/all?max=10000&sort=points_desc', items: under10.slice(0, 10).map(summary) },
      { id: 'new', title: 'New in the store', sub: 'Fresh arrivals from brands you love', href: '/store/c/all?sort=new', items: fresh.map(summary) },
    ],
  };
});

handle(store.listProducts, ({ query }) => {
  let base = visible;
  if (query.category && query.category !== 'all') {
    if (!CATEGORIES.some((c) => c.id === query.category)) fail(404, 'not_found', 'That category does not exist.');
    base = base.filter((d) => d.category === query.category);
  }
  if (query.collection === 'under-10k') base = base.filter((d) => d.points <= 10000);
  if (query.collection === 'new') base = base.filter((d) => d.added <= 30);
  if (query.q?.trim()) base = base.filter((d) => matches(d, query.q!));

  const inPoints = (d: Def) => (query.minPoints === undefined || d.points >= query.minPoints) && (query.maxPoints === undefined || d.points <= query.maxPoints);
  const inDays = (d: Def) => query.maxDeliveryDays === undefined || d.days <= query.maxDeliveryDays;
  const brands = (query.brands ?? '')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
  const inBrand = (d: Def) => !brands.length || brands.includes(d.brand);

  // Facets: each one ignores its own filter so the counts tell you what you'd get by changing it.
  const brandPool = base.filter((d) => inPoints(d) && inDays(d));
  const brandCounts = new Map<string, number>();
  brandPool.forEach((d) => brandCounts.set(d.brand, (brandCounts.get(d.brand) ?? 0) + 1));
  for (const b of brands) if (!brandCounts.has(b)) brandCounts.set(b, 0);
  const dayPool = base.filter((d) => inPoints(d) && inBrand(d));
  const pointsPool = base.filter((d) => inDays(d) && inBrand(d));

  const items = base.filter((d) => inPoints(d) && inDays(d) && inBrand(d));
  const sort = query.collection === 'bestsellers' && query.sort === 'popular' ? 'popular' : query.sort;
  const sorted = sortDefs(items, sort);
  const pts = base.map((d) => d.points);
  const pageOut = paginate(sorted, query.cursor, query.limit);
  return {
    ...pageOut,
    items: pageOut.items.map(summary),
    facets: {
      brands: [...brandCounts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      points: { min: pts.length ? Math.min(...pts) : 0, max: pts.length ? Math.max(...pts) : 0 },
      delivery: DELIVERY_BUCKETS.map((b) => ({ ...b, count: dayPool.filter((d) => d.days <= b.days).length })),
      pointRanges: POINT_RANGES.map((r) => ({ ...r, count: pointsPool.filter((d) => (r.min === null || d.points >= r.min) && (r.max === null || d.points <= r.max)).length })),
    },
  };
});

handle(store.getProduct, ({ params }) => detail(getDef(params.id)));

handle(store.similarProducts, ({ params }) => {
  const d = getDef(params.id);
  const same = visible.filter((x) => x.id !== d.id && x.category === d.category);
  const near = same.sort((a, b) => Math.abs(a.points - d.points) - Math.abs(b.points - d.points));
  const extra = sortDefs(
    visible.filter((x) => x.id !== d.id && x.category !== d.category),
    'popular',
  ).slice(0, 4);
  return [...near.slice(0, 6), ...extra].slice(0, 8).map(summary);
});

/* ------------------------------------------------------------------ */
/* Delivery                                                            */
/* ------------------------------------------------------------------ */

const METROS: [string, string][] = [
  ['40', 'Mumbai'],
  ['41', 'Pune'],
  ['11', 'New Delhi'],
  ['12', 'Gurugram'],
  ['20', 'Noida'],
  ['56', 'Bengaluru'],
  ['60', 'Chennai'],
  ['70', 'Kolkata'],
  ['50', 'Hyderabad'],
  ['38', 'Ahmedabad'],
];

function place(pincode: string) {
  if (/^(74[45]|79[0-9]|19[34])/.test(pincode)) return { serviceable: false, city: null, extra: 0 };
  if (!/^[1-8]/.test(pincode)) return { serviceable: false, city: null, extra: 0 };
  const metro = METROS.find(([p]) => pincode.startsWith(p));
  return { serviceable: true, city: metro?.[1] ?? null, extra: metro ? 0 : 2 };
}

const deliverIn = (days: number) => isoDay(daysFromNow(days));

handle(store.checkDelivery, ({ params, query }) => {
  const d = getDef(params.id);
  const p = place(query.pincode);
  if (!p.serviceable) {
    return { pincode: query.pincode, serviceable: false, city: null, deliverBy: null, label: `We don’t deliver to ${query.pincode} yet`, note: 'Try another pincode, like your office.' };
  }
  const by = deliverIn(d.days + p.extra);
  return {
    pincode: query.pincode,
    serviceable: true,
    city: p.city,
    deliverBy: by,
    label: `Free delivery by ${fmtDay(by)}`,
    note: d.stock === 'out_of_stock' ? 'Out of stock right now.' : d.returnDays ? `${d.returnDays}-day returns · ${d.warranty ?? 'Brand warranty'}` : 'Not returnable once opened',
  };
});

/* ------------------------------------------------------------------ */
/* Wishlist                                                            */
/* ------------------------------------------------------------------ */

const wishlist = slice<string[]>('store.wishlist', () => ['apple-watch-se-44', 'mokobara-transit-cabin', 'kama-kumkumadi-oil']);

function wishlistOut() {
  const ids = wishlist.get().filter((id) => byId.has(id));
  return { ids, items: ids.map((id) => summary(byId.get(id)!)) };
}
handle(store.getWishlist, wishlistOut);
handle(store.addToWishlist, ({ params }) => {
  getDef(params.productId);
  wishlist.update((l) => {
    if (!l.includes(params.productId)) l.unshift(params.productId);
  });
  return wishlistOut();
});
handle(store.removeFromWishlist, ({ params }) => {
  wishlist.update((l) => {
    const i = l.indexOf(params.productId);
    if (i >= 0) l.splice(i, 1);
  });
  return wishlistOut();
});

/* ------------------------------------------------------------------ */
/* Variants                                                            */
/* ------------------------------------------------------------------ */

/** Default choice for every group: first in-stock option. */
function defaultVariant(d: Def) {
  const groups = d.variants ?? [];
  if (!groups.length) return null;
  return groups.map((g) => (g.options.find((o) => o.inStock) ?? g.options[0]!).id).join('+');
}

function resolveVariant(d: Def, variantId: string | null | undefined) {
  const groups = d.variants ?? [];
  if (!groups.length) return { variantId: null, label: null, inStock: d.stock !== 'out_of_stock', image: d.gallery[0]! };
  const ids = (variantId ?? '').split('+').filter(Boolean);
  if (ids.length !== groups.length) {
    if (groups.some((g) => g.id === 'size')) fail(422, 'variant_required', 'Pick a size first.');
    return resolveVariant(d, defaultVariant(d));
  }
  const chosen = groups.map((g, i) => g.options.find((o) => o.id === ids[i]) ?? fail(422, 'variant_invalid', `That ${g.label.toLowerCase()} is not available.`));
  const withImage = chosen.find((o) => o.gallery?.length);
  return {
    variantId: ids.join('+'),
    label: chosen.map((o) => o.label).join(' · '),
    inStock: d.stock !== 'out_of_stock' && chosen.every((o) => o.inStock),
    image: withImage?.gallery?.[0] ?? d.gallery[0]!,
  };
}

const maxQtyFor = (d: Def) => (d.stock === 'low' ? 3 : d.points > 100000 ? 2 : 5);

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

interface StoredLine {
  id: string;
  productId: string;
  variantId: string | null;
  qty: number;
}

const cart = slice<{ lines: StoredLine[]; saved: StoredLine[] }>('store.cart', () => ({ lines: [], saved: [] }));

function defaultPincode() {
  const list = addressesSlice.get();
  return (list.find((a) => a.isDefault) ?? list[0])?.pincode ?? '400050';
}

function lineOut(l: StoredLine, pincode = defaultPincode()): CartLine {
  const d = getDef(l.productId);
  const v = resolveVariant(d, l.variantId);
  const p = place(pincode);
  return {
    id: l.id,
    productId: d.id,
    variantId: v.variantId,
    name: d.name,
    brand: d.brand,
    variantLabel: v.label,
    image: v.image.src,
    imageFit: v.image.fit,
    qty: l.qty,
    maxQty: maxQtyFor(d),
    unitPrice: price(d.points),
    inStock: v.inStock,
    deliveryBy: deliverIn(d.days + (p.serviceable ? p.extra : 2)),
    href: `/store/p/${d.id}`,
  };
}

function cartOut() {
  const c = cart.get();
  const lines = c.lines.filter((l) => byId.has(l.productId)).map((l) => lineOut(l));
  const live = lines.filter((l) => l.inStock);
  const points = live.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  return {
    lines,
    count: lines.reduce((a, l) => a + l.qty, 0),
    subtotal: price(points),
    saved: c.saved.filter((l) => byId.has(l.productId)).map((l) => lineOut(l)),
    deliveryBy: live.length ? live.map((l) => l.deliveryBy).sort().at(-1)! : null,
  };
}

handle(store.getCart, cartOut);

handle(store.addToCart, ({ body }) => {
  const d = getDef(body.productId);
  const v = resolveVariant(d, body.variantId);
  if (!v.inStock) fail(409, 'out_of_stock', `${d.name} is out of stock${v.label ? ` in ${v.label}` : ''}.`);
  const max = maxQtyFor(d);
  cart.update((c) => {
    const same = c.lines.find((l) => l.productId === d.id && l.variantId === v.variantId);
    if (same) same.qty = Math.min(max, same.qty + body.qty);
    else c.lines.push({ id: newId('cl'), productId: d.id, variantId: v.variantId, qty: Math.min(max, body.qty) });
    // Adding something you had saved for later moves it out of "saved".
    c.saved = c.saved.filter((l) => !(l.productId === d.id && l.variantId === v.variantId));
  });
  return cartOut();
});

handle(store.updateCartLine, ({ params, body }) => {
  const l = cart.get().lines.find((x) => x.id === params.lineId);
  if (!l) fail(404, 'not_found', 'That item is no longer in your cart.');
  const max = maxQtyFor(getDef(l.productId));
  if (body.qty > max) fail(409, 'max_qty', `You can redeem up to ${max} of this item in one order.`);
  cart.update((c) => {
    c.lines.find((x) => x.id === params.lineId)!.qty = body.qty;
  });
  return cartOut();
});

handle(store.removeCartLine, ({ params }) => {
  cart.update((c) => {
    c.lines = c.lines.filter((l) => l.id !== params.lineId);
  });
  return cartOut();
});

handle(store.saveForLater, ({ params }) => {
  cart.update((c) => {
    const i = c.lines.findIndex((l) => l.id === params.lineId);
    if (i < 0) return;
    const [l] = c.lines.splice(i, 1);
    c.saved.unshift(l!);
  });
  return cartOut();
});

handle(store.moveToCart, ({ params }) => {
  const s = cart.get().saved.find((l) => l.id === params.lineId);
  if (!s) fail(404, 'not_found', 'That item is no longer saved.');
  const out = lineOut(s);
  if (!out.inStock) fail(409, 'out_of_stock', `${out.name} is out of stock right now.`);
  cart.update((c) => {
    c.saved = c.saved.filter((l) => l.id !== params.lineId);
    const same = c.lines.find((l) => l.productId === s.productId && l.variantId === s.variantId);
    if (same) same.qty = Math.min(out.maxQty, same.qty + s.qty);
    else c.lines.push(s);
  });
  return cartOut();
});

handle(store.removeSaved, ({ params }) => {
  cart.update((c) => {
    c.saved = c.saved.filter((l) => l.id !== params.lineId);
  });
  return cartOut();
});

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

type Quote = store.CheckoutQuote;
type Draft = Quote & { id: string; expiresAt: string; cartLineIds: string[] };

const drafts = slice<Record<string, Draft>>('store.drafts', () => ({}));

function getAddress(id: string): Address {
  const a = addressesSlice.get().find((x) => x.id === id);
  if (!a) fail(404, 'address_not_found', 'Pick a delivery address.');
  return a;
}

function quote(addressId: string, buyNow?: { productId: string; variantId?: string | null; qty?: number }): Quote & { cartLineIds: string[] } {
  const address = getAddress(addressId);
  const p = place(address.pincode);
  if (!p.serviceable) fail(409, 'not_serviceable', `We don’t deliver to ${address.pincode} yet. Pick another address.`);
  let stored: StoredLine[];
  if (buyNow) {
    const d = getDef(buyNow.productId);
    const v = resolveVariant(d, buyNow.variantId);
    stored = [{ id: `bn_${d.id}`, productId: d.id, variantId: v.variantId, qty: Math.min(maxQtyFor(d), buyNow.qty ?? 1) }];
  } else {
    stored = cart.get().lines.filter((l) => byId.has(l.productId));
  }
  if (!stored.length) fail(409, 'cart_empty', 'Your cart is empty.');
  const lines = stored.map((l) => lineOut(l, address.pincode));
  const out = lines.find((l) => !l.inStock);
  if (out) fail(409, 'out_of_stock', `${out.name} just went out of stock. Remove it to continue.`);
  const points = lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  return {
    source: buyNow ? 'buy_now' : 'cart',
    lines,
    address,
    count: lines.reduce((a, l) => a + l.qty, 0),
    subtotal: price(points),
    deliveryFeeInr: 0,
    total: price(points),
    deliveryBy: lines.map((l) => l.deliveryBy).sort().at(-1)!,
    cartLineIds: buyNow ? [] : stored.map((l) => l.id),
  };
}

handle(store.getQuote, ({ query }) => {
  const { cartLineIds: _ignored, ...q } = quote(query.addressId, query.productId ? { productId: query.productId, variantId: query.variantId, qty: query.qty } : undefined);
  return q;
});

handle(store.createDraft, ({ body }) => {
  const q = quote(body.addressId, body.buyNow);
  const draft: Draft = { ...q, id: newId('sd'), expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
  drafts.update((m) => {
    m[draft.id] = draft;
  });
  const { cartLineIds: _ignored, ...out } = draft;
  return out;
});

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

interface StoredOrder {
  id: string;
  placedAt: string;
  deliveryBy: string;
  /** set for seeded, already-delivered orders; new orders progress with time */
  deliveredAt: string | null;
  lines: StoreOrderLine[];
  address: Address;
  paid: { points: number; inr: number };
  cardId: string | null;
  refunded: { points: number; inr: number };
  courier: { name: string; awb: string };
  invoice: string;
  returnDays: number;
  returns: store.StoreReturn[];
}

const orderLine = (d: Def, qty: number, variantLabel: string | null, img: { src: string; fit: 'cover' | 'contain' }, id: string): StoreOrderLine => ({
  id,
  productId: d.id,
  name: d.name,
  brand: d.brand,
  variantLabel,
  image: img.src,
  imageFit: img.fit,
  qty,
  unitPrice: price(d.points),
  state: 'active',
  href: `/store/p/${d.id}`,
});

const seedOrders = (): Record<string, StoredOrder> => {
  const home = addressesSlice.get().find((a) => a.id === 'adr_home') ?? addressesSlice.get()[0]!;
  const milton = byId.get('milton-aura-thermosteel-750')!;
  const puma = byId.get('puma-softride-enzo')!;
  return {
    ord_MLT1: {
      id: 'ord_MLT1',
      placedAt: isoIn(-31, 11, 30),
      deliveryBy: isoDay(daysFromNow(-28)),
      deliveredAt: isoIn(-28, 14, 10),
      lines: [orderLine(milton, 1, 'Black', milton.gallery[0]!, 'ol_MLT1')],
      address: home,
      paid: { points: 5525, inr: 0 },
      cardId: null,
      refunded: { points: 0, inr: 0 },
      courier: { name: 'Delhivery', awb: '1490 2238 7765' },
      invoice: 'ER/MH/26-27/004512',
      returnDays: 7,
      returns: [],
    },
    ord_PMA3: {
      id: 'ord_PMA3',
      placedAt: isoIn(-6, 20, 15),
      deliveryBy: isoDay(daysFromNow(-3)),
      deliveredAt: isoIn(-3, 13, 40),
      lines: [orderLine(puma, 1, 'Black · UK 9', puma.gallery[0]!, 'ol_PMA3')],
      address: home,
      paid: { points: 17995, inr: 0 },
      cardId: null,
      refunded: { points: 0, inr: 0 },
      courier: { name: 'Blue Dart', awb: '7731 0954 2281' },
      invoice: 'ER/MH/26-27/006108',
      returnDays: 10,
      returns: [],
    },
  };
};

const ordersStore = slice<Record<string, StoredOrder>>('store.orders', seedOrders);

type Stage = 'placed' | 'packed' | 'shipped' | 'out_for_delivery' | 'delivered';
const STAGES: Stage[] = ['placed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

/** New orders move along with time: packed after an hour, shipped next day, out for delivery on the day. */
function stageOf(o: StoredOrder): Stage {
  if (o.deliveredAt) return 'delivered';
  const hours = (Date.now() - new Date(o.placedAt).getTime()) / 3_600_000;
  const today = isoDay(new Date());
  if (today > o.deliveryBy) return 'delivered';
  if (today === o.deliveryBy) return new Date().getHours() >= 9 ? 'out_for_delivery' : 'shipped';
  if (hours >= 20) return 'shipped';
  if (hours >= 1) return 'packed';
  return 'placed';
}

const deliveredAtOf = (o: StoredOrder) => o.deliveredAt ?? (stageOf(o) === 'delivered' ? `${o.deliveryBy}T13:30:00.000Z` : null);

function statusOf(o: StoredOrder, stage: Stage): store.StoreOrder['status'] {
  const active = o.lines.filter((l) => l.state === 'active');
  if (!active.length) {
    if (o.lines.every((l) => l.state === 'cancelled')) return { code: 'cancelled', label: 'Cancelled', tone: 'danger' };
    if (o.lines.some((l) => l.state === 'return_scheduled')) return { code: 'return_scheduled', label: 'Return pickup booked', tone: 'brand' };
    return { code: 'returned', label: 'Returned', tone: 'neutral' };
  }
  return {
    placed: { code: 'placed', label: 'Order placed', tone: 'brand' as const },
    packed: { code: 'packed', label: 'Packed', tone: 'brand' as const },
    shipped: { code: 'shipped', label: 'Shipped', tone: 'brand' as const },
    out_for_delivery: { code: 'out_for_delivery', label: 'Out for delivery', tone: 'brand' as const },
    delivered: { code: 'delivered', label: 'Delivered', tone: 'success' as const },
  }[stage];
}

function returnBy(o: StoredOrder) {
  const at = deliveredAtOf(o);
  if (!at || !o.returnDays) return null;
  const d = new Date(at);
  d.setDate(d.getDate() + o.returnDays);
  return isoDay(d);
}

function orderOut(o: StoredOrder): StoreOrder {
  const stage = stageOf(o);
  const idx = STAGES.indexOf(stage);
  const cancelledAll = o.lines.every((l) => l.state === 'cancelled');
  const deliveredAt = deliveredAtOf(o);
  const shipDay = new Date(o.placedAt);
  shipDay.setDate(shipDay.getDate() + 1);
  const subs: Record<Stage, string | null> = {
    placed: `${fmtDay(o.placedAt)}, ${new Date(o.placedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`,
    packed: idx >= 1 ? 'Packed at the Bhiwandi fulfilment centre' : 'We’re packing it at the Bhiwandi fulfilment centre',
    shipped: idx >= 2 ? `With ${o.courier.name} · AWB ${o.courier.awb}` : `Expected ${fmtDay(shipDay)}`,
    out_for_delivery: idx === 3 ? 'With your delivery partner today' : idx > 3 && deliveredAt ? `${fmtDay(deliveredAt)} morning` : null,
    delivered: deliveredAt ? `${fmtDay(deliveredAt)} · Handed to ${o.address.name.split(' ')[0]}` : `Arriving by ${fmtDay(o.deliveryBy)}`,
  };
  const titles: Record<Stage, string> = { placed: 'Order placed', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered' };
  const tracking = cancelledAll
    ? [{ code: 'placed' as const, title: 'Order placed', sub: subs.placed, state: 'done' as const }]
    : STAGES.map((s, i) => ({ code: s, title: titles[s], sub: subs[s], state: (i < idx || (i === idx && s === 'delivered') ? 'done' : i === idx ? 'current' : 'todo') as 'done' | 'current' | 'todo' }));
  const rb = returnBy(o);
  const today = isoDay(new Date());
  const anyActive = o.lines.some((l) => l.state === 'active');
  const canCancel = anyActive && idx < 2;
  const canReturn = anyActive && stage === 'delivered' && !!rb && today <= rb;
  const note = !anyActive ? null : stage === 'delivered' ? (!o.returnDays ? 'These items can’t be returned once opened.' : rb && today > rb ? `Return window closed on ${fmtDayMonth(rb)}` : rb ? `Return or exchange by ${fmtDay(rb)}` : null) : idx >= 2 ? 'It’s on the way, so it can’t be cancelled now. You can return it after delivery.' : null;
  const card = o.cardId ? cards.find((c) => c.id === o.cardId) : null;
  const subtotal = o.lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  return {
    id: o.id,
    status: statusOf(o, stage),
    placedAt: o.placedAt,
    deliveryBy: o.deliveryBy,
    deliveredAt,
    lines: o.lines,
    address: o.address,
    tracking,
    courier: idx >= 2 && !cancelledAll ? o.courier : null,
    payment: {
      subtotal: price(subtotal),
      deliveryFeeInr: 0,
      total: price(subtotal),
      paid: o.paid,
      card: card ? { name: card.name.replace('Axis Bank ', ''), last4: card.last4 } : null,
      refunded: o.refunded,
    },
    invoice: { number: o.invoice, gstin: '27AAGCR4375J1ZT' },
    actions: { canCancel, canReturn, returnBy: rb, note },
    returns: o.returns,
  };
}

function summaryOf(o: StoredOrder) {
  const out = orderOut(o);
  const first = o.lines[0]!;
  const n = o.lines.reduce((a, l) => a + l.qty, 0);
  const more = o.lines.length > 1 ? ` + ${o.lines.length - 1} more` : '';
  return {
    id: o.id,
    kind: 'store' as const,
    title: `${shortName(first.name)}${more}`,
    subtitle: `${n} item${n === 1 ? '' : 's'} · ${out.status.code === 'delivered' ? 'Delivered' : out.status.code === 'placed' || out.status.code === 'packed' || out.status.code === 'shipped' || out.status.code === 'out_for_delivery' ? `Arriving by ${fmtDayMonth(o.deliveryBy)}` : out.status.label}`,
    image: first.image,
    status: out.status,
    paid: o.paid,
    createdAt: o.placedAt,
    href: `/orders/${o.id}`,
  };
}

const shortName = (name: string) => (name.length > 46 ? `${name.slice(0, 44).trimEnd()}…` : name);

function getOrderOrFail(id: string) {
  const o = ordersStore.get()[id];
  if (!o) fail(404, 'not_found', 'We could not find that order.');
  return o;
}

handle(store.getOrder, ({ params }) => orderOut(getOrderOrFail(params.id)));

/* ---------- pay → order ---------- */
onPaid('store_order', (refId, intent) => {
  const draft = drafts.get()[refId];
  if (!draft) fail(409, 'draft_expired', 'This checkout expired. Please review your order again.');
  const id = newId('ord');
  const lines: StoreOrderLine[] = draft.lines.map((l, i) => ({
    id: `${id}_l${i + 1}`,
    productId: l.productId,
    name: l.name,
    brand: l.brand,
    variantLabel: l.variantLabel,
    image: l.image,
    imageFit: l.imageFit,
    qty: l.qty,
    unitPrice: l.unitPrice,
    state: 'active',
    href: l.href,
  }));
  const minReturn = Math.min(...draft.lines.map((l) => byId.get(l.productId)?.returnDays ?? 7));
  const o: StoredOrder = {
    id,
    placedAt: nowIso(),
    deliveryBy: draft.deliveryBy,
    deliveredAt: null,
    lines,
    address: draft.address,
    paid: { points: intent.split.points, inr: intent.split.inr },
    cardId: intent.split.inr > 0 ? (intent.split.cardId ?? 'card_burgundy') : null,
    refunded: { points: 0, inr: 0 },
    courier: { name: draft.count > 1 ? 'Blue Dart' : 'Delhivery', awb: [0, 0, 0].map(() => String(Math.floor(1000 + Math.random() * 9000))).join(' ') },
    invoice: `ER/MH/26-27/${String(Math.floor(10000 + Math.random() * 89999)).padStart(6, '0')}`,
    returnDays: minReturn,
    returns: [],
  };
  ordersStore.update((m) => {
    m[id] = o;
  });
  if (draft.source === 'cart') {
    cart.update((c) => {
      c.lines = c.lines.filter((l) => !draft.cartLineIds.includes(l.id));
    });
  }
  drafts.update((m) => {
    delete m[refId];
  });
  recordOrder(summaryOf(o));
  const title = draft.lines.length > 1 ? `${shortName(draft.lines[0]!.name)} + ${draft.lines.length - 1} more` : shortName(draft.lines[0]!.name);
  notify({ kind: 'order', title: 'Order placed', body: `${title}. Arriving by ${fmtDay(draft.deliveryBy)}.`, href: `/orders/${id}`, image: draft.lines[0]!.image });
  return { orderId: id, href: `/orders/${id}?new=1`, title: `Reward Store · ${title}` };
});

/* ---------- cancel / return ---------- */
const CANCEL_REASONS = [
  { id: 'changed-mind', label: 'I changed my mind' },
  { id: 'cheaper', label: 'I found it cheaper elsewhere' },
  { id: 'wrong-address', label: 'Wrong delivery address' },
  { id: 'too-late', label: 'Delivery date is too late' },
  { id: 'other', label: 'Something else' },
];
const RETURN_REASONS = [
  { id: 'size', label: 'Size or fit isn’t right' },
  { id: 'damaged', label: 'Arrived damaged' },
  { id: 'not-as-described', label: 'Not as described' },
  { id: 'wrong-item', label: 'Received the wrong item' },
  { id: 'not-needed', label: 'No longer needed' },
];

function pickupSlots() {
  const out: { id: string; date: string; window: string }[] = [];
  for (let d = 1; d <= 3; d++) {
    const date = isoDay(daysFromNow(d));
    out.push({ id: `${date}-am`, date, window: '9 AM – 1 PM' });
    out.push({ id: `${date}-pm`, date, window: '2 PM – 7 PM' });
  }
  return out;
}

handle(store.getReturnOptions, ({ params }) => {
  const o = getOrderOrFail(params.id);
  const out = orderOut(o);
  const mode: 'cancel' | 'return' | 'closed' = out.actions.canCancel ? 'cancel' : out.actions.canReturn ? 'return' : 'closed';
  const returnable = (l: StoreOrderLine) => (byId.get(l.productId)?.returnDays ?? 0) > 0;
  return {
    mode,
    lines: o.lines.map((l) => ({ ...l, eligible: l.state === 'active' && (mode === 'cancel' || (mode === 'return' && returnable(l))) })),
    reasons: mode === 'cancel' ? CANCEL_REASONS : RETURN_REASONS,
    slots: mode === 'return' ? pickupSlots() : [],
    note: mode === 'closed' ? (out.actions.note ?? 'Nothing in this order can be cancelled or returned now.') : null,
  };
});

handle(store.requestReturn, ({ params, body }) => {
  const o = getOrderOrFail(params.id);
  const out = orderOut(o);
  const mode = out.actions.canCancel ? 'cancel' : out.actions.canReturn ? 'return' : null;
  if (!mode) fail(409, 'not_eligible', out.actions.note ?? 'This order can’t be cancelled or returned now.');
  const chosen = o.lines.filter((l) => body.lineIds.includes(l.id) && l.state === 'active');
  if (!chosen.length) fail(409, 'not_eligible', 'Pick at least one item that can be returned.');
  const reasons = mode === 'cancel' ? CANCEL_REASONS : RETURN_REASONS;
  const reason = reasons.find((r) => r.id === body.reasonId);
  if (!reason) fail(422, 'reason_required', 'Tell us why.');
  let pickup: { date: string; window: string } | null = null;
  if (mode === 'return') {
    const slot = pickupSlots().find((s) => s.id === body.slotId);
    if (!slot) fail(422, 'slot_required', 'Pick a pickup slot.');
    pickup = { date: slot.date, window: slot.window };
  }
  // Refund in the same mix the order was paid: points back now, card part to the card.
  const orderPts = o.lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const valuePts = chosen.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const share = orderPts ? valuePts / orderPts : 0;
  const refund = { points: Math.round(o.paid.points * share), inr: Math.round(o.paid.inr * share) };
  const ret: store.StoreReturn = {
    id: newId('ret'),
    kind: mode,
    lineIds: chosen.map((l) => l.id),
    reason: reason.label,
    pickup,
    refund,
    status: mode === 'cancel' ? { code: 'cancelled', label: 'Cancelled', tone: 'danger' } : { code: 'pickup_scheduled', label: `Pickup ${fmtDayMonth(pickup!.date)}`, tone: 'brand' },
    createdAt: nowIso(),
  };
  const title = chosen.length > 1 ? `${shortName(chosen[0]!.name)} + ${chosen.length - 1} more` : shortName(chosen[0]!.name);
  if (refund.points > 0) {
    refundPoints(refund.points, {
      category: 'store',
      title: `Refund · ${title}`,
      subtitle: mode === 'cancel' ? 'Order cancelled · Reward Store' : 'Return booked · Reward Store',
      ref: { kind: 'store', id: o.id, href: `/orders/${o.id}` },
    });
  }
  const next = ordersStore.update((m) => {
    const x = m[o.id]!;
    x.lines.forEach((l) => {
      if (ret.lineIds.includes(l.id)) l.state = mode === 'cancel' ? 'cancelled' : 'return_scheduled';
    });
    x.refunded = { points: x.refunded.points + refund.points, inr: x.refunded.inr + refund.inr };
    x.returns.unshift(ret);
  })[o.id]!;
  recordOrder(summaryOf(next));
  notify({
    kind: 'order',
    title: mode === 'cancel' ? 'Items cancelled' : 'Return pickup booked',
    body: mode === 'cancel' ? `${title}. ${refund.points.toLocaleString('en-IN')} points are back in your balance.` : `${title}. Pickup ${fmtDay(pickup!.date)}, ${pickup!.window}. ${refund.points.toLocaleString('en-IN')} points refunded.`,
    href: `/orders/${o.id}`,
    image: chosen[0]!.image,
  });
  return { order: orderOut(next), ret };
});

/* ---------- keep "My orders" in step with store orders ---------- */
// Seeded store orders must show in My orders, including after "Reset demo data".
function ensureInMyOrders() {
  const listed = new Set(ordersSlice.get().map((x) => x.id));
  const missing = Object.values(ordersStore.get()).filter((o) => !listed.has(o.id));
  missing.forEach((o) => recordOrder(summaryOf(o)));
}
if (typeof window !== 'undefined') {
  setTimeout(ensureInMyOrders, 0);
  onChange(() => {
    // Defer so we never write while another slice is mid-reset.
    setTimeout(ensureInMyOrders, 0);
  });
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

provide('search.store', (q: string): SearchHit[] => {
  if (!q.trim()) return [];
  return sortDefs(
    visible.filter((d) => matches(d, q)),
    'popular',
  )
    .slice(0, 8)
    .map((d) => ({ id: d.id, type: 'product' as const, title: d.name, subtitle: `${d.brand} · ${catName(d.category)}`, image: d.gallery[0]!.src, href: `/store/p/${d.id}`, price: price(d.points) }));
});
