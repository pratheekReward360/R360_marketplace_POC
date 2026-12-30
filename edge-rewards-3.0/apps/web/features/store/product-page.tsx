'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import useEmblaCarousel from 'embla-carousel-react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Heart, MapPin, PackageX, Share2, ShoppingBag, Star } from 'lucide-react';
import { Suspense, use, useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from 'react';
import { account, home, store } from '@edge/api';
import { defaultShare, fmtDate, fmtINR, fmtNum, splitPay } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Card, Coin, EmptyState, ErrorState, PageHeader, QtyStepper, Rail, Rating, Skeleton, toast } from '@/components/ui';
import { PayYourWay } from '@/components/commerce/pay-your-way';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { FIELD, StoreImage } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { SubHeader, TrustRow, useStorePhoneActions } from './ui';
import { nbName } from './text';

type Product = store.Product;
type Img = Product['gallery'][number];

const CATEGORY_NAMES: Record<string, string> = {
  electronics: 'Electronics',
  'home-kitchen': 'Home & kitchen',
  fashion: 'Fashion',
  'beauty-wellness': 'Beauty & wellness',
  'travel-gear': 'Travel gear',
  kids: 'Kids',
};

type Cached = { image: Img; category: string | null };

/**
 * The card the customer tapped is already in the query cache: use its image (and category, for the back link)
 * so the first frame of the product page has the morph partner in its final position.
 */
export function useCachedProduct(id: string): Cached | null {
  const qc = useQueryClient();
  const [hit] = useState<Cached | null>(() => {
    const look = (items: store.ProductSummary[] | undefined) => {
      const s = items?.find((x) => x.id === id);
      return s ? { image: s.image, category: s.category } : null;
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
    if (full) return { image: full.gallery[0]!, category: full.category };
    const feed = qc.getQueryData<{ products: { id: string; image: string; name: string }[] }>([home.homeFeed.id]);
    const f = feed?.products.find((x) => x.id === id);
    return f ? { image: { src: f.image, alt: f.name, fit: 'contain' }, category: null } : null;
  });
  return hit;
}

/** Header + page container shared by the product page and its skeleton, so nothing moves when data arrives. */
function ProductChrome({ category, phoneTitle, phoneActions, children }: { category: string | null; phoneTitle?: string; phoneActions: { icon: ReactNode; label: string; href?: string; onClick?: () => void }[]; children: ReactNode }) {
  const catName = category ? (CATEGORY_NAMES[category] ?? 'Store') : null;
  return (
    <>
      <PageHeader
        back={category ? { href: `/store/c/${category}`, label: catName! } : { href: '/store', label: 'Store' }}
        eyebrow={
          <span className="flex flex-wrap items-center gap-1.5">
            <Link href="/store" className="hover:underline">
              Reward Store
            </Link>
            {category && (
              <>
                <ChevronRight className="size-3.5" />
                <Link href={`/store/c/${category}`} className="hover:underline">
                  {catName}
                </Link>
              </>
            )}
          </span>
        }
        phoneTitle={phoneTitle ?? ''}
        className="max-lg:hidden"
        phoneActions={phoneActions}
      />
      <div className="container-edge pb-32 lg:pb-16">{children}</div>
    </>
  );
}

const GRID = 'md:grid md:grid-cols-2 md:gap-8 md:pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-12 lg:pt-0 xl:gap-16';
const GALLERY_COL = 'max-md:-mx-4 md:sticky md:top-[72px] md:self-start lg:top-[136px]';

export function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const cached = useCachedProduct(id);
  const { data: p, error, refetch } = useApi(store.getProduct, { params: { id } });
  if (error) {
    if (error.status === 404)
      return (
        <>
          <PageHeader back={{ href: '/store', label: 'Store' }} eyebrow="Reward Store" lead="Product " accent="not found" />
          <EmptyState icon={<PackageX />} title="This product isn’t in the store any more" body="It may have sold out for good. Here’s what’s popular instead." action={<Button href="/store">Browse the store</Button>} />
        </>
      );
    return (
      <>
        <PageHeader back={{ href: '/store', label: 'Store' }} eyebrow="Reward Store" lead="Product" />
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
  const [share, setShare] = useState<number | null>(null);
  const [needSize, setNeedSize] = useState(false);

  const selected = { ...defaults(p), ...choice };
  const chosen = p.variants.map((g) => g.options.find((o) => o.id === selected[g.id]));
  const complete = chosen.every(Boolean);
  const variantId = p.variants.length && complete ? chosen.map((o) => o!.id).join('+') : null;
  const optionGallery = chosen.find((o) => o?.gallery?.length)?.gallery;
  const gallery = optionGallery ?? p.gallery;
  const outOfStock = p.stock === 'out_of_stock' || chosen.some((o) => o && !o.inStock);
  const total = p.price.points * qty;
  const effShare = share ?? defaultShare(total, balance ?? 0);
  const saved = wl.ids.has(p.id);
  const over = balance !== undefined && total > balance;

  const ensureChoice = () => {
    if (complete) return true;
    setNeedSize(true);
    document.getElementById('variant-size')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast.error('Pick a size first');
    return false;
  };
  const addToCart = () => ensureChoice() && cart.add({ productId: p.id, variantId, qty, name: p.name });
  const redeemNow = () => {
    if (!ensureChoice()) return;
    // Carry exact points (not a rounded share) so checkout shows the same split as this page.
    const q = new URLSearchParams({ buy: p.id, qty: String(qty) });
    if (balance !== undefined) q.set('points', String(splitPay(total, balance, effShare).points));
    if (variantId) q.set('v', variantId);
    router.push(`/checkout/address?${q}`, { transitionTypes: ['nav-forward'] } as never);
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
      <ProductChrome category={p.category} phoneTitle={h1Gone ? nbName(p.name) : ''} phoneActions={phoneActions}>
        <div className={GRID}>
          {/* Gallery */}
          <div className={GALLERY_COL}>
            <Gallery key={gallery.map((g) => g.src).join('|')} id={p.id} images={gallery} name={p.name} saved={saved} onToggleSave={() => wl.toggle(p)} out={outOfStock} />
          </div>

          {/* Buy box */}
          <div className="pt-5 md:pt-0">
            <Link href={`/store/c/all?brands=${encodeURIComponent(p.brand)}`} className="t-eyebrow text-burgundy hover:underline">
              {p.brand}
            </Link>
            <h1 ref={h1} className="mt-1.5 t-h3 text-ink text-balance lg:t-h2 lg:font-bold">{nbName(p.name)}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <a href="#reviews">
                <Rating value={p.rating} count={p.ratingCount} />
              </a>
              {outOfStock && <Badge tone="neutral">Out of stock</Badge>}
              {p.stock === 'low' && !outOfStock && <Badge tone="neutral">Only a few left</Badge>}
              {p.badge && <Badge tone={p.badge.tone === 'new' ? 'new' : 'brand'}>{p.badge.label}</Badge>}
            </div>

            {/* Price */}
            <div className="mt-5 border-t border-line pt-5">
              <div className="flex items-baseline gap-2">
                <Coin size={28} className="self-center" />
                <span className="t-stat-xl text-ink">{fmtNum(total)}</span>
                <span className="t-body font-semibold text-ink-3">pts</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="t-body-s text-ink-2">Worth {fmtINR(p.price.inr * qty)}</span>
                {!outOfStock && (
                  <>
                    <Badge tone="brand">Points + Pay</Badge>
                    <span className="t-body-s text-ink-3">· Free delivery</span>
                  </>
                )}
              </div>
            </div>

            {/* Variants */}
            {p.variants.map((g) => (
              <div key={g.id} id={`variant-${g.id}`} className="mt-6 scroll-mt-40">
                <p className="t-body-s text-ink-2">
                  <span className="font-bold text-ink">{g.label}:</span> {g.options.find((o) => o.id === selected[g.id])?.label ?? <span className={cn(needSize && g.id === 'size' ? 'font-bold text-danger' : 'text-ink-3')}>Pick one</span>}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {g.options.map((o) => {
                    const on = selected[g.id] === o.id;
                    if (o.swatch && g.id !== 'size')
                      return (
                        <button
                          key={o.id}
                          type="button"
                          title={`${o.label}${o.inStock ? '' : ' · out of stock'}`}
                          aria-label={`${o.label}${o.inStock ? '' : ', out of stock'}`}
                          aria-pressed={on}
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
                        aria-pressed={on}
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
                </div>
              </div>
            ))}

            {/* Quantity */}
            {!outOfStock && (
              <div className="mt-6 flex items-center justify-between gap-4">
                <p className="t-body-s font-bold text-ink">Quantity</p>
                <QtyStepper value={qty} onChange={setQty} min={1} max={p.maxQty} />
              </div>
            )}

            {/* Pay your way preview */}
            {!outOfStock && (
              <div className="mt-6">
                {over && (
                  <AhaTip className="mb-3">
                    {balance! - split.points >= 10
                      ? `You have ${fmtNum(balance!)} points. Pay ${fmtNum(split.points)} pts + ${fmtINR(split.inr)} on your card — we’ve kept ${fmtNum(balance! - split.points)} points aside. Slide to change the mix.`
                      : balance! > 0
                        ? `You have ${fmtNum(balance!)} points. Use them all and put ${fmtINR(split.inr)} on your card.`
                        : `You have no points right now, so the full ${fmtINR(split.inr)} goes on your card.`}
                  </AhaTip>
                )}
                <PayYourWay totalPoints={total} balance={balance ?? 0} share={effShare} onShare={setShare} compact />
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
                <p className="t-body font-bold text-ink">Back soon</p>
                <p className="mt-0.5 t-body-s text-ink-2">{p.stock === 'out_of_stock' ? 'This product is out of stock.' : 'This option is out of stock.'} Tap “Notify me” and we’ll tell you when it’s back.</p>
              </div>
            ) : (
              <DeliveryCheck id={p.id} />
            )}

            <TrustRow returnDays={p.returnDays} warranty={p.warranty} className="mt-6 border-t border-line pt-5" />

            <div className="mt-6 border-t border-line pt-5">
              <p className="t-eyebrow text-ink-3">Highlights</p>
              <ul className="mt-3 space-y-2.5">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 t-body-s text-ink">
                    <Check className="mt-0.5 size-4 shrink-0 text-burgundy" strokeWidth={2.6} />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* About + specs */}
        <section className="mt-12 grid gap-6 lg:mt-20 lg:grid-cols-2 lg:gap-12">
          <div>
            <SubHeader title="About this product" />
            <p className="t-body text-ink-2">{p.description}</p>
            {p.warranty && <p className="mt-4 t-body-s text-ink-3">{p.warranty}. Sold and fulfilled by Reward360 for Axis Bank EDGE REWARDS.</p>}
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

        <Reviews p={p} />
        <Similar id={p.id} balance={balance} />
      </ProductChrome>

      {/* Phone: sticky add / redeem */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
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
          className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/90 text-ink-2 shadow-card backdrop-blur transition hover:text-burgundy active:scale-90"
        >
          <Heart className={cn('size-[22px]', saved && 'fill-burgundy text-burgundy')} />
        </button>
        {images.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" onClick={() => api?.scrollPrev()} disabled={index === 0} className="absolute left-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition disabled:opacity-0 lg:grid">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => api?.scrollNext()} disabled={index === images.length - 1} className="absolute right-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition disabled:opacity-0 lg:grid">
              <ChevronRight className="size-5" />
            </button>
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 lg:hidden">
              {images.map((_, i) => (
                <span key={i} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-burgundy' : 'w-1.5 bg-ink/25')} />
              ))}
            </div>
          </>
        )}
      </div>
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
            className="tap-target shrink-0 text-[14px] font-bold text-burgundy"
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
      <div className="mt-2.5 min-h-[40px]">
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

/* ---------------- Reviews ---------------- */
function Reviews({ p }: { p: Product }) {
  const r = p.reviews;
  const max = Math.max(...r.breakdown.map((b) => b.count), 1);
  return (
    <section id="reviews" className="mt-12 scroll-mt-40 lg:mt-20">
      <SubHeader title="Ratings and reviews" />
      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12">
        <Card className="p-5 lg:p-6">
          <div className="flex items-end gap-3">
            <span className="t-stat-xl text-ink">{r.average.toFixed(1)}</span>
            <span className="pb-1">
              <Stars value={r.average} />
              <span className="block t-caption text-ink-3">{fmtNum(r.count)} ratings</span>
            </span>
          </div>
          <ul className="mt-5 space-y-2">
            {r.breakdown.map((b) => (
              <li key={b.stars} className="flex items-center gap-3 t-caption text-ink-2">
                <span className="w-7 shrink-0">{b.stars} ★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-canvas">
                  <span className="block h-full rounded-full bg-burgundy" style={{ width: `${(b.count / max) * 100}%` }} />
                </span>
                <span className="t-num w-12 shrink-0 text-right text-ink-3">{fmtNum(b.count)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {r.top.map((x) => (
            <Card key={x.id} className="p-5">
              <Stars value={x.rating} />
              <p className="mt-2 t-body font-bold text-ink">{x.title}</p>
              <p className="mt-1 line-clamp-4 t-body-s text-ink-2">{x.body}</p>
              <p className="mt-3 t-caption text-ink-3">
                {x.author}, {x.city} · {fmtDate(x.at)}
                {x.verified && <span className="ml-1.5 font-semibold text-ink-2">· Verified purchase</span>}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('size-4', i <= Math.round(value) ? 'fill-burgundy text-burgundy' : 'fill-line text-line')} />
      ))}
    </span>
  );
}

/* ---------------- Similar ---------------- */
function Similar({ id, balance }: { id: string; balance?: number }) {
  const { data } = useApi(store.similarProducts, { params: { id } });
  const wl = useWishlist();
  const cart = useAddToCart();
  if (data && !data.length) return null;
  return (
    <section className="mt-12 lg:mt-20">
      <SubHeader title="You may also like" />
      <Rail itemClassName="basis-[44%] sm:basis-[31%] lg:basis-[calc(20%-16px)]">
        {data
          ? data.map((s) => <StoreProductCard key={s.id} p={s} balance={balance} saved={wl.ids.has(s.id)} onToggleSave={() => wl.toggle(s)} onAdd={() => cart.add({ productId: s.id, name: s.name })} adding={cart.pendingId === s.id} />)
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
    <ProductChrome category={cached?.category ?? null} phoneActions={phoneActions}>
      <SkeletonBody id={id} image={cached?.image} />
    </ProductChrome>
  );
}

/**
 * Route fallback (part of the prerendered shell). Mirrors PageHeader's geometry exactly — phone 56px app bar,
 * web back link + breadcrumb rows — so the image doesn't move when the page arrives. Its image box also carries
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
      <div className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b border-line bg-white/90 px-2 backdrop-blur-md lg:hidden">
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
      <header className="max-lg:hidden">
        <div className="container-edge pb-5 pt-1 lg:pb-8 lg:pt-8">
          <span className="mb-4 hidden items-center gap-1.5 text-[14px] font-bold text-ink-2 lg:inline-flex">
            <ArrowLeft className="size-4" /> Store
          </span>
          <div className="flex items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="mb-2 t-eyebrow text-burgundy">Reward Store</p>
              <h1 className="t-h1" />
            </div>
          </div>
          <div aria-hidden />
        </div>
      </header>
      <div className="container-edge pb-32 lg:pb-16">
        <Suspense fallback={<SkeletonBody />}>
          <RouteSkeletonBody />
        </Suspense>
      </div>
    </>
  );
}
