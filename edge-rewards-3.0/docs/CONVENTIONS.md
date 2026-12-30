# EDGE 3.0 — how we build (read fully before writing code)

Stack: **Next.js 16.4 (App Router, Cache Components, Turbopack) · React 19.3 (React Compiler, `<ViewTransition>`) ·
TypeScript · Tailwind CSS 4 · Motion 14 · TanStack Query 5 · Zod 4 · Radix UI · Vaul · Embla · NumberFlow.**
Monorepo (pnpm): `apps/web` (Next.js), `packages/{tokens,core,api,mocks}`. An Expo app will reuse `packages/*` later.

Next.js 16.4 differs from older versions. Its docs ship in `apps/web/node_modules/next/dist/docs/` — read the relevant
guide before using an API you are unsure of.

---

## 1. Ground rules

1. **Brand is Axis / EDGE.** Lato; burgundy `#97144D`; light lead + black‑italic burgundy accent for page/chapter titles
   (`<Title lead="Your next trip " accent="sorted" />`). Never invent a new visual language. Copy is plain, short,
   sentence case. Say "EDGE REWARD Points", "EDGE Miles", "AHA!", "Travel EDGE", "Grab Deals".
2. **Use the kit.** Everything visual comes from `@/components/ui` (and `@/components/commerce`). If you need something
   new, build it inside your feature folder from kit pieces and mention it in your report. **Do not edit shared files**
   (`components/ui/*`, `components/commerce/*`, `components/shell/*`, `lib/*`, `app/layout.tsx`, `app/globals.css`,
   `packages/api/src/{endpoint,client,index}.ts`, `packages/api/src/contract/{common,auth,account,wallet,payments,orders,trips,notifications,home,index}.ts`,
   `packages/mocks/src/{runtime,slice,providers,util,index}.ts`, `packages/mocks/src/shared/*`).
3. **Design-review rules (non-negotiable):**
   - One page header: `<PageHeader>` on every non-home page (phone app bar + web title band). Eyebrow names the section,
     never repeats the title.
   - Type scale only via `t-hero t-h1 t-h2 t-h3 t-h4 t-body-l t-body t-body-s t-caption t-micro t-eyebrow`. **Nothing under 12px.**
     Sub-headings (`t-h3`) never use the italic accent. Numbers use `t-num` (tabular).
   - Colour discipline: burgundy/lavender/blush carry the brand. **Green = done/success only. Amber = expiring/warning only.**
     One tag style: `<Badge tone="brand|success|warning|danger|neutral">`. No other tints (no cream, no blue-grey cards).
   - Two control heights: `Button size="md"` (44; `sm` is the same height, tighter) and `size="lg"` (56). Disabled buttons are
     neutral grey, never washed-out pink. One toggle (`<Switch>`, burgundy).
     One AHA! tip (`<AhaTip>`). One empty state (`<EmptyState>`), one error state (`<ErrorState>`).
   - Surfaces: `<Card>` (16px radius, hairline, soft shadow). No grey box inside a white card. Lists: `<Card>` + `divide-y divide-line` + `<ListRow>`.
   - **Real logos at one size**: `<BrandLogo src name size>`. Tiles exist in `/assets/logos/*.svg` (indigo, air-india,
     air-india-express, akasa-air, singapore-airlines, etihad, air-france, marriott, hilton, netflix, spotify, youtube,
     apple-tv, apple, apple-music, icloud, audible, youtube-music, crunchyroll, uber, swiggy, zomato, bookmyshow, airtel, jio,
     samsung, bigbasket, starbucks). Never use one brand's logo for another product (no Jio logo for JioHotstar, no Apple
     logo for Apple Music) — pick a brand that has a logo, or use an `<IconTile>`. Other brand
     art: `/assets/{brands,vouchers,partners,products,promos,banners,categories,icons}`. **Never letter tiles** ("6E", "N").
   - Product images: `<ProductImage>` (cut-out on a soft field, full-bleed). Photos: `next/image` with `object-cover`.
   - Photos are self-hosted: `unsplash(id)` returns `/assets/photos/<id>.jpg` and next/image resizes it (AVIF/WebP).
     Never hot-link an outside image host. To add a photo, save it to `apps/web/public/assets/photos/` first.
   - Web is a real desktop composition (use the width: two/three columns, sticky right rail for summaries); phone is
     thumb-first (sticky bottom action bar, horizontal rails, 16px gutters). Test **both 1440×900 and 390×844**.
4. **No clock or randomness during render** (Cache Components prerender): no `new Date()`, `Date.now()`, `Math.random()`
   in component bodies. Use `useClientValue(() => new Date())` from `@/lib/client-value`, or compute in `useEffect`/handlers.
   Mock handlers may use dates freely (they run in the browser).
5. **Do not add npm dependencies.** Do not run `next build` or start another dev server — one is running at
   **http://localhost:3100** (hot reload). Typecheck with `pnpm --filter web typecheck` from the repo root.

## 2. Files you own (per journey)

| What | Where |
|---|---|
| API contract | `packages/api/src/contract/<domain>.ts` (already exported from the contract index as a namespace) |
| Mock back end | `packages/mocks/src/domains/<domain>.ts` (already imported by the mocks index) |
| Routes | `apps/web/app/<route>/…` as listed in `docs/SCREENS.md` |
| Components | `apps/web/features/<domain>/…` |

## 3. Pages (Cache Components patterns — verified with `next build`)

Server `page.tsx` stays thin; UI lives in client components. Anything that reads the URL goes **inside `<Suspense>`**.

```tsx
// app/store/p/[id]/page.tsx — dynamic segment
import { Suspense } from 'react';
import { ProductPage, ProductSkeleton } from '@/features/store/product-page';
export const metadata = { title: 'Product' };
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductPage params={params} />
    </Suspense>
  );
}

// features/store/product-page.tsx
'use client';
import { use } from 'react';
export function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isPending, error, refetch } = useApi(store.getProduct, { params: { id } });
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (isPending) return <ProductSkeleton />;
  …
}
```

Query strings: in a client component under `<Suspense>`, use `useSearchParams()` (or `nuqs` `useQueryState` for
filters that should live in the URL). `page.tsx` that reads nothing dynamic needs no Suspense.

## 4. Data

**Contract first.** Every request is an endpoint in your contract file:

```ts
export const Product = z.object({ id: Id, name: z.string(), price: Price, … }).meta({ id: 'Product' });
export const getProduct = endpoint({
  id: 'store.product.get', method: 'GET', path: '/store/products/{id}', tag: 'Store',
  summary: 'One product', params: z.object({ id: Id }), response: Product,
});
```
Rules: ids `'<domain>.<thing>.<action>'`; reuse `Price`, `Image`, `Badge`, `Status`, `Href`, `Id`, `ISODate`,
`page()`, `Cursor` from `./common`; add `.meta({ id })` to named schemas; document errors in `description`
(e.g. `Errors: 409 \`sold_out\``). Keep it realistic — this becomes the OpenAPI the back-end team builds
(`pnpm openapi` → `docs/openapi.json`).

**Read / write in the UI:**
```ts
const { data } = useApi(store.getProduct, { params: { id } });
const add = useApiMutation(store.addToCart, { invalidates: [store.getCart], onSuccess: () => toast.success('Added to cart') });
add.mutate({ body: { productId: id, qty: 1 } });
const { data: w } = useWallet(); // live points balance
```

**Mock it** (`packages/mocks/src/domains/<domain>.ts`):
```ts
import { store } from '@edge/api';
// import from the specific modules (not '../index' — that would be circular)
import { handle, fail } from '../runtime';
import { slice, newId, nowIso } from '../slice';
import { provide } from '../providers';
import { A, logo, unsplash, dayIn, isoIn, paginate } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { addTrip } from '../shared/trips';
import { notify } from '../shared/notifications';
const cart = slice('store.cart', () => ({ lines: [] as CartLine[] }));           // persists in localStorage
handle(store.getProduct, ({ params }) => PRODUCTS.find((p) => p.id === params.id) ?? fail(404, 'not_found', 'Product not found'));
```
Handlers receive parsed `{ params, query, body }`; outputs are validated against the contract (a mismatch shows as a
500 `contract_violation` in the console — fix it). Use realistic Indian data (₹, cities, names, Axis products).
Dates relative to today (`dayIn(7)`, `isoIn(-2, 19, 30)`). Ids stable and readable (slugs).

**Cross-journey hooks** (import from `../shared/*`, `../providers`):
- `onPaid(kind, (refId, intent) => ({ orderId, href, title }))` — fulfil a paid draft (create your record).
- `recordOrder({...OrderSummary})` — every purchase/booking must appear in My orders.
- `addTrip(trip)` — flights/hotels/experiences create trips (schema `Trip` in `contract/trips.ts`).
- `notify({ kind, title, body, href, image })` — add a notification when something happens.
- `earnPoints / refundPoints / spendMiles` — wallet changes outside checkout.
- `provide('search.<domain>', (q: string) => SearchHit[])` — make your items searchable (type in `contract/search.ts`).
- Bills/subscriptions provide `'home.bills'` / `'home.subscriptions'` (shape: `HomeFeed['bills']` / `['subscriptions']`).

## 5. Checkout (one flow for every journey)

```tsx
const draft = useApiMutation(vouchers.createDraft);
const checkout = useCheckout({
  kind: 'voucher', title: 'Flipkart e-voucher', totalPoints,
  prepare: async () => (await draft.mutateAsync({ body: {...} })).id,   // your draft id
});
<CheckoutPanel checkout={checkout} summary={{ label: 'You pay', sub: '2 travellers · Flexi fare' }} />   // web: right rail; phone: inline (slide hidden on phone)
<CheckoutBar checkout={checkout} />     // phone: sticky slide-to-pay
```
`useCheckout` handles the points/card split (`PayYourWay`), OTP for ≥50,000 points, card CVV + bank OTP, errors,
then navigates to `result.href` from your `onPaid`. Your success page (`…?new=1`) shows `<SuccessTick>` + `<Confetti>`,
a summary (points used / balance left via `useWallet()`), and "What's next" links.
Demo rules: OTP `000000` = wrong, CVV `000` = declined.

## 6. Layout & components

- `<PageHeader back={{ href, label }} eyebrow lead accent sub actions phoneTitle phoneActions band />` at the top of every page.
  Phone app-bar buttons: pass `phoneActions={[{ icon, label, href | onClick }]}` (plain 44px icon buttons — one style);
  `actions` then show on web only. A back link to Home is hidden automatically (main sections don't need it).
- Page body: `<div className="container-edge pb-tabbar lg:pb-16">…</div>`. Chapters: `<Section>` + `<SectionHeader>`.
- Web two-column with sticky rail: `lg:grid lg:grid-cols-[1fr_380px] lg:gap-8` + `lg:sticky lg:top-[136px]` on the rail.
- Phone bottom bars: fixed `bottom-0` with safe-area padding; add bottom padding to the page so content isn't hidden.
  On pages that also show the tab bar, sit above it with `bottom-[var(--tabbar-h)]` (0 on web). Never let a bar cover
  inputs that appear after an action (e.g. OTP boxes) — scroll them into view or put them above the bar.
  The tab bar shows only on section roots (see `components/shell/app-shell.tsx`); detail/flow pages bring their own bar.
- Sheets: `<Sheet open onOpenChange title description footer>` (drawer on phone, dialog on web).
- Rails: `<Rail itemClassName="basis-[72%] lg:basis-1/4">`. Chips: `<ChipRow><Chip selected …/></ChipRow>`.
  Tabs: `<Tabs>`. Segmented: `<Segmented>`. Forms: `TextField`, `Select`, `TextArea`, `Checkbox`, `RadioCards`, `OtpInput`, `QtyStepper`, `Slider`.
- Money: `<Points value />`, `<PriceTag points inr />`, `fmtINR`, `fmtNum`, `fmtPts`, `fmtSplit`, `fmtDay`, `fmtTime`
  from `@edge/core`. 1 pt = ₹0.20 (`pointsToInr`, `inrToPoints`).
- Delight: `<SlideToConfirm>`, `<ScratchCard>`, `<Confetti>`, `<SuccessTick>`, `<AnimatedNumber>`, `<Timeline>`, `<Stepper>`.
- Cards for catalogues: `PromoCard, ProductCard, VoucherCard, DestinationCard, BrandBubble, CategoryTile` from `@/components/commerce/cards`.
- Icons: `lucide-react` (2px outline). Named icons from API data: `<Icon name>` / `<IconTile name>`.

## 7. Motion

- Links: `transitionTypes={['nav-forward']}` going deeper, `['nav-back']` going up, `['nav-up']` for full-screen flows
  (AHA!, success). Directional slides are already styled in `globals.css`.
- Shared elements: wrap the same thing on both pages in `<ViewTransition name="product-<id>" share="morph" default="none">`
  (import `ViewTransition` from `react`). Names in use: `product-<id>`. Use `hotel-<id>`, `flight-<id>`, `voucher-<id>`,
  `deal-<id>`, `trip-<ref>` for yours.
- Micro-interactions with Motion (`motion/react`): stagger list entrances (≤ 40ms), springs, `layoutId` indicators.
  Respect reduced motion (MotionConfig already set to `user`).

## 8. States (every screen)

Loading → skeletons with the real layout (`Skeleton`, `SkeletonCard`). Empty → `<EmptyState icon title body action>`.
Error → `<ErrorState error onRetry>`. Not enough points → explain and suggest Points + Pay. Long names → truncate or clamp.

## 9. Verify before you report

1. `pnpm --filter web typecheck` → zero errors.
2. Open every route you built at 1440×900 and 390×844 (screenshot helpers in the scratchpad `shot/` folder:
   `node multi.mjs <outdir> <w> <h> <dpr> <waitMs> name=url…`, `node frames.mjs <outdir> <w> <h> <dpr> name=url…`
   for full-page scroll frames, `node errs.mjs <url> [width]` prints console errors). **Zero console errors.**
3. Walk each journey end to end in the browser (click through, pay, see success, see it in My orders / My trips).
4. Look at your screenshots like a design director: alignment, spacing rhythm, hierarchy, truncation, empty space.
