// store mock back end — owned by the Store journey.
// Catalogue + wishlist + cart + checkout drafts + store orders (tracking, cancel, return).
import { store, type Address, type SearchHit } from '@edge/api';
import { cardCashback, emiPlan, fmtDay, fmtDayMonth, fmtINR, fmtNum, isoDay, pointsToInr, refundPart } from '@edge/core';
import { fail, handle, internal } from '../runtime';
import { newId, nowIso, onChange, slice } from '../slice';
import { provide } from '../providers';
import { daysFromNow, isoIn } from '../util';
import { onPaid } from '../shared/payments';
import { ordersSlice, recordOrder } from '../shared/orders';
import { expiringUsedBy, refundPoints } from '../shared/wallet';
import { notify } from '../shared/notifications';
import { addressesSlice, cards } from '../shared/account';
import { fromServer, known, need, product as getDef } from '../shared/products';

type ProductSummary = store.ProductSummary;
type Product = store.Product;
type CartLine = store.CartLine;
type StoreOrder = store.StoreOrder;
type StoreOrderLine = store.StoreOrderLine;

const price = (points: number) => ({ points, inr: pointsToInr(points) });

/* ------------------------------------------------------------------ */
/* Catalogue: answered by the server's product database                */
/* ------------------------------------------------------------------ */

fromServer(store.getHome, store.getMenu, store.getCategory, store.getDepartment, store.listBrands, store.suggest, store.listProducts, store.getProducts, store.getProduct, store.similarProducts);

const summary = ({ gallery: _g, description: _d, highlights: _h, specs: _s, variants: _v, warranty: _w, returnDays: _r, maxQty: _m, path: _p, ...card }: Product): ProductSummary => card;
const has = (id: string) => !!known(id);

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

handle(store.checkDelivery, async ({ params, query }) => {
  await need([params.id]);
  const d = getDef(params.id);
  const p = place(query.pincode);
  if (!p.serviceable) {
    return { pincode: query.pincode, serviceable: false, city: null, deliverBy: null, label: `We don’t deliver to ${query.pincode} yet`, note: 'Try another pincode, like your office.' };
  }
  const by = deliverIn(d.deliveryDays + p.extra);
  return {
    pincode: query.pincode,
    serviceable: true,
    city: p.city,
    deliverBy: by,
    label: `Free delivery by ${fmtDay(by)}`,
    note: d.stock === 'out_of_stock' ? 'Out of stock right now.' : null,
  };
});

/* ------------------------------------------------------------------ */
/* Wishlist                                                            */
/* ------------------------------------------------------------------ */

const wishlist = slice<string[]>('store.wishlist', () => ['apple-watch-se-44', 'mokobara-transit-cabin', 'kama-kumkumadi-oil']);

async function wishlistOut() {
  await need(wishlist.get());
  const ids = wishlist.get().filter(has);
  return { ids, items: ids.map((id) => summary(getDef(id))) };
}
handle(store.getWishlist, wishlistOut);
handle(store.addToWishlist, async ({ params }) => {
  await need([params.productId]);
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
function defaultVariant(d: Product) {
  const groups = d.variants;
  if (!groups.length) return null;
  return groups.map((g) => (g.options.find((o) => o.inStock) ?? g.options[0]!).id).join('+');
}

function resolveVariant(d: Product, variantId: string | null | undefined) {
  const groups = d.variants;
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
    label: chosen.map((o, i) => (groups[i]!.id === 'size' && !/size/i.test(o.label) ? `Size ${o.label}` : o.label)).join(' · '),
    inStock: d.stock !== 'out_of_stock' && chosen.every((o) => o.inStock),
    image: withImage?.gallery?.[0] ?? d.gallery[0]!,
  };
}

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
    brand: d.byline,
    variantLabel: v.label,
    image: v.image.src,
    imageFit: v.image.fit,
    qty: l.qty,
    maxQty: d.maxQty,
    unitPrice: d.price,
    inStock: v.inStock,
    deliveryBy: deliverIn(d.deliveryDays + (p.serviceable ? p.extra : 2)),
    href: `/store/p/${d.id}`,
  };
}

/* ---------- coupon ---------- */
interface CouponRule extends store.Coupon {
  percent?: number;
  flat?: number;
  cap?: number;
  category?: string;
}
const COUPONS: CouponRule[] = [
  { code: 'EDGE10', title: '10% off, up to 5,000 pts', terms: 'On orders of 20,000 pts (₹4,000) and above', minPoints: 20000, percent: 10, cap: 5000 },
  { code: 'SAVE500', title: '500 pts off', terms: 'On orders of 5,000 pts (₹1,000) and above', minPoints: 5000, flat: 500 },
  { code: 'HOME15', title: '15% off Home & Kitchen, up to 4,000 pts', terms: 'On Home & Kitchen products worth 10,000 pts (₹2,000) and above', minPoints: 10000, percent: 15, cap: 4000, category: 'home-kitchen' },
];
const couponSlice = slice<{ code: string | null }>('store.coupon', () => ({ code: null }));

/** What one coupon takes off these lines, in points; 0 when it doesn't qualify. It comes off the full price, before the split. */
function couponValue(c: CouponRule, lines: CartLine[]) {
  const pool = lines.filter((l) => l.inStock && (!c.category || known(l.productId)?.category === c.category));
  const value = pool.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  if (value < c.minPoints) return 0;
  // whole rupees only
  return Math.floor(Math.min(c.cap ?? Infinity, c.flat ?? (value * (c.percent ?? 0)) / 100) / 5) * 5;
}
/** Coupons that work on these lines, biggest saving first. */
const usable = (lines: CartLine[]) =>
  COUPONS.map((c) => ({ c, off: couponValue(c, lines) }))
    .filter((x) => x.off > 0)
    .sort((a, b) => b.off - a.off);

/** The coupon on these lines: the member's own pick while it qualifies, otherwise the best one. */
function couponFor(lines: CartLine[]): store.AppliedCoupon | null {
  const all = usable(lines);
  const hit = all.find((x) => x.c.code === couponSlice.get().code) ?? all[0];
  return hit ? { code: hit.c.code, title: hit.c.title, discount: price(hit.off), note: null } : null;
}

handle(store.listCoupons, async ({ query }) => {
  await need([query.productId]);
  const lines = query.productId ? [lineOut({ id: 'bn', productId: query.productId, variantId: resolveVariant(getDef(query.productId), query.variantId).variantId, qty: query.qty ?? 1 })] : (await cartOut()).lines;
  return usable(lines).map(({ c: { code, title, terms, minPoints } }) => ({ code, title, terms, minPoints }));
});
handle(store.applyCoupon, ({ body }) => {
  const code = body.code.trim().toUpperCase();
  if (!COUPONS.some((c) => c.code === code)) fail(422, 'coupon_invalid', `${code} isn’t a coupon we recognise.`);
  couponSlice.set({ code });
  return cartOut();
});
handle(store.removeCoupon, () => {
  couponSlice.set({ code: null });
  return cartOut();
});

/** Every product in the cart or saved for later, ready to read. */
const cartReady = () => need([...cart.get().lines, ...cart.get().saved].map((l) => l.productId));

async function cartOut() {
  await cartReady();
  const c = cart.get();
  const lines = c.lines.filter((l) => has(l.productId)).map((l) => lineOut(l));
  const live = lines.filter((l) => l.inStock);
  const points = live.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const coupon = couponFor(lines);
  return {
    lines,
    count: lines.reduce((a, l) => a + l.qty, 0),
    subtotal: price(points),
    coupon,
    total: price(points - (coupon?.discount.points ?? 0)),
    saved: c.saved.filter((l) => has(l.productId)).map((l) => lineOut(l)),
    deliveryBy: live.length ? live.map((l) => l.deliveryBy).sort().at(-1)! : null,
  };
}

handle(store.getCart, cartOut);

handle(store.addToCart, async ({ body }) => {
  await need([body.productId]);
  const d = getDef(body.productId);
  const v = resolveVariant(d, body.variantId);
  if (!v.inStock) fail(409, 'out_of_stock', `${d.name} is out of stock${v.label ? ` in ${v.label}` : ''}.`);
  const max = d.maxQty;
  const already = cart.get().lines.find((l) => l.productId === d.id && l.variantId === v.variantId)?.qty ?? 0;
  if (already + body.qty > max) fail(409, 'max_qty', already ? `You can order up to ${max} of this. Your cart already has ${already}.` : `You can order up to ${max} of this.`);
  cart.update((c) => {
    const same = c.lines.find((l) => l.productId === d.id && l.variantId === v.variantId);
    if (same) same.qty += body.qty;
    else c.lines.push({ id: newId('cl'), productId: d.id, variantId: v.variantId, qty: body.qty });
    // Adding something you had saved for later moves it out of "saved".
    c.saved = c.saved.filter((l) => !(l.productId === d.id && l.variantId === v.variantId));
  });
  return cartOut();
});

handle(store.updateCartLine, async ({ params, body }) => {
  await cartReady();
  const l = cart.get().lines.find((x) => x.id === params.lineId);
  if (!l) fail(404, 'not_found', 'That item is no longer in your cart.');
  const max = getDef(l.productId).maxQty;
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

handle(store.moveToCart, async ({ params }) => {
  await cartReady();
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
type Draft = Quote & { slot: store.DeliverySlot; gift: store.GiftWrap | null; id: string; expiresAt: string; cartLineIds: string[]; returnDays: number[] };

const drafts = slice<Record<string, Draft>>('store.drafts', () => ({}));

/** Three days from the day everything is there, morning and afternoon. */
const WINDOWS = [['am', '09:00 – 13:00'], ['pm', '14:00 – 19:00']] as const;
function slotsFrom(day: string): store.DeliverySlot[] {
  return [0, 1, 2].flatMap((n) => {
    const d = new Date(`${day}T12:00:00`);
    d.setDate(d.getDate() + n);
    const date = isoDay(d);
    return WINDOWS.map(([part, window]) => ({ id: `${date}-${part}`, date, window }));
  });
}
/** Too large to wrap. */
const BULKY = new Set(['refrigerators', 'laundry-machines', 'air-conditioners', 'kitchen-large', 'living-furniture', 'bedroom-furniture', 'dining-furniture', 'office-furniture', 'outdoor-furniture']);

function getAddress(id: string): Address {
  const a = addressesSlice.get().find((x) => x.id === id);
  if (!a) fail(404, 'address_not_found', 'Pick a delivery address.');
  return a;
}

async function quote(addressId: string, buyNow?: { productId: string; variantId?: string | null; qty?: number }): Promise<Quote & { cartLineIds: string[]; returnDays: number[] }> {
  await (buyNow ? need([buyNow.productId]) : cartReady());
  const address = getAddress(addressId);
  const p = place(address.pincode);
  if (!p.serviceable) fail(409, 'not_serviceable', `We don’t deliver to ${address.pincode} yet. Pick another address.`);
  let stored: StoredLine[];
  if (buyNow) {
    const d = getDef(buyNow.productId);
    const v = resolveVariant(d, buyNow.variantId);
    stored = [{ id: `bn_${d.id}`, productId: d.id, variantId: v.variantId, qty: Math.min(d.maxQty, buyNow.qty ?? 1) }];
  } else {
    stored = cart.get().lines.filter((l) => has(l.productId));
  }
  if (!stored.length) fail(409, 'cart_empty', 'Your cart is empty.');
  const lines = stored.map((l) => lineOut(l, address.pincode));
  const out = lines.find((l) => !l.inStock);
  if (out) fail(409, 'out_of_stock', `${out.name} just went out of stock. Remove it to continue.`);
  const points = lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const coupon = couponFor(lines);
  const deliveryBy = lines.map((l) => l.deliveryBy).sort().at(-1)!;
  return {
    source: buyNow ? 'buy_now' : 'cart',
    lines,
    address,
    count: lines.reduce((a, l) => a + l.qty, 0),
    subtotal: price(points),
    coupon,
    deliveryFeeInr: 0,
    total: price(points - (coupon?.discount.points ?? 0)),
    deliveryBy,
    slots: slotsFrom(deliveryBy),
    canGiftWrap: stored.every((l) => !BULKY.has(getDef(l.productId).sub ?? '')),
    cartLineIds: buyNow ? [] : stored.map((l) => l.id),
    returnDays: stored.map((l) => getDef(l.productId).returnDays),
  };
}

handle(store.getQuote, async ({ query }) => {
  const { cartLineIds: _ignored, returnDays: _days, ...q } = await quote(query.addressId, query.productId ? { productId: query.productId, variantId: query.variantId, qty: query.qty } : undefined);
  return q;
});

handle(store.createDraft, async ({ body }) => {
  const q = await quote(body.addressId, body.buyNow);
  const slot = body.slotId ? q.slots.find((s) => s.id === body.slotId) : q.slots[0];
  if (!slot) fail(409, 'slot_gone', 'That delivery slot has gone. Pick another.');
  if (body.gift && !q.canGiftWrap) fail(409, 'gift_wrap_unavailable', 'This order is too large to gift wrap.');
  const draft: Draft = { ...q, deliveryBy: slot.date, slot, gift: body.gift ? { message: body.gift.message.trim() } : null, id: newId('sd'), expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
  drafts.update((m) => {
    m[draft.id] = draft;
  });
  const { cartLineIds: _ignored, returnDays: _days, slot: _slot, gift: _gift, ...out } = draft;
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
  /** The seeded orders have one number for the whole order. */
  returnDays: number;
  /** Days to return each line, by line id; 0 = can't be returned. */
  lineDays?: Record<string, number>;
  returns: store.StoreReturn[];
  coupon?: store.AppliedCoupon | null;
  slot?: store.DeliverySlot | null;
  gift?: store.GiftWrap | null;
  emiMonths?: number;
  cashbackInr?: number;
  /** set by the demo control; the order is at least this far along */
  stage?: Stage;
}

/** The orders the demo account starts with. Written out, so they read the same whatever the store sells today. */
const orderLine = (id: string, productId: string, brand: string, name: string, points: number, variantLabel: string | null, folder: 'catalog' | 'range' = 'catalog'): StoreOrderLine => ({
  id, productId, name, brand, variantLabel, image: `/EdgeStore/assets/products/${folder}/${productId}.webp`, imageFit: 'cover', qty: 1, unitPrice: price(points), state: 'active', href: `/store/p/${productId}`,
});

const seedOrders = (): Record<string, StoredOrder> => {
  const home = addressesSlice.get().find((a) => a.id === 'adr_home') ?? addressesSlice.get()[0]!;
  return {
    ord_MLT1: {
      id: 'ord_MLT1',
      placedAt: isoIn(-31, 11, 30),
      deliveryBy: isoDay(daysFromNow(-28)),
      deliveredAt: isoIn(-28, 14, 10),
      lines: [orderLine('ol_MLT1', 'milton-aura-thermosteel-750', 'Milton', 'Milton Aura Hot & Cold Thermosteel Bottle 750 ml', 4675, 'Black')],
      address: home,
      paid: { points: 4675, inr: 0 },
      cardId: null,
      refunded: { points: 0, inr: 0 },
      courier: { name: 'Delhivery', awb: '1490 2238 7765' },
      invoice: 'ER/MH/26-27/004512',
      returnDays: 7,
      returns: [],
    },
    ord_SHP1: {
      id: 'ord_SHP1',
      placedAt: isoIn(-44, 18, 20),
      deliveryBy: isoDay(daysFromNow(-41)),
      deliveredAt: isoIn(-41, 12, 5),
      lines: [orderLine('ol_SHP1', 'bblunt-intense-moisture-shampoo-300-ml', 'BBlunt', 'BBlunt Intense Moisture shampoo, 300 ml', 2495, null, 'range')],
      address: home,
      paid: { points: 2495, inr: 0 },
      cardId: null,
      refunded: { points: 0, inr: 0 },
      courier: { name: 'Delhivery', awb: '1490 1187 3024' },
      invoice: 'ER/MH/26-27/003874',
      returnDays: 7,
      returns: [],
    },
    ord_WPS1: {
      id: 'ord_WPS1',
      placedAt: isoIn(-9, 20, 2),
      deliveryBy: isoDay(daysFromNow(-6)),
      deliveredAt: isoIn(-6, 11, 25),
      lines: [orderLine('ol_WPS1', 'himalaya-nature-touch-water-wipes-72-wipes', 'Himalaya', 'Himalaya Nature Touch water wipes, 72 wipes', 1250, null, 'range')],
      address: home,
      paid: { points: 1250, inr: 0 },
      cardId: null,
      refunded: { points: 0, inr: 0 },
      courier: { name: 'Delhivery', awb: '1490 2391 6640' },
      invoice: 'ER/MH/26-27/005977',
      returnDays: 7,
      returns: [],
    },
    ord_PMA3: {
      id: 'ord_PMA3',
      placedAt: isoIn(-6, 20, 15),
      deliveryBy: isoDay(daysFromNow(-3)),
      deliveredAt: isoIn(-3, 13, 40),
      lines: [orderLine('ol_PMA3', 'puma-softride-enzo', 'Puma', 'Puma Softride Enzo Evo running shoes', 17995, 'Black · UK 9')],
      address: home,
      paid: { points: 10000, inr: 1599 },
      cardId: 'card_burgundy',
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
  const timed = timedStage(o);
  return o.stage && STAGES.indexOf(o.stage) > STAGES.indexOf(timed) ? o.stage : timed;
}
function timedStage(o: StoredOrder): Stage {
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

const STAGE_LABEL: Record<Stage, string> = { placed: 'Order placed', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered' };
/** The return still on its way back, if any. */
const openReturn = (o: StoredOrder) => o.returns.find((r) => r.kind === 'return' && r.status.code !== 'returned');
function demoNext(o: StoredOrder, stage: Stage): string | null {
  const r = openReturn(o);
  if (r) return r.status.code === 'picked_up' ? 'Return received' : 'Return picked up';
  if (o.lines.every((l) => l.state !== 'active')) return null;
  const next = STAGES[STAGES.indexOf(stage) + 1];
  return next ? STAGE_LABEL[next] : null;
}

const daysOf = (o: StoredOrder, lineId: string) => o.lineDays?.[lineId] ?? o.returnDays;

/** Last day to return one line; null before delivery and for things that can't be returned. */
function lineReturnBy(o: StoredOrder, lineId: string) {
  const at = deliveredAtOf(o);
  const days = daysOf(o, lineId);
  if (!at || !days) return null;
  const d = new Date(at);
  d.setDate(d.getDate() + days);
  return isoDay(d);
}
/** Last day to return anything the member still has from this order. */
const returnBy = (o: StoredOrder) => o.lines.filter((l) => l.state === 'active').map((l) => lineReturnBy(o, l.id)).filter((x) => x !== null).sort().at(-1) ?? null;
const canReturnLine = (o: StoredOrder, l: StoreOrderLine) => {
  const by = l.state === 'active' ? lineReturnBy(o, l.id) : null;
  return !!by && isoDay(new Date()) <= by;
};

/** What giving back these lines refunds, in the mix the order was paid. The last one gives back exactly what is left. */
function refundFor(o: StoredOrder, lines: StoreOrderLine[]) {
  const value = (xs: StoreOrderLine[]) => xs.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  const kept = value(o.lines.filter((l) => l.state === 'active' && !lines.some((x) => x.id === l.id)));
  return refundPart(o.paid, o.refunded, 1 - kept / (value(o.lines) || 1));
}

/** Points the card part earns, at the card rate shown on Ways to earn: 15 points for every ₹200. */
const cardPoints = (inr: number) => Math.floor(inr / 200) * 15;

function orderOut(o: StoredOrder): StoreOrder {
  const stage = stageOf(o);
  const idx = STAGES.indexOf(stage);
  const cancelledAll = o.lines.every((l) => l.state === 'cancelled');
  const deliveredAt = deliveredAtOf(o);
  const shipDay = new Date(o.placedAt);
  shipDay.setDate(shipDay.getDate() + 1);
  const subs: Record<Stage, string | null> = {
    placed: `${fmtDay(o.placedAt)}, ${new Date(o.placedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
    packed: idx >= 1 ? 'Packed at the Bhiwandi fulfilment centre' : 'We’re packing it at the Bhiwandi fulfilment centre',
    shipped: idx >= 2 ? `With ${o.courier.name} · AWB ${o.courier.awb}` : `Expected ${fmtDay(shipDay)}`,
    out_for_delivery: idx === 3 ? 'With your delivery partner today' : idx > 3 && deliveredAt ? `${fmtDay(deliveredAt)} morning` : null,
    delivered: deliveredAt ? `${fmtDay(deliveredAt)} · Handed to ${o.address.name.split(' ')[0]}` : `Arriving by ${fmtDay(o.deliveryBy)}`,
  };
  const tracking = cancelledAll
    ? [{ code: 'placed' as const, title: 'Order placed', sub: subs.placed, state: 'done' as const }]
    : STAGES.map((s, i) => ({ code: s, title: STAGE_LABEL[s], sub: subs[s], state: (i < idx || (i === idx && s === 'delivered') ? 'done' : i === idx ? 'current' : 'todo') as 'done' | 'current' | 'todo' }));
  const rb = returnBy(o);
  const today = isoDay(new Date());
  const anyActive = o.lines.some((l) => l.state === 'active');
  const canCancel = anyActive && idx < 2;
  const canReturn = anyActive && stage === 'delivered' && !!rb && today <= rb;
  const note = !anyActive ? null : stage === 'delivered' ? (!rb ? (o.lines.filter((l) => l.state === 'active').length === 1 ? 'This item can’t be returned.' : 'These items can’t be returned.') : rb && today > rb ? `Return window closed on ${fmtDayMonth(rb)}` : rb ? `Return by ${fmtDay(rb)}` : null) : idx >= 2 ? 'It’s on the way, so it can’t be cancelled now. You can return it after delivery.' : null;
  const card = o.cardId ? cards.find((c) => c.id === o.cardId) : null;
  const subtotal = o.lines.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  return {
    id: o.id,
    status: statusOf(o, stage),
    placedAt: o.placedAt,
    deliveryBy: o.deliveryBy,
    deliveredAt,
    slot: o.slot ?? null,
    gift: o.gift ?? null,
    lines: o.lines,
    address: o.address,
    tracking,
    courier: idx >= 2 && !cancelledAll ? o.courier : null,
    payment: {
      subtotal: price(subtotal),
      coupon: o.coupon ?? null,
      deliveryFeeInr: 0,
      total: price(subtotal - (o.coupon?.discount.points ?? 0)),
      paid: o.paid,
      card: card ? { name: card.name.replace('Axis Bank ', ''), last4: card.last4 } : null,
      emi: o.emiMonths && o.paid.inr > o.refunded.inr ? emiPlan(o.paid.inr, o.emiMonths) : null,
      cashbackInr: o.cashbackInr ? cardCashback(o.paid.inr - o.refunded.inr) : 0,
      refunded: o.refunded,
      earnsPoints: anyActive && !o.emiMonths ? cardPoints(o.paid.inr - o.refunded.inr) : 0,
      rescuedPoints: anyActive ? expiringUsedBy(o.id) : 0,
    },
    invoice: { number: o.invoice, gstin: '27AAGCR4375J1ZT' },
    actions: { canCancel, canReturn, returnBy: rb, note, demoNext: demoNext(o, stage) },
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

handle(store.buyAgain, async () => {
  const bought = Object.values(ordersStore.get())
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt))
    .flatMap((o) => o.lines.filter((l) => l.state !== 'cancelled').map((l) => ({ id: l.productId, orderedAt: o.placedAt, orderHref: `/orders/${o.id}` })));
  const latest = bought.filter((x, i) => bought.findIndex((y) => y.id === x.id) === i).slice(0, 50);
  await need(latest.map((x) => x.id));
  return latest.filter((x) => has(x.id)).map(({ id, ...x }) => ({ product: summary(getDef(id)), ...x }));
});

/** Demo only: a presenter can walk an order from placed to delivered, and a return to its end, in minutes. */
handle(store.advanceOrder, ({ params }) => {
  const o = getOrderOrFail(params.id);
  const label = demoNext(o, stageOf(o));
  if (!label) fail(409, 'nothing_to_advance', 'This order has reached its last stage.');
  const r = openReturn(o);
  const next = ordersStore.update((m) => {
    const x = m[o.id]!;
    if (r) {
      const y = x.returns.find((z) => z.id === r.id)!;
      if (r.status.code === 'picked_up') {
        y.status = { code: 'returned', label: 'Returned', tone: 'neutral' };
        x.lines.forEach((l) => {
          if (y.lineIds.includes(l.id)) l.state = 'returned';
        });
      } else y.status = { code: 'picked_up', label: 'Picked up', tone: 'brand' };
      return;
    }
    const s = STAGES[STAGES.indexOf(stageOf(o)) + 1]!;
    x.stage = s;
    if (s === 'delivered') x.deliveredAt = nowIso();
  })[o.id]!;
  recordOrder(summaryOf(next));
  notify({ kind: 'order', title: label, body: `${shortName(o.lines[0]!.name)}${o.lines.length > 1 ? ` + ${o.lines.length - 1} more` : ''}.`, href: `/orders/${o.id}`, image: o.lines[0]!.image });
  return orderOut(next);
});

/* ---------- pay → order ---------- */
onPaid('store_order', (refId) => drafts.get()[refId]?.total.points, (refId, intent) => {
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
    returnDays: Math.max(...draft.returnDays),
    lineDays: Object.fromEntries(lines.map((l, i) => [l.id, draft.returnDays[i]!])),
    returns: [],
    coupon: draft.coupon?.discount.points ? draft.coupon : null,
    slot: draft.slot ?? null,
    gift: draft.gift ?? null,
    emiMonths: intent.split.emiMonths,
    cashbackInr: cards.find((c) => c.id === intent.split.cardId)?.kind === 'credit' ? cardCashback(intent.split.inr) : 0,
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
  if (o.coupon) couponSlice.set({ code: null });
  recordOrder(summaryOf(o));
  const title = draft.lines.length > 1 ? `${shortName(draft.lines[0]!.name)} + ${draft.lines.length - 1} more` : shortName(draft.lines[0]!.name);
  notify({ kind: 'order', title: 'Order placed', body: `${title} · arriving by ${fmtDay(draft.deliveryBy)}`, href: `/orders/${id}`, image: draft.lines[0]!.image });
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
    out.push({ id: `${date}-am`, date, window: '09:00 – 13:00' });
    out.push({ id: `${date}-pm`, date, window: '14:00 – 19:00' });
  }
  return out;
}

handle(store.getReturnOptions, async ({ params }) => {
  const o = getOrderOrFail(params.id);
  const out = orderOut(o);
  const mode: 'cancel' | 'return' | 'closed' = out.actions.canCancel ? 'cancel' : out.actions.canReturn ? 'return' : 'closed';
  return {
    mode,
    lines: o.lines.map((l) => ({ ...l, eligible: l.state === 'active' && (mode === 'cancel' || (mode === 'return' && canReturnLine(o, l))) })),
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
  const chosen = o.lines.filter((l) => body.lineIds.includes(l.id) && l.state === 'active' && (mode === 'cancel' || canReturnLine(o, l)));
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
  const refund = refundFor(o, chosen);
  const back = [refund.points > 0 ? `${fmtNum(refund.points)} points are back in your balance.` : '', refund.inr > 0 ? `${fmtINR(refund.inr)} goes back to your card in 5–7 working days${mode === 'return' ? ' after pickup' : ''}.` : ''].filter(Boolean).join(' ');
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
    body: mode === 'cancel' ? `${title}. ${back}` : `${title}. Pickup ${fmtDay(pickup!.date)}, ${pickup!.window}. ${back}`,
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
  ensureInMyOrders();
  onChange(() => {
    // Defer so we never write while another slice is mid-reset.
    setTimeout(ensureInMyOrders, 0);
  });
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

provide('search.store', async (q: string): Promise<SearchHit[]> => {
  if (!q.trim()) return [];
  const { items } = await internal(store.listProducts, { query: { q, limit: 8 } });
  return items.map((d) => ({ id: d.id, type: 'product' as const, title: d.name, subtitle: d.brand, image: d.image.src, href: d.href, price: d.price }));
});
