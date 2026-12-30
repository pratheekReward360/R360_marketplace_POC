'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { store } from '@edge/api';
import { fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AnimatedNumber, ArrowLink, Coin, ErrorState, PageHeader, Rail, Section, SectionHeader, Skeleton } from '@/components/ui';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { StoreImage } from './media';
import { StoreBar, StoreNavFallback, type NavLink } from './store-nav';
import { StoreSearchBox } from './search-box';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, SubHeader, useStorePhoneActions } from './ui';
import { OfferStrip, IdeaCards, StoreBanners } from './storefront';
import { Aisle, BannerWall, BrandWall, PointsShops, SideBanners, Ticker, TopTen, WideBanners } from './showcase';
import { AffordableShelf, RecentlyViewed } from './sections';

const IDEAS = ['Phones', 'Headphones', 'Air fryer', 'Suitcases', 'Watches', 'Board games', 'Backpacks', 'Perfume'];
const RAIL = 'basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]';

export function StoreHome({ links }: { links: NavLink[] }) {
  const { data: home, error, refetch } = useApi(store.getHome);
  const { data: w } = useLiveWallet();
  const balance = w?.points;
  const wl = useWishlist();
  const cart = useAddToCart();
  const phoneActions = useStorePhoneActions();

  const collections = home?.collections ?? [];
  const bestsellers = collections.find((c) => c.id === 'bestsellers');
  const big = collections.find((c) => c.id === 'big-wishes');
  const fresh = collections.find((c) => c.id === 'new');

  // One shared-element name per product per page: the first section showing a product gets the morph.
  const sections: [string, store.ProductSummary[] | undefined][] = [
    ['week', home?.weekly.items],
    ['top', bestsellers?.items],
    ['aisle-0', home?.aisles[0]?.items],
    ['aisle-1', home?.aisles[1]?.items],
    ['big', big?.items],
    ...[2, 3, 4, 5, 6, 7].map((i): [string, store.ProductSummary[] | undefined] => [`aisle-${i}`, home?.aisles[i]?.items]),
    ['new', fresh?.items],
  ];
  const owner = new Map([...sections].reverse().flatMap(([id, items]) => (items ?? []).map((p) => [p.id, id] as const)));
  const cardFor = (section: string, p: store.ProductSummary) => (
    <StoreProductCard
      key={p.id}
      p={p}
      morph={owner.get(p.id) === section}
      saved={wl.ids.has(p.id)}
      onToggleSave={() => wl.toggle(p)}
      onAdd={() => cart.add({ productId: p.id, name: p.name })}
      adding={cart.pendingId === p.id}
    />
  );
  /** A product shows once on this page: in the first section that has it. */
  const once = (section: string, items: store.ProductSummary[]) => items.filter((p) => owner.get(p.id) === section).map((p) => cardFor(section, p));
  // Banners, the daily pick and the weekly shelf come first, so the opening shelf brings something else.
  const first = [...(home?.banners.map((b) => b.product.id) ?? []), ...(home ? [home.daily.product.id, ...home.weekly.items.map((p) => p.id)] : []), ...(bestsellers?.items.slice(0, 10).map((p) => p.id) ?? [])];
  const aisle = (i: number) => {
    const a = home?.aisles[i];
    const cat = home?.categories.find((c) => c.id === a?.category);
    return a && <Aisle key={a.category} lead={a.lead} accent={a.accent} image={a.image} href={`/store/c/${a.category}`} cta="Shop now" links={cat?.subs ?? []} items={a.items} index={i} card={(p) => (owner.get(p.id) === `aisle-${i}` ? cardFor(`aisle-${i}`, p) : null)} />;
  };

  return (
    <>
      {/* Web: the site header has the search box and the points, so only the title stays, for screen readers. */}
      <PageHeader lead="Reward " accent="Store" phoneTitle="Reward Store" band={false} className="lg:sr-only" phoneActions={phoneActions}>
        <div className="lg:hidden">
          <StoreSearch />
          <BalanceStrip className="mt-4" />
        </div>
      </PageHeader>
      <StoreBar links={links} />

      <Ticker />
      <div className="max-lg:pb-12">
        {error ? (
          <ErrorState error={error} onRetry={refetch} className="container-edge" />
        ) : (
          <>
            <div className="container-edge grid gap-1 pt-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5 lg:pt-6">
              <div className="min-w-0">
                <StoreBanners banners={home?.banners} />
              </div>
              <div className="lg:h-[420px]">
                <SideBanners daily={home?.daily} />
              </div>
            </div>

            {/* Categories */}
            <section className="container-edge pt-9 lg:pt-3">
              <SubHeader title="Shop by category" action={<ArrowLink href="/store/categories">See all</ArrowLink>} />
              <div className="no-scrollbar -mx-4 grid snap-x auto-cols-[108px] grid-flow-col grid-rows-2 scroll-px-4 gap-x-3 gap-y-4 overflow-x-auto px-4 pb-1 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-9 lg:grid-rows-none lg:gap-x-4 lg:overflow-visible lg:px-0">
                {(home?.categories ?? Array.from({ length: 9 }, () => null)).map((c, i) =>
                  c ? (
                    <div key={c.id} className="min-w-0 snap-start">
                      <Link href={c.href} transitionTypes={['nav-forward']} className="group block text-center">
                        <span className="block overflow-hidden rounded-lg border border-line shadow-card transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-raised">
                          <StoreImage src={c.image.src} alt="" fit={c.image.fit} inset="sm" sizes="(min-width:1024px) 160px, 104px" className="transition duration-500 group-hover:scale-[1.04]" />
                        </span>
                        <span className="mt-2.5 line-clamp-2 text-[13px] font-bold leading-tight text-ink lg:text-[14px]">{c.name}</span>
                      </Link>
                    </div>
                  ) : (
                    <div key={i} className="min-w-0">
                      <Skeleton className="aspect-square w-full rounded-lg" />
                      <Skeleton className="mx-auto mt-3 h-3.5 w-2/3" />
                    </div>
                  ),
                )}
              </div>
            </section>

            <AffordableShelf balance={balance} exclude={first} className="container-edge pt-8 lg:pt-12" />
            {!!home?.weekly.items.length && (
              <section className="container-edge pt-8 lg:pt-12">
                <SubHeader title="More for your points this week" />
                <Rail itemClassName={RAIL}>{home.weekly.items.map((p) => cardFor('week', p))}</Rail>
              </section>
            )}
            <div className="container-edge pt-6 lg:pt-8">
              <OfferStrip />
            </div>

            <PointsShops />
            <BannerWall tiles={home?.tiles} />
            <TopTen items={bestsellers?.items} card={(p) => cardFor('top', p)} />
            {aisle(0)}
            {aisle(1)}

            {/* Bigger than the balance: this is where points + cash earns its keep */}
            <Section className="!pb-0">
              <SectionHeader lead="Big wishes, " accent="points + cash" size="h2" action={{ href: big?.href ?? '/store/c/all?min=50000', label: 'See all' }} />
              <Rail itemClassName={RAIL}>{big ? once('big', big.items).slice(0, 10) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
            </Section>

            <div className="pt-10 lg:pt-12">
              <IdeaCards categories={home?.categories} />
            </div>

            {aisle(2)}
            {aisle(3)}
            <BrandWall brands={home?.brands} />
            {aisle(4)}
            {aisle(5)}
            {aisle(6)}
            {aisle(7)}

            <div className="container-edge pt-10 lg:pt-12">
              <WideBanners />
            </div>

            {/* New in */}
            <Section>
              <SectionHeader lead="New in " accent="the store" action={{ href: fresh?.href ?? '/store/c/all?sort=new', label: 'See all' }} size="h2" />
              <Rail itemClassName={RAIL}>{fresh ? once('new', fresh.items) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
            </Section>

            <RecentlyViewed className="container-edge pb-12" />
          </>
        )}
      </div>
      <CartFloat aboveTabBar />
    </>
  );
}

/** Phone only: the search box and a few words to try. */
function StoreSearch() {
  const router = useRouter();
  return (
    <div className="mt-5 min-w-0">
      <StoreSearchBox size="lg" />
      <div className="no-scrollbar -mx-4 -mb-1.5 mt-1.5 flex items-center gap-2 overflow-x-auto px-4 py-1.5 [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
        <span className="shrink-0 t-caption text-ink-3">Try:</span>
        {IDEAS.map((t) => (
          <button key={t} type="button" onClick={() => router.push(`/store/c/all?q=${encodeURIComponent(t)}`, { transitionTypes: ['nav-forward'] } as never)} className="relative tap h-8 shrink-0 rounded-full bg-white px-3 text-[13px] font-semibold text-ink-2 ring-1 ring-inset ring-line transition hover:text-burgundy hover:ring-line-strong">
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function BalanceStrip({ className }: { className?: string }) {
  const { data: w } = useLiveWallet();
  return (
    <Link href="/points" className={cn('flex items-center gap-3 rounded-lg bg-blush px-4 py-3 ring-1 ring-inset ring-blush-strong', className)}>
      <Coin size={28} />
      <span className="min-w-0 flex-1">
        <span className="block t-stat-s text-ink">{w ? <AnimatedNumber value={w.points} suffix=" pts" /> : '—'}</span>
        <span className="block t-caption text-ink-2">Worth {w ? fmtINR(w.worthInr) : '—'}</span>
      </span>
      <ArrowRight className="size-5 text-burgundy" />
    </Link>
  );
}

export function StoreHomeSkeleton() {
  return (
    <>
      <div className="container-edge pt-6 lg:hidden">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-14 w-full rounded-full" />
      </div>
      <StoreNavFallback />
      <div className="container-edge max-lg:pt-10 lg:pt-16">
        <div className="hidden gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-[420px] w-full rounded-lg" />
          <Skeleton className="h-[420px] w-full rounded-lg" />
        </div>
        <div className="grid grid-cols-3 gap-3 lg:mt-10 lg:grid-cols-10 lg:gap-4">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-lg" />
          ))}
        </div>
      </div>
    </>
  );
}
