import * as z from 'zod';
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
    brand: z.string().meta({ description: 'The small line above the name: the brand, or the author of a book' }),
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

export const Coupon = z
  .object({
    code: z.string().meta({ example: 'EDGE10' }),
    title: z.string(),
    terms: z.string(),
    minPoints: z.number().int().meta({ description: 'Smallest order value, in points' }),
  })
  .meta({ id: 'StoreCoupon' });
export type Coupon = z.infer<typeof Coupon>;

/** The coupon on the order. `discount` comes off the full price, before it is split into points and card. */
export const AppliedCoupon = z
  .object({ code: z.string(), title: z.string(), discount: Price, note: z.string().nullable().meta({ description: 'Why it gives nothing right now, e.g. "Add 2,000 pts more to use it"' }) })
  .meta({ id: 'StoreAppliedCoupon' });
export type AppliedCoupon = z.infer<typeof AppliedCoupon>;

export const Cart = z
  .object({
    lines: z.array(CartLine),
    count: z.number().int().meta({ description: 'Total quantity (header badge)' }),
    subtotal: Price,
    coupon: AppliedCoupon.nullable(),
    total: Price.meta({ description: 'Subtotal less the coupon: the amount to split into points and card' }),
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

export const listCoupons = endpoint({ id: 'store.coupons.list', method: 'GET', path: '/store/coupons', tag: T, summary: 'Coupons that work on this order (the cart, or a "Redeem now" item)', query: z.object({ productId: Id.optional(), variantId: z.string().optional(), qty: z.coerce.number().int().min(1).optional() }), response: z.array(Coupon) });

export const applyCoupon = endpoint({
  id: 'store.coupons.apply',
  method: 'PUT',
  path: '/store/coupon',
  tag: T,
  summary: 'Use a coupon on the next order (cart or "Redeem now")',
  description: 'The best coupon that qualifies is applied without asking; this picks another one while it qualifies. Errors: 422 `coupon_invalid`.',
  body: z.object({ code: z.string().min(1).max(24) }),
  response: Cart,
});

export const removeCoupon = endpoint({ id: 'store.coupons.remove', method: 'DELETE', path: '/store/coupon', tag: T, summary: 'Remove the coupon', response: Cart });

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
    href: Href.meta({ description: 'Category listing' }),
    subs: z.array(z.object({ id: Id, name: z.string(), count: z.number().int(), image: Image, href: Href })),
  })
  .meta({ id: 'StoreCategory' });
export type StoreCategory = z.infer<typeof StoreCategory>;

export const StockState = z.enum(['in_stock', 'low', 'out_of_stock']).meta({ id: 'StockState' });

/** A step in a breadcrumb, or a link to a category. */
export const CategoryRef = z.object({ id: Id, name: z.string(), href: Href }).meta({ id: 'StoreCategoryRef' });
export type CategoryRef = z.infer<typeof CategoryRef>;

/** One line of the menu. Only places with enough products to browse are listed; the address of any other opens the place above it. */
export const CategoryLink = CategoryRef.extend({ count: z.number().int() }).meta({ id: 'StoreCategoryLink' });
export type CategoryLink = z.infer<typeof CategoryLink>;

export const BrandLink = z.object({ name: z.string(), count: z.number().int(), href: Href }).meta({ id: 'StoreBrandLink' });
export type BrandLink = z.infer<typeof BrandLink>;

/** How a kind of product is shown: what the member decides on first. */
export const ShelfType = z.enum(['worn', 'compared', 'sized', 'used-up', 'by-age', 'read', 'for-a-job']).meta({ id: 'StoreShelfType' });
export type ShelfType = z.infer<typeof ShelfType>;

/** What a product card needs. */
export const ProductSummary = z
  .object({
    id: Id,
    brand: z.string(),
    name: z.string(),
    byline: z.string().meta({ description: 'The small line above the name: the brand, or the author of a book' }),
    fact: z.string().nullable().meta({ description: 'One short line under the name, e.g. "55 inch · OLED"', example: '750 ml · Stainless steel' }),
    category: Id,
    sub: Id.nullable().meta({ description: 'Sub-category, e.g. "audio"' }),
    image: Image,
    price: Price,
    usualPoints: z.number().int().nullable().meta({ description: 'Points this normally costs, when it is on the weekly shelf' }),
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

export const Product = ProductSummary.extend({
  type: ShelfType,
  keyFacts: z.array(z.object({ label: z.string(), value: z.string() })).max(4).meta({ description: 'The facts people decide on, shown by the price. Empty when fewer than two are known.' }),
  gallery: z.array(Image).min(1),
  description: z.string(),
  highlights: z.array(z.string()),
  specs: z.array(z.object({ label: z.string(), value: z.string() })),
  variants: z.array(VariantGroup),
  warranty: z.string().nullable(),
  returnDays: z.number().int().meta({ description: '0 = not returnable' }),
  path: z.array(CategoryRef).meta({ description: 'Where it sits: department, category, sub-category' }),
  maxQty: z.number().int().min(1).meta({ description: 'Most you can redeem in one order' }),
}).meta({ id: 'Product' });
export type Product = z.infer<typeof Product>;

export const ProductSort = z.enum(['popular', 'points_asc', 'points_desc', 'new']).meta({ id: 'ProductSort' });
export type ProductSort = z.infer<typeof ProductSort>;

export const ProductFacets = z
  .object({
    subs: z.array(z.object({ id: Id, name: z.string(), count: z.number().int(), image: Image })).meta({ description: 'One level down from the category being browsed; at the lowest level, its neighbours. In a search, where the matches are. Empty ones are left out.' }),
    brands: z.array(z.object({ name: z.string(), count: z.number().int() })).meta({ description: 'The largest brands, 60 at most. Counts ignore the brand filter itself. Use `brandQ` to look for others.' }),
    type: ShelfType.nullable().meta({ description: 'How this kind of product is shown; null when the list mixes kinds' }),
    specs: z.array(z.object({ label: z.string(), values: z.array(z.object({ value: z.string(), count: z.number().int() })) })).meta({ description: 'Facts to filter on, when a category or sub-category is open, in the order to show them: the first two belong above Brand. Numbers come in bands. Each group ignores its own ticks.' }),
    brandTotal: z.number().int().meta({ description: 'How many brands there are in this list, shown or not' }),
    inStock: z.number().int().meta({ description: 'Products in stock, ignoring the in-stock filter itself' }),
    points: z.object({ min: z.number().int(), max: z.number().int() }),
    pointRanges: z
      .array(z.object({ id: Id, label: z.string(), min: z.number().int().nullable(), max: z.number().int().nullable(), count: z.number().int() }))
      .meta({ description: 'Fixed points bands with live counts (ignores the points filter itself)' }),
    delivery: z.array(z.object({ days: z.number().int(), label: z.string(), count: z.number().int() })),
  })
  .meta({ id: 'ProductFacets' });
export type ProductFacets = z.infer<typeof ProductFacets>;

export const StoreBanner = z
  .object({
    id: Id,
    lead: z.string(),
    accent: z.string(),
    cta: z.string(),
    href: Href,
    tone: z.enum(['burgundy', 'lavender', 'blush']),
    images: z.array(Image).min(1).max(3).meta({ description: 'Main product photo first, then two small ones. White backgrounds.' }),
    product: ProductSummary.meta({ description: 'The product priced on the banner' }),
  })
  .meta({ id: 'StoreBanner' });
export type StoreBanner = z.infer<typeof StoreBanner>;

export const StoreHome = z
  .object({
    banners: z.array(StoreBanner),
    categories: z.array(StoreCategory),
    collections: z.array(z.object({ id: Id, title: z.string(), sub: z.string(), href: Href, items: z.array(ProductSummary) })),
    total: z.number().int().meta({ description: 'Products in the store' }),
    weekly: z.object({ items: z.array(ProductSummary), endsAt: z.string() }).meta({ description: 'Products that cost fewer points this week' }),
    daily: z.object({ product: ProductSummary, endsAt: z.string().meta({ description: 'When the next pick takes over (midnight, ISO)' }) }),
    tiles: z.array(z.object({ id: Id, name: z.string(), line: z.string(), fromPoints: z.number().int(), image: Image, href: Href })).meta({ description: 'Banner wall: one tile per sub-category, with its lowest price' }),
    aisles: z.array(z.object({ category: Id, lead: z.string(), accent: z.string(), image: Image, items: z.array(ProductSummary) })),
    brands: z.array(z.object({ name: z.string(), count: z.number().int() })),
  })
  .meta({ id: 'StoreHome' });
export type StoreHome = z.infer<typeof StoreHome>;

export const StoreMenu = z
  .object({
    departments: z.array(
      CategoryLink.extend({
        blurb: z.string(),
        icon: z.string().meta({ description: 'Icon name; an unknown one shows a plain box' }),
        image: Image.nullable(),
        categories: z.array(CategoryLink),
      }),
    ),
    total: z.number().int(),
    brandTotal: z.number().int(),
  })
  .meta({ id: 'StoreMenu' });
export type StoreMenu = z.infer<typeof StoreMenu>;

export const getMenu = endpoint({ id: 'store.menu', method: 'GET', path: '/store/menu', tag: T, summary: 'Every department and its categories, with live counts', response: StoreMenu });

export const CategoryPage = CategoryLink.extend({
  level: z.number().int().meta({ description: '1 department, 2 category, 3 sub-category' }),
  blurb: z.string(),
  icon: z.string(),
  path: z.array(CategoryRef).meta({ description: 'From the department down to this one' }),
  image: Image.nullable(),
  children: z.array(CategoryLink.extend({ image: Image.nullable(), children: z.array(CategoryLink) })),
  brands: z.array(BrandLink).meta({ description: 'Its largest brands, 12 at most' }),
  brandTotal: z.number().int(),
  featured: z.array(ProductSummary).meta({ description: 'A few products from it' }),
}).meta({ id: 'StoreCategoryPage' });
export type CategoryPage = z.infer<typeof CategoryPage>;

export const getCategory = endpoint({
  id: 'store.categories.get',
  method: 'GET',
  path: '/store/categories/{id}',
  tag: T,
  summary: 'One department, category or sub-category with what is inside it and its brands',
  description: 'Fills one panel of the menu, and one level of the category browser. Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: CategoryPage,
});

/** A department opened as a shop: its categories, a banner, shelves and the first of everything. */
export const DepartmentPage = CategoryLink.extend({
  front: z.boolean().meta({ description: 'False when there is too little for a front: show the list instead' }),
  categories: z.array(CategoryLink.extend({ image: Image })),
  banners: z.array(StoreBanner),
  points: z.array(z.object({ points: z.number().int(), from: z.boolean().meta({ description: 'true: this many points and above; false: under this many' }), count: z.number().int(), href: Href })),
  shopBy: z.object({ lead: z.string(), accent: z.string(), values: z.array(z.object({ value: z.string(), count: z.number().int(), href: Href })) }).nullable().meta({ description: 'One deciding fact as links, e.g. fridges by capacity' }),
  brands: z.array(BrandLink),
  aisles: z.array(CategoryLink.extend({ image: Image, children: z.array(CategoryLink), items: z.array(ProductSummary) })),
  items: z.array(ProductSummary).meta({ description: 'The first products not already on the page' }),
}).meta({ id: 'StoreDepartmentPage' });
export type DepartmentPage = z.infer<typeof DepartmentPage>;

export const getDepartment = endpoint({
  id: 'store.departments.get',
  method: 'GET',
  path: '/store/departments/{id}',
  tag: T,
  summary: 'The front page of one department',
  description: 'No product appears twice. Errors: 404 `not_found` for anything that is not a department.',
  params: z.object({ id: Id }),
  response: DepartmentPage,
});

export const listBrands = endpoint({
  id: 'store.brands.list',
  method: 'GET',
  path: '/store/brands',
  tag: T,
  summary: 'Brands A to Z',
  query: Cursor.extend({ letter: z.string().max(1).optional().meta({ description: 'First letter, or # for numbers' }), q: z.string().optional() }),
  response: page(BrandLink).extend({ letters: z.array(z.object({ letter: z.string(), count: z.number().int() })) }),
});

export const Suggestions = z
  .object({
    categories: z.array(CategoryLink.extend({ within: z.string().nullable() })),
    brands: z.array(BrandLink),
    products: z.array(ProductSummary),
  })
  .meta({ id: 'StoreSuggestions' });
export type Suggestions = z.infer<typeof Suggestions>;

export const suggest = endpoint({ id: 'store.suggest', method: 'GET', path: '/store/suggest', tag: T, summary: 'Categories, brands and products while the member types', query: z.object({ q: z.string().max(80) }), response: Suggestions });

export const getHome = endpoint({ id: 'store.home', method: 'GET', path: '/store/home', tag: T, summary: 'Store front: categories and curated collections', response: StoreHome });

export const listProducts = endpoint({
  id: 'store.products.list',
  method: 'GET',
  path: '/store/products',
  tag: T,
  summary: 'Browse and search products',
  description: 'Filters combine with AND. `brands` is comma-separated; a comma inside a brand name is written %2C. Facets describe the result set so filters can show live counts. Pages are read one at a time with `cursor`.',
  query: Cursor.extend({
    category: Id.optional().meta({ description: 'Department, category or sub-category id; omit or "all" for everything' }),
    sub: Id.optional().meta({ description: 'A category or sub-category inside it' }),
    ids: z.string().optional().meta({ description: 'Only these product ids, comma-separated, in this order (recently viewed)' }),
    q: z.string().optional(),
    sort: ProductSort.default('popular'),
    brands: z.string().optional().meta({ example: 'Sony,boAt' }),
    minPoints: z.coerce.number().int().optional(),
    maxPoints: z.coerce.number().int().optional(),
    maxDeliveryDays: z.coerce.number().int().optional(),
    inStock: z.stringbool().optional().meta({ description: 'Leave out what is out of stock' }),
    brandQ: z.string().optional().meta({ description: 'Only brands containing this, in the brand facet. The products stay the same.' }),
    specs: z.string().optional().meta({ description: 'Label:value pairs joined with |. Values of one label widen the list, different labels narrow it.', example: 'Material:Steel|Material:Glass|Capacity:1 L' }),
    collection: z.enum(['under-10k', 'new', 'deals']).optional().meta({ description: 'deals: products that cost fewer points than usual' }),
  }),
  response: page(ProductSummary).extend({ facets: ProductFacets, path: z.array(CategoryRef).meta({ description: 'The category being browsed, department first; empty for everything' }), corrected: z.string().nullable().meta({ description: 'The words searched, when the spelling was corrected' }) }),
});

export const getProduct = endpoint({
  id: 'store.products.get',
  method: 'GET',
  path: '/store/products/{id}',
  tag: T,
  summary: 'One product with gallery, variants and specs',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Product,
});

export const getProducts = endpoint({
  id: 'store.products.details',
  method: 'GET',
  path: '/store/product-details',
  tag: T,
  summary: 'Several products in full, in the order asked for (compare, cart)',
  description: 'Unknown ids are left out.',
  query: z.object({ ids: z.string().meta({ description: 'Comma-separated, 50 at most' }) }),
  response: z.array(Product),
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

/** When the order comes: a day and a part of it. */
export const DeliverySlot = z.object({ id: Id, date: ISODate, window: z.string().meta({ example: '09:00 – 13:00' }) }).meta({ id: 'StoreDeliverySlot' });
export type DeliverySlot = z.infer<typeof DeliverySlot>;

/** Wrapped, with a note. Free. */
export const GiftWrap = z.object({ message: z.string().max(160) }).meta({ id: 'StoreGiftWrap' });
export type GiftWrap = z.infer<typeof GiftWrap>;

export const CheckoutQuote = z
  .object({
    source: z.enum(['cart', 'buy_now']),
    lines: z.array(CartLine),
    address: Address,
    count: z.number().int(),
    subtotal: Price,
    coupon: AppliedCoupon.nullable(),
    deliveryFeeInr: z.number(),
    total: Price,
    deliveryBy: ISODate,
    slots: z.array(DeliverySlot).min(1).meta({ description: 'When it can come, earliest first' }),
    canGiftWrap: z.boolean().meta({ description: 'False when something in the order is too large to wrap' }),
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
  description: 'Errors: 404 `address_not_found`, 409 `cart_empty`, 409 `out_of_stock`, 409 `slot_gone`, 409 `gift_wrap_unavailable`. Without `slotId` it comes in the earliest slot.',
  body: z.object({ addressId: Id, buyNow: BuyNow.optional(), slotId: Id.optional(), gift: GiftWrap.nullable().optional() }),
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
    slot: DeliverySlot.nullable().meta({ description: 'The delivery slot chosen at checkout' }),
    gift: GiftWrap.nullable(),
    lines: z.array(StoreOrderLine),
    address: Address,
    tracking: z.array(TrackingStep),
    courier: z.object({ name: z.string(), awb: z.string() }).nullable(),
    payment: z.object({
      subtotal: Price,
      coupon: AppliedCoupon.nullable(),
      deliveryFeeInr: z.number(),
      total: Price,
      paid: z.object({ points: z.number().int(), inr: z.number() }),
      card: z.object({ name: z.string(), last4: z.string() }).nullable(),
      emi: z.object({ months: z.number().int(), monthlyInr: z.number(), interestInr: z.number(), totalInr: z.number() }).nullable(),
      cashbackInr: z.number().meta({ description: 'Card offer cashback on the way to the card; 0 when none' }),
      refunded: z.object({ points: z.number().int(), inr: z.number() }),
      earnsPoints: z.number().int().meta({ description: 'Points the card part earns; 0 when none' }),
      rescuedPoints: z.number().int().meta({ description: 'Points used here that were about to expire' }),
    }),
    invoice: z.object({ number: z.string(), gstin: z.string() }),
    actions: z.object({
      canCancel: z.boolean(),
      canReturn: z.boolean(),
      returnBy: ISODate.nullable(),
      note: z.string().nullable().meta({ example: 'Return window closed on 18 Sep' }),
      demoNext: z.string().nullable().meta({ description: 'Demo only: the stage `store.orders.advance` moves to next' }),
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

export const buyAgain = endpoint({
  id: 'store.orders.buyAgain',
  method: 'GET',
  path: '/store/buy-again',
  tag: T,
  summary: 'Products from earlier orders that are still in the store, latest first',
  response: z.array(z.object({ product: ProductSummary, orderedAt: ISODateTime, orderHref: Href })),
});

export const advanceOrder = endpoint({
  id: 'store.orders.advance',
  method: 'POST',
  path: '/store/orders/{id}/demo/advance',
  tag: T,
  summary: 'Demo only: move the order, or its return, to the next stage',
  description: 'Lets a presenter walk the whole journey in minutes. Not part of the production API. Errors: 409 `nothing_to_advance`.',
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
