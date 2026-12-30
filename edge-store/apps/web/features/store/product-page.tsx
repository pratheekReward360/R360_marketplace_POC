'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import useEmblaCarousel from 'embla-carousel-react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Heart, MapPin, PackageX, Share2, ShoppingBag } from 'lucide-react';
import { Suspense, use, useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from 'react';
import { account, store } from '@edge/api';
import { DEFAULT_POINTS_PER_ITEM, brandParam, splitPay, startPoints } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, QtyStepper, RadioList, Rail, Skeleton, toast } from '@/components/ui';
import { PayYourWay } from '@/components/commerce/pay-your-way';
import { COMPARED, CompareToggle } from './compare';
import { Crumbs } from './crumbs';
import { CashPartOffers, PriceBlock } from './price-block';
import { useRemember } from './recent';
import { BIG_TICKET_INR, MilestoneNudge } from './milestone-nudge';
import { RecentlyViewed } from './sections';
import { useAddToCart, useCartPoints, useWishlist, useLiveWallet } from './hooks';
import { FIELD, StoreImage } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { SubHeader, TrustRow, useStorePhoneActions } from './ui';
import { nbName } from './text';

type Product = store.Product;
type Img = Product['gallery'][number];

type Cached = { image: Img };

/**
 * The card the customer tapped is already in the query cache: use its image
 * so the first frame of the product page has the morph partner in its final position.
 */
export function useCachedProduct(id: string): Cached | null {
  const qc = useQueryClient();
  const [hit] = useState<Cached | null>(() => {
    const look = (items: store.ProductSummary[] | undefined) => {
      const s = items?.find((x) => x.id === id);
      return s ? { image: s.image } : null;
    };
    for (const [, d] of qc.getQueriesData<{ pages: { items: store.ProductSummary[] }[] }>({ queryKey: [store.listProducts.id] })) {
      const h = d?.pages ? look(d.pages.flatMap((x) => x.items)) : look((d as unknown as { items?: store.ProductSummary[] })?.items);
      if (h) return h;
    }
    for (const c of qc.getQueryData<store.StoreHome>([store.getHome.id])?.collections ?? []) {
      const h = look(c.items);
      if (h) return h;
    }
    const w = look(qc.getQueryData<store.Wishlist>([store.getWishlist.id])?.items);
    if (w) return w;
    for (const [, d] of qc.getQueriesData<store.ProductSummary[]>({ queryKey: [store.similarProducts.id] })) {
      const h = look(d);
      if (h) return h;
    }
    const full = qc.getQueryData<Product>([store.getProduct.id, { params: { id } }]);
    if (full) return { image: full.gallery[0]! };
    return null;
  });
  return hit;
}

/** Header + page container shared by the product page and its skeleton, so nothing moves when data arrives. */
function ProductChrome({ path, phoneTitle, phoneActions, children }: { path: store.CategoryRef[] | null; phoneTitle?: string; phoneActions: { icon: ReactNode; label: string; href?: string; onClick?: () => void }[]; children: ReactNode }) {
  const last = path?.at(-1);
  return (
    <>
      <PageHeader
        back={last ? { href: last.href, label: last.name } : { href: '/store', label: 'Store' }}
        phoneTitle={phoneTitle ?? ''}
        className="hidden"
        phoneActions={phoneActions}
      />
      <div className="container-edge max-lg:hidden">
        <Crumbs steps={[{ name: 'Store', href: '/store' }, ...(path ?? [])]} className="h-14" />
      </div>
      <div className="container-edge pb-32 lg:pb-12">{children}</div>
    </>
  );
}

/** Kinds bought on their numbers or measurements: on a phone the specifications come before the description. */
const SPECS_FIRST = new Set<Product['type']>(['compared', 'sized', 'for-a-job']);

const GRID = 'md:grid md:grid-cols-2 md:gap-8 md:pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-10 lg:pt-0 wide:grid-cols-[minmax(0,800px)_minmax(0,1fr)]';
const GALLERY_COL = 'max-md:-mx-4 md:sticky md:top-[72px] md:self-start lg:static';

export function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const cached = useCachedProduct(id);
  const { data: p, error, refetch } = useApi(store.getProduct, { params: { id } });
  if (error) {
    if (error.status === 404)
      return (
        <>
          <PageHeader back={{ href: '/store', label: 'Store' }} lead="Product " accent="not found" />
          <EmptyState icon={<PackageX />} title="This product isn’t in the store any more" action={<Button href="/store">Browse the store</Button>} />
        </>
      );
    return (
      <>
        <PageHeader back={{ href: '/store', label: 'Store' }} lead="Product" />
        <ErrorState error={error} onRetry={refetch} />
      </>
    );
  }
  if (!p) return <ProductSkeleton id={id} cached={cached} />;
  return <ProductView p={p} />;
}

function defaults(p: Product) {
  const out: Record<string, string> = {};
  for (const g of p.variants) if (g.id !== 'size') out[g.id] = (g.options.find((o) => o.inStock) ?? g.options[0]!).id;
  return out;
}

function ProductView({ p }: { p: Product }) {
  const router = useRouter();
  const { data: w } = useLiveWallet();
  const balance = w?.points;
  const wl = useWishlist();
  const cart = useAddToCart();
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const inCart = useCartPoints();
  const [needSize, setNeedSize] = useState(false);

  const selected = { ...defaults(p), ...choice };
  const chosen = p.variants.map((g) => g.options.find((o) => o.id === selected[g.id]));
  const complete = chosen.every(Boolean);
  const variantId = p.variants.length && complete ? chosen.map((o) => o!.id).join('+') : null;
  const optionGallery = chosen.find((o) => o?.gallery?.length)?.gallery;
  const gallery = optionGallery ?? p.gallery;
  const outOfStock = p.stock === 'out_of_stock' || chosen.some((o) => o && !o.inStock);
  const total = p.price.points * qty;
  const highlights = newHighlights(p);
  useRemember(p.id);
  // Kept as points, not a share: one more of the same never lowers what is already in use.
  const effShare = Math.min(1, (picked ?? startPoints(DEFAULT_POINTS_PER_ITEM, [{ points: p.price.points, qty }], balance ?? 0)) / total);
  const saved = wl.ids.has(p.id);

  const ensureChoice = () => {
    if (complete) return true;
    setNeedSize(true);
    document.getElementById('variant-size')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast.error('Pick a size first');
    return false;
  };
  const addToCart = async () => {
    if (!ensureChoice()) return;
    const before = inCart.points;
    // The amount picked here goes along with the item, on top of what the cart already uses.
    if ((await cart.add({ productId: p.id, variantId, qty, name: p.name })) && picked !== null) inCart.set(before + split.points);
  };
  const redeemNow = () => {
    if (!ensureChoice()) return;
    // Carry exact points (not a rounded share) so checkout shows the same split as this page.
    const q = new URLSearchParams({ buy: p.id, qty: String(qty) });
    if (balance !== undefined) q.set('points', String(splitPay(total, balance, effShare).points));
    if (variantId) q.set('v', variantId);
    router.push(`/checkout/pay?${q}`, { transitionTypes: ['nav-forward'] } as never);
  };
  const share_ = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) await navigator.share({ title: p.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch {}
  };
  const phoneActions = useStorePhoneActions({ wishlist: false, extra: [{ icon: <Share2 />, label: 'Share', onClick: share_ }] });
  const split = splitPay(total, balance ?? 0, effShare);
  // Phone app bar: show the name only once the h1 has scrolled under the bar (never twice on screen).
  const h1 = useRef<HTMLHeadingElement>(null);
  const [h1Gone, setH1Gone] = useState(false);
  useEffect(() => {
    const el = h1.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setH1Gone(!e!.isIntersecting && e!.boundingClientRect.top < 56), { rootMargin: '-56px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <ProductChrome path={p.path} phoneTitle={h1Gone ? nbName(p.name) : ''} phoneActions={phoneActions}>
        <div className={GRID}>
          {/* Gallery */}
          <div className={GALLERY_COL}>
            <Gallery key={gallery.map((g) => g.src).join('|')} id={p.id} images={gallery} name={p.name} saved={saved} onToggleSave={() => wl.toggle(p)} out={outOfStock} />
          </div>

          {/* Buy box */}
          <div className="pt-5 md:pt-0 lg:row-span-2">
            {p.type === 'read' && p.byline !== p.brand ? (
              <p className="t-eyebrow text-burgundy">{p.byline}</p>
            ) : (
              <Link href={`/store/c/all?brands=${brandParam(p.brand)}`} className="relative after:absolute after:-inset-x-2 after:-inset-y-[15px] after:content-[''] t-eyebrow text-burgundy hover:underline">
                {p.brand}
              </Link>
            )}
            <h1 ref={h1} className="mt-1.5 t-h3 text-ink text-balance lg:t-h2 lg:font-bold">{nbName(p.name)}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
              {COMPARED.has(p.type) && <CompareToggle p={p} link />}
              {outOfStock && <Badge tone="neutral">Out of stock</Badge>}
              {p.badge && <Badge tone={p.badge.tone === 'new' ? 'new' : 'brand'}>{p.badge.label}</Badge>}
            </div>

            {/* Price */}
            <div className="mt-5 border-t border-line pt-5">
              <PriceBlock total={total} usual={p.usualPoints && p.usualPoints * qty} split={split} ready={balance !== undefined} />
            </div>
            {p.type !== 'worn' && <KeyFacts facts={p.keyFacts} />}

            {/* Variants */}
            {p.variants.map((g) => (
              <div key={g.id} id={`variant-${g.id}`} className="mt-6 scroll-mt-40">
                <p className="t-body-s text-ink-2">
                  <span className="font-bold text-ink">{g.label}:</span> {g.options.find((o) => o.id === selected[g.id])?.label ?? <span className={cn(needSize && g.id === 'size' ? 'font-bold text-danger' : 'text-ink-3')}>Pick one</span>}
                </p>
                <RadioList aria-label={g.label} className="mt-2.5 flex flex-wrap gap-2.5">
                  {g.options.map((o) => {
                    const on = selected[g.id] === o.id;
                    if (o.swatch && g.id !== 'size')
                      return (
                        <button
                          key={o.id}
                          type="button"
                          title={`${o.label}${o.inStock ? '' : ' · out of stock'}`}
                          aria-label={`${o.label}${o.inStock ? '' : ', out of stock'}`}
                          role="radio"
                          aria-checked={on}
                          onClick={() => setChoice((c) => ({ ...c, [g.id]: o.id }))}
                          className={cn('relative grid size-11 place-items-center rounded-full transition', on ? 'ring-2 ring-burgundy ring-offset-2 ring-offset-white' : 'ring-1 ring-line-strong hover:ring-ink-3')}
                        >
                          <span className="size-8 rounded-full ring-1 ring-inset ring-black/10" style={{ background: o.swatch }} />
                          {!o.inStock && <span className="absolute h-0.5 w-10 rotate-45 rounded-full bg-ink-3/80" />}
                        </button>
                      );
                    return (
                      <button
                        key={o.id}
                        type="button"
                        disabled={!o.inStock}
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          setChoice((c) => ({ ...c, [g.id]: o.id }));
                          setNeedSize(false);
                        }}
                        className={cn(
                          'h-11 min-w-[64px] rounded-md px-3 text-[14px] font-bold transition disabled:cursor-not-allowed disabled:text-ink-3 disabled:line-through disabled:opacity-60',
                          on ? 'bg-burgundy text-white shadow-cta' : cn('bg-white text-ink ring-1 ring-inset hover:ring-ink-3', needSize && g.id === 'size' ? 'ring-danger' : 'ring-line-strong'),
                        )}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </RadioList>
              </div>
            ))}

            {p.type === 'worn' && <KeyFacts facts={p.keyFacts} />}

            {/* Quantity */}
            {!outOfStock && (
              <div className="mt-6 flex items-center justify-between gap-4">
                <p className="t-body-s font-bold text-ink">Quantity</p>
                <QtyStepper label="Quantity" value={qty} onChange={setQty} min={1} max={p.maxQty} />
              </div>
            )}

            {/* Pay your way preview */}
            {!outOfStock && (
              <div className="mt-6">
                <PayYourWay totalPoints={total} balance={balance ?? 0} share={effShare} onShare={(s) => setPicked(splitPay(total, balance ?? 0, s).points)} />
                {balance !== undefined && <CashPartOffers inr={split.inr} className="mt-4 px-1" />}
                {balance !== undefined && p.price.inr >= BIG_TICKET_INR && <MilestoneNudge inr={split.inr} className="mt-4" />}
              </div>
            )}

            {/* Actions (web) */}
            <div className="mt-6 hidden gap-3 lg:flex">
              {outOfStock ? (
                <Button size="lg" full onClick={() => toast.success('We’ll let you know when it’s back', { description: p.name })}>
                  Notify me when it’s back
                </Button>
              ) : (
                <>
                  <Button size="lg" variant="secondary" className="flex-1" loading={cart.pendingId === p.id} onClick={addToCart}>
                    Add to cart
                  </Button>
                  <Button size="lg" className="flex-1" onClick={redeemNow}>
                    Redeem now
                  </Button>
                </>
              )}
            </div>

            {outOfStock ? (
              <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-inset ring-line lg:p-5">
                <p className="t-body font-bold text-ink">{p.stock === 'out_of_stock' ? 'Out of stock' : 'This option is out of stock'}</p>
                <p className="mt-0.5 t-body-s text-ink-2">Tap “Notify me” and we’ll tell you when it’s back.</p>
              </div>
            ) : (
              <DeliveryCheck id={p.id} />
            )}

            <TrustRow returnDays={p.returnDays} warranty={p.warranty} className="mt-6 border-t border-line pt-5" />

            {highlights.length > 0 && <div className="mt-6 border-t border-line pt-5">
              <p className="t-eyebrow text-ink-3">Highlights</p>
              <ul className="mt-3 space-y-2.5">
                {highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 t-body-s text-ink">
                    <Check className="mt-0.5 size-4 shrink-0 text-burgundy" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>}
          </div>

        {/* About + specs: under the photos on web, so the column beside the buy box is never empty */}
        <section className="mt-12 grid content-start gap-6 md:col-span-2 md:mt-4 lg:col-span-1 lg:col-start-1 lg:mt-0 lg:gap-8">
          <div className={cn(SPECS_FIRST.has(p.type) && 'max-lg:order-2')}>
            <SubHeader title="About this product" />
            <p className="t-body text-ink-2">{p.description}</p>
            <p className="mt-4 t-body-s text-ink-3">Sold by Reward360</p>
          </div>
          <div>
            <SubHeader title="Specifications" />
            <Card className="divide-y divide-line">
              {p.specs.map((s) => (
                <div key={s.label} className="grid min-h-12 grid-cols-[112px_minmax(0,1fr)] items-baseline gap-4 px-4 py-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:px-5">
                  <span className="t-body-s text-ink-3">{s.label}</span>
                  <span className="t-body-s font-semibold text-ink">{s.value}</span>
                </div>
              ))}
            </Card>
          </div>
        </section>
        </div>

        <Similar id={p.id} />
        <RecentlyViewed exclude={p.id} className="mt-12" />
      </ProductChrome>

      {/* Phone: sticky add / redeem */}
      <div className="fixed inset-x-0 bottom-(--floor) z-40 border-t border-line bg-white px-4 pb-[calc(12px+var(--safe-b))] pt-3 shadow-[0_-8px_24px_-12px_rgb(74_10_38/.18)] lg:hidden">
        {outOfStock ? (
          <Button size="lg" full onClick={() => toast.success('We’ll let you know when it’s back', { description: p.name })}>
            Notify me when it’s back
          </Button>
        ) : (
          <div className="flex gap-3">
            <Button size="lg" variant="secondary" className="flex-1 !px-3" loading={cart.pendingId === p.id} onClick={addToCart}>
              Add to cart
            </Button>
            <Button size="lg" className="flex-1 !px-3" onClick={redeemNow}>
              Redeem now
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/** Highlights that say something the specifications on this page do not. */
function newHighlights(p: Product) {
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // A plain "Yes" detail says the same thing with its label.
  const known = p.specs.map((s) => plain(/^(yes|included)$/i.test(s.value) ? s.label : s.value)).filter(Boolean);
  return p.highlights.filter((h) => {
    const words = plain(h);
    return !known.some((v) => v.includes(words) || (v.length > 2 && ` ${words} `.includes(` ${v} `)));
  });
}

/** The facts people decide on, by the price. The full list is under Specifications. */
function KeyFacts({ facts }: { facts: Product['keyFacts'] }) {
  if (!facts.length) return null;
  return (
    <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5">
      {facts.map((f) => (
        <div key={f.label} className="min-w-0">
          <dt className="t-micro text-ink-3">{f.label}</dt>
          <dd className="mt-0.5 line-clamp-2 t-body-s font-semibold text-ink">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------- Gallery ---------------- */
function Gallery({ id, images, name, saved, onToggleSave, out }: { id: string; images: Img[]; name: string; saved: boolean; onToggleSave: () => void; out: boolean }) {
  const [ref, api] = useEmblaCarousel({ loop: false });
  const [index, setIndex] = useState(0);
  const sync = useCallback(() => api && setIndex(api.selectedScrollSnap()), [api]);
  useEffect(() => {
    if (!api) return;
    api.on('select', sync).on('reInit', sync);
    return () => {
      api.off('select', sync).off('reInit', sync);
    };
  }, [api, sync]);

  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-4">
      <div className="relative min-w-0 flex-1">
        <ViewTransition name={`product-${id}`} share="morph" default="none">
          <div className={cn('overflow-hidden md:rounded-xl md:border md:border-line md:shadow-card', FIELD)} ref={ref}>
            <div className="flex touch-pan-y">
              {images.map((img, i) => (
                <div key={`${img.src}-${i}`} className="min-w-0 shrink-0 grow-0 basis-full">
                  <StoreImage src={img.src} alt={img.alt || name} fit={img.fit} priority={i === 0} sizes="(min-width:1024px) 640px, 100vw" className={cn(out && 'opacity-60')} />
                </div>
              ))}
            </div>
          </div>
        </ViewTransition>
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={saved}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:text-burgundy active:scale-90"
        >
          <Heart className={cn('size-[22px]', saved && 'fill-burgundy text-burgundy')} />
        </button>
        {images.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" onClick={() => api?.scrollPrev()} disabled={index === 0} className="absolute left-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition hover:ring-line-strong disabled:opacity-0 lg:grid">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => api?.scrollNext()} disabled={index === images.length - 1} className="absolute right-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition hover:ring-line-strong disabled:opacity-0 lg:grid">
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {/* Phone: thumbnails, not dots, so the other photos are seen and easy to tap */}
      {images.length > 1 && (
        <div className="flex gap-2.5 px-4 pt-3 md:px-0 lg:hidden">
          {images.map((img, i) => (
            <button key={`${img.src}-m${i}`} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === index} onClick={() => api?.scrollTo(i)} className={cn('w-14 overflow-hidden rounded-md transition', i === index ? 'ring-2 ring-burgundy' : 'ring-1 ring-line')}>
              <StoreImage src={img.src} alt="" fit={img.fit} inset="sm" sizes="56px" />
            </button>
          ))}
        </div>
      )}
      {/* Thumbnails: always present on web (even for one photo) so the main image sits in one place for every product. */}
      <div className="hidden w-[76px] shrink-0 flex-col gap-3 lg:flex">
        {images.map((img, i) => (
          <button key={`${img.src}-t${i}`} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === index} onClick={() => api?.scrollTo(i)} className={cn('overflow-hidden rounded-md transition', i === index ? 'ring-2 ring-burgundy' : 'ring-1 ring-line hover:ring-line-strong')}>
            <StoreImage src={img.src} alt="" fit={img.fit} inset="sm" sizes="152px" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Delivery by pincode ---------------- */
function DeliveryCheck({ id }: { id: string }) {
  const { data: addresses } = useApi(account.listAddresses);
  const def = addresses?.find((a) => a.isDefault) ?? addresses?.[0];
  const [pincode, setPincode] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const pin = pincode ?? def?.pincode ?? null;
  const valid = !!pin && /^\d{6}$/.test(pin);
  const { data: est, isFetching } = useApi(store.checkDelivery, { params: { id }, query: { pincode: pin ?? '' } }, { enabled: valid });
  return (
    <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-inset ring-line lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 t-body-s text-ink-2">
          <MapPin className="size-4 shrink-0 text-burgundy" />
          <span className="truncate">
            Deliver to{' '}
            <span className="font-bold text-ink">
              {pincode ? pin : def ? `${def.label} · ${def.city} ${def.pincode}` : pin ?? 'your pincode'}
            </span>
          </span>
        </p>
        {!editing && (
          <button
            type="button"
            className="relative after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] shrink-0 text-[14px] font-bold text-burgundy hover:underline"
            onClick={() => {
              setDraft('');
              setEditing(true);
            }}
          >
            Change
          </button>
        )}
      </div>
      {editing && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{6}$/.test(draft)) return toast.error('Enter a 6-digit pincode');
            setPincode(draft);
            setEditing(false);
          }}
        >
          <input
            autoFocus
            inputMode="numeric"
            maxLength={6}
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter pincode"
            aria-label="Pincode"
            className="h-11 min-w-0 flex-1 rounded-md bg-white px-3.5 text-[16px] ring-1 ring-inset ring-line-strong outline-none focus:ring-2 focus:ring-burgundy"
          />
          <Button type="submit" disabled={draft.length !== 6}>
            Check
          </Button>
        </form>
      )}
      <div className={cn('mt-2.5', !est && 'min-h-[40px]')}>
        {!valid || (isFetching && !est) ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ) : est ? (
          <>
            <p className={cn('t-body font-bold', est.serviceable ? 'text-ink' : 'text-danger')}>{est.label}</p>
            {est.note && <p className="mt-0.5 t-caption text-ink-3">{est.note}</p>}
          </>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------- Similar ---------------- */
function Similar({ id }: { id: string }) {
  const { data } = useApi(store.similarProducts, { params: { id } });
  const wl = useWishlist();
  const cart = useAddToCart();
  if (data && !data.length) return null;
  return (
    <section className="mt-12">
      <SubHeader title="You may also like" />
      <Rail itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]">
        {data
          ? data.map((s) => <StoreProductCard key={s.id} p={s} saved={wl.ids.has(s.id)} onToggleSave={() => wl.toggle(s)} onAdd={() => cart.add({ productId: s.id, name: s.name })} adding={cart.pendingId === s.id} />)
          : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </Rail>
    </section>
  );
}

/* ---------------- Skeleton ---------------- */
/** Loading body: same grid, gallery frame and thumbnail column as the page. */
function SkeletonBody({ id, image }: { id?: string; image?: Img | null }) {
  const media = image ? <StoreImage src={image.src} alt={image.alt} fit={image.fit} priority sizes="(min-width:1024px) 640px, 100vw" /> : <Skeleton className="aspect-square w-full rounded-none" />;
  return (
    <div className={GRID}>
      <div className={GALLERY_COL}>
        <div className="lg:flex lg:flex-row-reverse lg:gap-4">
          <div className="relative min-w-0 flex-1">
            {id ? (
              <ViewTransition name={`product-${id}`} share="morph" default="none">
                <div className={cn('overflow-hidden md:rounded-xl md:border md:border-line md:shadow-card', FIELD)}>{media}</div>
              </ViewTransition>
            ) : (
              <div className={cn('overflow-hidden md:rounded-xl md:border md:border-line md:shadow-card', FIELD)}>{media}</div>
            )}
          </div>
          <div className="hidden w-[76px] shrink-0 flex-col gap-3 lg:flex">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="aspect-square w-full rounded-md" />
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-3 pt-5 md:pt-0">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-11/12" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-6 h-10 w-48" />
        <Skeleton className="mt-6 h-36 w-full rounded-lg" />
        <Skeleton className="mt-6 h-14 w-full rounded-lg" />
      </div>
    </div>
  );
}

/** In-page loading state: the real header (back link, breadcrumb, phone bar) + the tapped card's image in place. */
export function ProductSkeleton({ id, cached }: { id: string; cached: Cached | null }) {
  const phoneActions = useStorePhoneActions({ wishlist: false, extra: [{ icon: <Share2 />, label: 'Share' }] });
  return (
    <ProductChrome path={null} phoneActions={phoneActions}>
      <SkeletonBody id={id} image={cached?.image} />
    </ProductChrome>
  );
}

/**
 * Route fallback (part of the prerendered shell). Mirrors PageHeader's geometry exactly — phone 56px app bar,
 * web breadcrumb row — so the image doesn't move when the page arrives. Its image box also carries
 * the `product-<id>` name (id via useParams, inside its own Suspense), so even a first tap that lands on this
 * fallback morphs from the card.
 */
function RouteSkeletonBody() {
  const { id } = useParams<{ id: string }>();
  const cached = useCachedProduct(id);
  return <SkeletonBody id={id} image={cached?.image} />;
}

export function ProductRouteSkeleton() {
  return (
    <>
      <div className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b border-line bg-canvas px-2 lg:hidden">
        <span className="grid size-11 shrink-0 place-items-center text-ink">
          <ArrowLeft className="size-[22px]" />
        </span>
        <span className="flex-1" />
        <span className="flex shrink-0 items-center pr-1 text-ink [&_svg]:size-[22px]">
          <span className="grid size-11 place-items-center">
            <Share2 />
          </span>
          <span className="grid size-11 place-items-center">
            <ShoppingBag />
          </span>
        </span>
      </div>
      <div aria-hidden className="container-edge hidden h-14 items-center text-[14px] font-semibold text-ink-3 lg:flex">Store</div>
      <div className="container-edge pb-32 lg:pb-12">
        <Suspense fallback={<SkeletonBody />}>
          <RouteSkeletonBody />
        </Suspense>
      </div>
    </>
  );
}
