'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import { store } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, AnimatedNumber, Coin, ErrorState, PageHeader, Rail, Section, SectionHeader, Skeleton } from '@/components/ui';
import { PromoCard } from '@/components/commerce/cards';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { StoreImage } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, useStorePhoneActions } from './ui';
import { nbName } from './text';

const POPULAR = ['Headphones', 'Luggage', 'Sneakers', 'Smartwatch', 'Perfume', 'Kids'];
const RAIL = 'basis-[44%] sm:basis-[31%] lg:basis-[calc(20%-16px)]';

export function StoreHome() {
  const { data: home, error, refetch } = useApi(store.getHome);
  const { data: w } = useLiveWallet();
  const balance = w?.points;
  const fits = useApi(store.listProducts, { query: { maxPoints: balance ?? 0, sort: 'points_desc', limit: 10 } }, { enabled: balance !== undefined });
  const wl = useWishlist();
  const cart = useAddToCart();
  const phoneActions = useStorePhoneActions();

  // One shared-element name per product per page: the first card showing a product gets the morph.
  const seen = new Set<string>();
  const card = (p: store.ProductSummary, note?: string) => {
    const morph = !seen.has(p.id);
    seen.add(p.id);
    return (
      <StoreProductCard
        key={p.id}
        p={p}
        balance={balance}
        morph={morph}
        saved={wl.ids.has(p.id)}
        onToggleSave={() => wl.toggle(p)}
        onAdd={() => cart.add({ productId: p.id, name: p.name })}
        adding={cart.pendingId === p.id}
        note={note}
      />
    );
  };

  const best = fits.data?.items.find((p) => p.stock !== 'out_of_stock');
  const collections = home?.collections ?? [];
  const bestsellers = collections.find((c) => c.id === 'bestsellers');
  const under = collections.find((c) => c.id === 'under-10k');
  const fresh = collections.find((c) => c.id === 'new');

  return (
    <>
      <PageHeader
        back={{ href: '/', label: 'Home' }}
        eyebrow="EDGE REWARDS"
        lead="Reward "
        accent="Store"
        phoneTitle="Reward Store"
        sub="Products from brands you love, delivered free. Pay with points, card, or both."
        band
        phoneActions={phoneActions}
      >
        <div className="lg:mt-7 lg:grid lg:grid-cols-[minmax(0,720px)_300px] lg:items-end lg:justify-between lg:gap-10">
          <StoreSearch />
          <BalanceCard className="max-lg:hidden" />
        </div>
        <BalanceStrip className="mt-4 lg:hidden" />
      </PageHeader>

      <div className="max-lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} className="container-edge" />
        ) : (
          <>
            {/* Categories */}
            <section className="container-edge pt-6 lg:pt-10">
              <h2 className="sr-only">Shop by category</h2>
              <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:grid lg:grid-cols-7 lg:gap-5 lg:overflow-visible lg:px-0">
                {(home?.categories ?? Array.from({ length: 7 }, () => null)).map((c, i) =>
                  c ? (
                    <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035 }} className="w-[120px] shrink-0 snap-start lg:w-auto">
                      <Link href={c.href} transitionTypes={['nav-forward']} className="group block text-center">
                        <span className="block overflow-hidden rounded-lg border border-line shadow-card transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-raised">
                          <StoreImage src={c.image.src} alt="" fit={c.image.fit} inset="sm" sizes="(min-width:1024px) 160px, 104px" className="transition duration-500 group-hover:scale-[1.04]" />
                        </span>
                        <span className="mt-2.5 block truncate text-[13px] font-bold leading-tight text-ink lg:t-body">{c.name}</span>
                        <span className="mt-0.5 block t-micro text-ink-3">{c.href.startsWith('/vouchers') ? 'In Vouchers' : `${c.count} products`}</span>
                      </Link>
                    </motion.div>
                  ) : (
                    <div key={i} className="w-[120px] shrink-0 lg:w-auto">
                      <Skeleton className="aspect-square w-full rounded-lg" />
                      <Skeleton className="mx-auto mt-3 h-3.5 w-2/3" />
                    </div>
                  ),
                )}
              </div>
            </section>

            {/* Fits your balance */}
            <Section className="!pb-0 lg:!pt-16">
              <SectionHeader
                lead="Fits your "
                accent="balance"
                sub={balance !== undefined ? `Redeem outright with your ${fmtNum(balance)} points. No card needed.` : 'Redeem outright with the points you have.'}
                action={{ href: '/store/c/all?fits=1&sort=points_desc', label: 'See all' }}
              />
              {best && balance !== undefined && (
                <AhaTip className="mb-5 lg:mb-6" action={{ label: 'Take a look', href: best.href }}>
                  {nbName(`Your points cover the ${best.brand} ${shortName(best.name, best.brand)} outright, with ${fmtNum(balance - best.price.points)} points to spare.`)}
                </AhaTip>
              )}
              {fits.data && fits.data.items.length === 0 ? (
                <AhaTip action={{ label: 'Ways to earn', href: '/points/earn' }}>Nothing fits your balance outright yet. Use Points + Pay on anything, or earn more points this month.</AhaTip>
              ) : (
                <Rail itemClassName={RAIL}>{fits.data ? fits.data.items.map((p) => card(p, 'No card needed')) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
              )}
            </Section>

            {/* Under 10,000 */}
            <Section className="!pb-0 lg:!pt-16">
              <SectionHeader lead="Under " accent="10,000 points" sub={under?.sub} action={{ href: under?.href ?? '/store/c/all?max=10000', label: 'See all' }} size="h2" />
              <Rail itemClassName={RAIL}>{under ? under.items.map((p) => card(p)) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
            </Section>

            {/* Bestsellers grid */}
            <Section className="lg:!pt-16">
              <SectionHeader lead="Bestsellers " accent="this month" sub={bestsellers?.sub} action={{ href: bestsellers?.href ?? '/store/c/all', label: 'See all' }} size="h2" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">{bestsellers ? bestsellers.items.map((p) => card(p)) : Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
            </Section>

            {/* Ways to pay + gift cards */}
            <Section tone="white" className="lg:!py-16">
              <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
                <PromoCard eyebrow="Points + Pay" title="Short on points? Pay the rest by card" body="Slide to choose how much you pay with points. The rest goes on your Axis Bank card." image="/EdgeRewards3.0/assets/photos/1563013544-824ae1b704d3.jpg" href="/store/c/all?sort=points_desc" cta="Shop now" tone="blush" />
                <PromoCard eyebrow="Gift cards" title="Gift cards from 200+ brands" body="Flipkart, Croma, Domino's and more. Delivered instantly by email." image="/EdgeRewards3.0/assets/photos/1602485178449-dc33cff9654b.jpg" href="/vouchers" cta="Explore vouchers" tone="lavender" />
              </div>
            </Section>

            {/* New in */}
            <Section className="lg:!pt-16">
              <SectionHeader lead="New in " accent="the store" sub={fresh?.sub} action={{ href: fresh?.href ?? '/store/c/all?sort=new', label: 'See all' }} size="h2" />
              <Rail itemClassName={RAIL}>{fresh ? fresh.items.map((p) => card(p)) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
            </Section>
          </>
        )}
      </div>
      <CartFloat aboveTabBar />
    </>
  );
}

const shortName = (name: string, brand: string) => {
  const n = name.startsWith(brand) ? name.slice(brand.length).trim() : name;
  return n.split(/ wireless| with| in a| for| —|,/i)[0]!.trim();
};

function StoreSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const go = (term: string) => term.trim() && router.push(`/store/c/all?q=${encodeURIComponent(term.trim())}`, { transitionTypes: ['nav-forward'] } as never);
  return (
    <div className="mt-5 min-w-0 lg:mt-0">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
      >
        <label className="flex h-14 items-center gap-3 rounded-full bg-white px-5 shadow-card ring-1 ring-inset ring-line-strong transition focus-within:ring-2 focus-within:ring-burgundy">
          <Search className="size-5 shrink-0 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the Reward Store" aria-label="Search the Reward Store" enterKeyHint="search" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3" />
          <button type="submit" className={cn('shrink-0 rounded-full bg-cta px-4 py-2 text-[14px] font-bold text-white transition hover:bg-burgundy', !q.trim() && 'max-lg:hidden')}>
            Search
          </button>
        </label>
      </form>
      <div className="no-scrollbar -mx-4 -mb-1.5 mt-1.5 flex items-center gap-2 overflow-x-auto px-4 py-1.5 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:px-0">
        <span className="shrink-0 t-caption text-ink-3">Popular:</span>
        {POPULAR.map((t) => (
          <button key={t} type="button" onClick={() => go(t)} className="tap-target h-8 shrink-0 rounded-full bg-white px-3 text-[13px] font-semibold text-ink-2 ring-1 ring-inset ring-line transition hover:text-burgundy hover:ring-line-strong">
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function BalanceCard({ className }: { className?: string }) {
  const { data: w } = useLiveWallet();
  return (
    <Link href="/points" className={cn('block w-[300px] rounded-lg bg-blush px-5 py-4 ring-1 ring-inset ring-blush-strong transition hover:bg-blush-strong', className)}>
      <p className="t-eyebrow text-burgundy">Your balance</p>
      <div className="mt-1.5 flex items-center gap-2 t-stat-l text-ink">
        <Coin size={30} />
        {w ? <AnimatedNumber value={w.points} /> : <Skeleton className="h-8 w-32" />}
        <span className="t-body font-semibold text-ink-3">pts</span>
      </div>
      <p className="mt-2 t-caption text-ink-2">
        Worth {w ? fmtINR(w.worthInr) : '—'}
        {w?.expiring && (
          <>
            {' · '}
            <span className="font-semibold text-warning">
              {fmtNum(w.expiring.points)} expire {fmtDayMonth(w.expiring.on)}
            </span>
          </>
        )}
      </p>
    </Link>
  );
}

function BalanceStrip({ className }: { className?: string }) {
  const { data: w } = useLiveWallet();
  return (
    <Link href="/points" className={cn('flex items-center gap-3 rounded-lg bg-blush px-4 py-3 ring-1 ring-inset ring-blush-strong', className)}>
      <Coin size={28} />
      <span className="min-w-0 flex-1">
        <span className="block t-stat-s text-ink">{w ? <AnimatedNumber value={w.points} suffix=" pts" /> : '—'}</span>
        <span className="block t-caption text-ink-2">Your balance · worth {w ? fmtINR(w.worthInr) : '—'}</span>
      </span>
      <ArrowRight className="size-5 text-burgundy" />
    </Link>
  );
}

export function StoreHomeSkeleton() {
  return (
    <div className="container-edge pt-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-6 h-14 w-full max-w-[720px] rounded-full" />
      <div className="mt-10 grid grid-cols-3 gap-3 lg:grid-cols-7 lg:gap-5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="aspect-square w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

