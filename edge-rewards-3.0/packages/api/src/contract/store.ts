import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Cursor, Href, Id, Image, ISODate, ISODateTime, Price, Status, page } from './common';
import { Address } from './account';

// store contract — owned by the Store journey. Reward Store catalogue, wishlist, cart, checkout and store orders.
// Ids: 'store.<thing>.<action>'. Tag: 'Store'. See docs/CONVENTIONS.md.
//
// The four cart endpoints at the top are used by the site header (cart badge): their ids and the
// `count` field are a stable contract.

const T = 'Store';

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

export const CartLine = z
  .object({
    id: Id,
    productId: Id,
    variantId: Id.nullable().meta({ description: 'Chosen options joined with "+", e.g. "carbon-black" or "white+uk-9"' }),
    name: z.string(),
    brand: z.string(),
    variantLabel: z.string().nullable().meta({ example: 'Carbon Black · UK 9' }),
    image: z.string(),
    imageFit: z.enum(['cover', 'contain']).default('cover'),
    qty: z.number().int().min(1),
    maxQty: z.number().int().min(1),
    unitPrice: Price,
    inStock: z.boolean(),
    deliveryBy: ISODate.meta({ description: 'Estimated delivery date to the default address' }),
    href: Href,
  })
  .meta({ id: 'CartLine' });
export type CartLine = z.infer<typeof CartLine>;

export const Cart = z
  .object({
    lines: z.array(CartLine),
    count: z.number().int().meta({ description: 'Total quantity (header badge)' }),
    subtotal: Price,
    saved: z.array(CartLine).meta({ description: 'Saved for later — not part of the total' }),
    deliveryBy: ISODate.nullable().meta({ description: 'When the last item arrives' }),
  })
  .meta({ id: 'Cart' });
export type Cart = z.infer<typeof Cart>;

export const getCart = endpoint({ id: 'store.cart.get', method: 'GET', path: '/store/cart', tag: T, summary: 'Cart', response: Cart });

export const addToCart = endpoint({
  id: 'store.cart.add',
  method: 'POST',
  path: '/store/cart/lines',
  tag: T,
  summary: 'Add a product to the cart',
  description: 'Adds to an existing line when the same product + variant is already in the cart (capped at the line max). Errors: 404 `not_found`, 409 `out_of_stock`, 422 `variant_required`.',
  body: z.object({ productId: Id, variantId: Id.nullable().optional(), qty: z.number().int().min(1).max(9).default(1) }),
  response: Cart,
});

export const updateCartLine = endpoint({
  id: 'store.cart.update',
  method: 'PATCH',
  path: '/store/cart/lines/{lineId}',
  tag: T,
  summary: 'Change quantity',
  description: 'Errors: 404 `not_found`, 409 `max_qty`.',
  params: z.object({ lineId: Id }),
  body: z.object({ qty: z.number().int().min(1).max(9) }),
  response: Cart,
});

export const removeCartLine = endpoint({
  id: 'store.cart.remove',
  method: 'DELETE',
  path: '/store/cart/lines/{lineId}',
  tag: T,
  summary: 'Remove a line',
  params: z.object({ lineId: Id }),
  response: Cart,
});

export const saveForLater = endpoint({
  id: 'store.cart.saveForLater',
  method: 'POST',
  path: '/store/cart/lines/{lineId}/save-for-later',
  tag: T,
  summary: 'Move a cart line to "Saved for later"',
  params: z.object({ lineId: Id }),
  response: Cart,
});

export const moveToCart = endpoint({
  id: 'store.cart.moveToCart',
  method: 'POST',
  path: '/store/cart/saved/{lineId}/move-to-cart',
  tag: T,
  summary: 'Move a saved item back into the cart',
  description: 'Errors: 409 `out_of_stock`.',
  params: z.object({ lineId: Id }),
  response: Cart,
});

export const removeSaved = endpoint({
  id: 'store.cart.removeSaved',
  method: 'DELETE',
  path: '/store/cart/saved/{lineId}',
  tag: T,
  summary: 'Remove a saved-for-later item',
  params: z.object({ lineId: Id }),
  response: Cart,
});

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export const StoreCategory = z
  .object({
    id: Id.meta({ example: 'electronics' }),
    name: z.string(),
    blurb: z.string(),
    image: Image,
    count: z.number().int(),
    href: Href.meta({ description: 'Category listing, or another world (gift cards live in Vouchers)' }),
  })
  .meta({ id: 'StoreCategory' });
export type StoreCategory = z.infer<typeof StoreCategory>;

export const StockState = z.enum(['in_stock', 'low', 'out_of_stock']).meta({ id: 'StockState' });

/** What a product card needs. */
export const ProductSummary = z
  .object({
    id: Id,
    brand: z.string(),
    name: z.string(),
    category: Id,
    image: Image,
    price: Price,
    rating: z.number().min(0).max(5),
    ratingCount: z.number().int(),
    deliveryDays: z.number().int().meta({ description: 'Typical days to deliver to a metro pincode' }),
    stock: StockState,
    requiresChoice: z.boolean().meta({ description: 'True when a size must be picked before adding to the cart' }),
    badge: Badge.nullable(),
    href: Href,
  })
  .meta({ id: 'ProductSummary' });
export type ProductSummary = z.infer<typeof ProductSummary>;

export const VariantOption = z
  .object({
    id: Id,
    label: z.string(),
    swatch: z.string().nullable().meta({ description: 'CSS colour for colour swatches' }),
    inStock: z.boolean(),
    gallery: z.array(Image).nullable().meta({ description: 'Images for this option (colours); null keeps the product gallery' }),
  })
  .meta({ id: 'VariantOption' });

export const VariantGroup = z
  .object({ id: z.enum(['colour', 'size', 'shade']), label: z.string(), options: z.array(VariantOption).min(1) })
  .meta({ id: 'VariantGroup' });
export type VariantGroup = z.infer<typeof VariantGroup>;

export const Review = z
  .object({ id: Id, author: z.string(), city: z.string(), rating: z.number().int().min(1).max(5), title: z.string(), body: z.string(), at: ISODate, verified: z.boolean() })
  .meta({ id: 'Review' });

export const Product = ProductSummary.extend({
  gallery: z.array(Image).min(1),
  description: z.string(),
  highlights: z.array(z.string()),
  specs: z.array(z.object({ label: z.string(), value: z.string() })),
  variants: z.array(VariantGroup),
  warranty: z.string().nullable(),
  returnDays: z.number().int().meta({ description: '0 = not returnable' }),
  maxQty: z.number().int().min(1).meta({ description: 'Most you can redeem in one order' }),
  reviews: z.object({
    average: z.number(),
    count: z.number().int(),
    breakdown: z.array(z.object({ stars: z.number().int(), count: z.number().int() })),
    top: z.array(Review),
  }),
}).meta({ id: 'Product' });
export type Product = z.infer<typeof Product>;

export const ProductSort = z.enum(['popular', 'points_asc', 'points_desc', 'new']).meta({ id: 'ProductSort' });
export type ProductSort = z.infer<typeof ProductSort>;

export const ProductFacets = z
  .object({
    brands: z.array(z.object({ name: z.string(), count: z.number().int() })).meta({ description: 'Counts ignore the brand filter itself' }),
    points: z.object({ min: z.number().int(), max: z.number().int() }),
    pointRanges: z
      .array(z.object({ id: Id, label: z.string(), min: z.number().int().nullable(), max: z.number().int().nullable(), count: z.number().int() }))
      .meta({ description: 'Fixed points bands with live counts (ignores the points filter itself)' }),
    delivery: z.array(z.object({ days: z.number().int(), label: z.string(), count: z.number().int() })),
  })
  .meta({ id: 'ProductFacets' });
export type ProductFacets = z.infer<typeof ProductFacets>;

export const StoreHome = z
  .object({
    categories: z.array(StoreCategory),
    collections: z.array(z.object({ id: Id, title: z.string(), sub: z.string(), href: Href, items: z.array(ProductSummary) })),
    total: z.number().int().meta({ description: 'Products in the store' }),
  })
  .meta({ id: 'StoreHome' });
export type StoreHome = z.infer<typeof StoreHome>;

export const getHome = endpoint({ id: 'store.home', method: 'GET', path: '/store/home', tag: T, summary: 'Store front: categories and curated collections', response: StoreHome });

export const listProducts = endpoint({
  id: 'store.products.list',
  method: 'GET',
  path: '/store/products',
  tag: T,
  summary: 'Browse and search products',
  description: 'Filters combine with AND. `brands` is comma-separated. Facets describe the result set so filters can show live counts.',
  query: Cursor.extend({
    category: Id.optional().meta({ description: 'Category id; omit or "all" for every category' }),
    q: z.string().optional(),
    sort: ProductSort.default('popular'),
    brands: z.string().optional().meta({ example: 'Sony,boAt' }),
    minPoints: z.coerce.number().int().optional(),
    maxPoints: z.coerce.number().int().optional(),
    maxDeliveryDays: z.coerce.number().int().optional(),
    collection: z.enum(['bestsellers', 'under-10k', 'new']).optional(),
  }),
  response: page(ProductSummary).extend({ facets: ProductFacets }),
});

export const getProduct = endpoint({
  id: 'store.products.get',
  method: 'GET',
  path: '/store/products/{id}',
  tag: T,
  summary: 'One product with gallery, variants, specs and reviews',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Product,
});

export const similarProducts = endpoint({
  id: 'store.products.similar',
  method: 'GET',
  path: '/store/products/{id}/similar',
  tag: T,
  summary: 'Products like this one',
  params: z.object({ id: Id }),
  response: z.array(ProductSummary),
});

export const DeliveryEstimate = z
  .object({
    pincode: z.string(),
    serviceable: z.boolean(),
    city: z.string().nullable(),
    deliverBy: ISODate.nullable(),
    label: z.string().meta({ example: 'Free delivery by Fri, 9 Oct' }),
    note: z.string().nullable(),
  })
  .meta({ id: 'DeliveryEstimate' });
export type DeliveryEstimate = z.infer<typeof DeliveryEstimate>;

export const checkDelivery = endpoint({
  id: 'store.delivery.check',
  method: 'GET',
  path: '/store/products/{id}/delivery',
  tag: T,
  summary: 'Delivery date to a pincode',
  description: 'Errors: 422 `invalid_request` for a malformed pincode.',
  params: z.object({ id: Id }),
  query: z.object({ pincode: z.string().regex(/^\d{6}$/) }),
  response: DeliveryEstimate,
});

/* ------------------------------------------------------------------ */
/* Wishlist                                                            */
/* ------------------------------------------------------------------ */

export const Wishlist = z
  .object({ ids: z.array(Id), items: z.array(ProductSummary) })
  .meta({ id: 'Wishlist' });
export type Wishlist = z.infer<typeof Wishlist>;

export const getWishlist = endpoint({ id: 'store.wishlist.get', method: 'GET', path: '/store/wishlist', tag: T, summary: 'Saved products', response: Wishlist });
export const addToWishlist = endpoint({ id: 'store.wishlist.add', method: 'PUT', path: '/store/wishlist/{productId}', tag: T, summary: 'Save a product', params: z.object({ productId: Id }), response: Wishlist });
export const removeFromWishlist = endpoint({ id: 'store.wishlist.remove', method: 'DELETE', path: '/store/wishlist/{productId}', tag: T, summary: 'Unsave a product', params: z.object({ productId: Id }), response: Wishlist });

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

const BuyNow = z.object({ productId: Id, variantId: Id.nullable().optional(), qty: z.number().int().min(1).max(9).default(1) });

export const CheckoutQuote = z
  .object({
    source: z.enum(['cart', 'buy_now']),
    lines: z.array(CartLine),
    address: Address,
    count: z.number().int(),
    subtotal: Price,
    deliveryFeeInr: z.number(),
    total: Price,
    deliveryBy: ISODate,
  })
  .meta({ id: 'StoreCheckoutQuote' });
export type CheckoutQuote = z.infer<typeof CheckoutQuote>;

export const CheckoutDraft = CheckoutQuote.extend({ id: Id, expiresAt: ISODateTime }).meta({ id: 'StoreCheckoutDraft' });

export const getQuote = endpoint({
  id: 'store.checkout.quote',
  method: 'GET',
  path: '/store/checkout/quote',
  tag: T,
  summary: 'Order summary and delivery dates for an address (the cart, or one "Redeem now" item)',
  description: 'Errors: 404 `address_not_found`, 409 `cart_empty`, 409 `out_of_stock`.',
  query: z.object({ addressId: Id, productId: Id.optional(), variantId: Id.optional(), qty: z.coerce.number().int().min(1).max(9).optional() }),
  response: CheckoutQuote,
});

export const createDraft = endpoint({
  id: 'store.checkout.createDraft',
  method: 'POST',
  path: '/store/checkout/drafts',
  tag: T,
  summary: 'Freeze the order for payment (valid 15 minutes). Pay it with payments.create, kind `store_order`.',
  description: 'Errors: 404 `address_not_found`, 409 `cart_empty`, 409 `out_of_stock`.',
  body: z.object({ addressId: Id, buyNow: BuyNow.optional() }),
  response: CheckoutDraft,
});

/* ------------------------------------------------------------------ */
/* Store orders                                                        */
/* ------------------------------------------------------------------ */

export const StoreOrderLine = z
  .object({
    id: Id,
    productId: Id,
    name: z.string(),
    brand: z.string(),
    variantLabel: z.string().nullable(),
    image: z.string(),
    imageFit: z.enum(['cover', 'contain']).default('cover'),
    qty: z.number().int(),
    unitPrice: Price,
    state: z.enum(['active', 'cancelled', 'return_scheduled', 'returned']),
    href: Href,
  })
  .meta({ id: 'StoreOrderLine' });
export type StoreOrderLine = z.infer<typeof StoreOrderLine>;

export const TrackingStep = z
  .object({
    code: z.enum(['placed', 'packed', 'shipped', 'out_for_delivery', 'delivered']),
    title: z.string(),
    sub: z.string().nullable(),
    state: z.enum(['done', 'current', 'todo']),
  })
  .meta({ id: 'TrackingStep' });

export const StoreReturn = z
  .object({
    id: Id,
    kind: z.enum(['cancel', 'return']),
    lineIds: z.array(Id),
    reason: z.string(),
    pickup: z.object({ date: ISODate, window: z.string() }).nullable(),
    refund: z.object({ points: z.number().int(), inr: z.number() }),
    status: Status,
    createdAt: ISODateTime,
  })
  .meta({ id: 'StoreReturn' });
export type StoreReturn = z.infer<typeof StoreReturn>;

export const StoreOrder = z
  .object({
    id: Id,
    status: Status,
    placedAt: ISODateTime,
    deliveryBy: ISODate,
    deliveredAt: ISODateTime.nullable(),
    lines: z.array(StoreOrderLine),
    address: Address,
    tracking: z.array(TrackingStep),
    courier: z.object({ name: z.string(), awb: z.string() }).nullable(),
    payment: z.object({
      subtotal: Price,
      deliveryFeeInr: z.number(),
      total: Price,
      paid: z.object({ points: z.number().int(), inr: z.number() }),
      card: z.object({ name: z.string(), last4: z.string() }).nullable(),
      refunded: z.object({ points: z.number().int(), inr: z.number() }),
    }),
    invoice: z.object({ number: z.string(), gstin: z.string() }),
    actions: z.object({
      canCancel: z.boolean(),
      canReturn: z.boolean(),
      returnBy: ISODate.nullable(),
      note: z.string().nullable().meta({ example: 'Return window closed on 18 Sep' }),
    }),
    returns: z.array(StoreReturn),
  })
  .meta({ id: 'StoreOrder' });
export type StoreOrder = z.infer<typeof StoreOrder>;

export const getOrder = endpoint({
  id: 'store.orders.get',
  method: 'GET',
  path: '/store/orders/{id}',
  tag: T,
  summary: 'Store order with items, tracking, address and payment',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: StoreOrder,
});

export const ReturnOptions = z
  .object({
    mode: z.enum(['cancel', 'return', 'closed']).meta({ description: 'cancel before it ships, return within the window after delivery' }),
    lines: z.array(StoreOrderLine.extend({ eligible: z.boolean() })),
    reasons: z.array(z.object({ id: Id, label: z.string() })),
    slots: z.array(z.object({ id: Id, date: ISODate, window: z.string() })).meta({ description: 'Pickup slots (return only)' }),
    note: z.string().nullable(),
  })
  .meta({ id: 'StoreReturnOptions' });
export type ReturnOptions = z.infer<typeof ReturnOptions>;

export const getReturnOptions = endpoint({
  id: 'store.orders.returnOptions',
  method: 'GET',
  path: '/store/orders/{id}/return-options',
  tag: T,
  summary: 'What can be cancelled or returned, reasons and pickup slots',
  params: z.object({ id: Id }),
  response: ReturnOptions,
});

export const requestReturn = endpoint({
  id: 'store.orders.requestReturn',
  method: 'POST',
  path: '/store/orders/{id}/returns',
  tag: T,
  summary: 'Cancel items (before shipping) or book a return pickup. Points go back at once; the card part in 5–7 working days.',
  description: 'Errors: 409 `not_eligible`, 422 `slot_required`.',
  params: z.object({ id: Id }),
  body: z.object({ lineIds: z.array(Id).min(1), reasonId: Id, comment: z.string().max(500).optional(), slotId: Id.optional() }),
  response: z.object({ order: StoreOrder, ret: StoreReturn }),
});
