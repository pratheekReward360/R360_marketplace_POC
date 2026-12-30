'use client';

import { useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowDownUp, ChevronRight, Loader2, Scale, SearchX, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { use, useEffect, useRef, useState } from 'react';
import { store } from '@edge/api';
import { fmtNum, inTitle, placeLead } from '@edge/core';
import { useApi, useApiPages, useHydrated } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Chip, EmptyState, ErrorState, FilterRow, LiveStatus, PageHeader, RadioList, Segmented, Sheet, Skeleton } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { countFilters, EMPTY_FILTERS, Filters, RANGES, type FilterValue } from './filters';
import { PAGE, parsers, SORTS, toQuery, type Collection } from './list-query';
import { CategoryMissing } from './category-browser';
import { COMPARED, CompareToggle } from './compare';
import { Crumbs } from './crumbs';
import { nbName } from './text';
import { StoreSearchBox } from './search-box';
import { StoreImage } from './media';
import { OfferStrip } from './storefront';
import { AffordableShelf } from './sections';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, useStorePhoneActions } from './ui';

type ProductSort = store.ProductSort;
const SORT_LABEL: Record<ProductSort, string> = { popular: 'Featured', points_asc: 'Points: low to high', points_desc: 'Points: high to low', new: 'Newest' };
const SORT_SHORT: Record<ProductSort, string> = { popular: 'Featured', points_asc: 'Low to high', points_desc: 'High to low', new: 'Newest' };

/** "Laptops" → "laptops" inside a title; "TV", "VR" and "Wi-Fi" keep their capitals. */

export function StoreListing({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  const searchParams = useSearchParams();
  const [comparing, setComparing] = useState(false);
  const [f, setF] = useQueryStates(parsers, { history: 'replace', scroll: false });
  const { data: w } = useLiveWallet();
  const balance = w?.points;
  const wl = useWishlist();
  const cart = useAddToCart();
  const [sheet, setSheet] = useState<'filters' | 'sort' | null>(null);
  const phoneActions = useStorePhoneActions();

  const filters: FilterValue = { brands: f.brands, min: f.min, max: f.max, days: f.days, fits: f.fits, inStock: f.stock, specs: f.specs };
  const hydrated = useHydrated();
  const query = toQuery(category, f.sub, f.q, f.sort, filters, f.collection, balance);
  const waitForBalance = f.fits && balance === undefined;
  const pages = useApiPages(store.listProducts, { query: { ...query, limit: PAGE } });
  const first = pages.data?.pages[0];
  const items = pages.data?.pages.flatMap((p) => p.items) ?? [];
  const total = first?.total ?? 0;
  const active = countFilters(filters);

  // Infinite scroll: load the next page when the sentinel comes near.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = pages;
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && hasNextPage && !isFetchingNextPage && fetchNextPage(), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, items.length]);

  const stay = { all: f.sub || f.q || category === 'all' ? null : 1 };
  const setFilters = (v: FilterValue) => setF({ ...stay, brands: v.brands, min: v.min, max: v.max, days: v.days, fits: v.fits, stock: v.inStock, specs: v.specs });
  const clearAll = () => setF({ ...stay, brands: [], min: null, max: null, days: null, fits: false, stock: false, specs: [] });

  if (pages.error?.status === 404) return <CategoryMissing />;

  const path = first?.path ?? [];
  const here = path.at(-1);
  /** The same list one step up or down: filters and search words stay. */
  const search = new URLSearchParams(searchParams.toString());
  const to = (id: string | null) => {
    const sp = new URLSearchParams(search);
    if (id && id !== category) sp.set('sub', id);
    else sp.delete('sub');
    sp.delete('all');
    sp.delete('specs'); // other places have other facts
    return `/store/c/${category}${sp.size ? `?${sp}` : ''}`;
  };
  const browsing = !f.q && !f.collection;
  const crumbs = browsing
    ? [{ name: 'Store', href: '/store' }, ...path.map((c) => ({ name: c.name, href: c === here ? undefined : to(c.id) }))]
    : path.length
      ? [{ name: f.q ? 'All results' : 'All offers', href: category === 'all' ? to(null) : `/store/c/all?${(search.delete('sub'), search)}` }, ...path.map((c) => ({ name: c.name, href: c === here ? undefined : to(c.id) }))]
      : [];
  const up = path.at(-2);
  const back = up && browsing ? { href: to(up.id), label: up.name } : { href: '/store', label: 'Store' };

  const title = f.q
    ? { lead: 'Results for ', accent: `“${f.q}”` }
    : f.collection === 'deals'
      ? { lead: 'Offers ', accent: here ? `in ${inTitle(here.name)}` : 'in the store' }
      : here
        ? { lead: placeLead(here.id), accent: nbName(inTitle(here.name)) }
        : category !== 'all'
          ? { lead: 'Shop', accent: undefined } // the name arrives with the products
          : f.brands.length === 1
            ? { lead: 'Shop ', accent: f.brands[0]! }
            : f.collection === 'new' || f.sort === 'new'
              ? { lead: 'New in ', accent: 'the store' }
              : f.fits
                ? { lead: 'Fits your ', accent: 'balance' }
                : { lead: 'All ', accent: 'products' };
  const sub = first ? (first.corrected ? `Showing “${first.corrected}” · ${fmtNum(total)} products` : total ? `${fmtNum(total)} product${total === 1 ? '' : 's'}` : undefined) : '\u00a0'; // the line is there before the count is

  const type = first?.facets.type ?? null;
  const canCompare = type === null || COMPARED.has(type);
  const firstFact = first?.facets.specs[0];
  const columns = 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 wide:grid-cols-5';

  const chipBar = (
    <div className="sticky top-14 z-30 -mx-4 border-b border-line bg-canvas lg:hidden">
      <div className="relative">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5 pr-8 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
          <Chip selected={active > 0} onClick={() => setSheet('filters')} icon={<SlidersHorizontal className="size-4" />} count={active || undefined}>
            Filters
          </Chip>
          <Chip onClick={() => setSheet('sort')} icon={<ArrowDownUp className="size-4" />}>
            {SORT_SHORT[f.sort]}
          </Chip>
          <Chip selected={f.fits} onClick={() => setF({ ...stay, fits: !f.fits })} icon={<Wallet className="size-4" />}>
            Fits my balance
          </Chip>
          {firstFact?.values.slice(0, 4).map((v) => {
            const key = `${firstFact.label}:${v.value}`;
            const on = f.specs.includes(key);
            return (
              <Chip key={key} selected={on} onClick={() => setF({ ...stay, specs: on ? f.specs.filter((x) => x !== key) : [...f.specs, key] })}>
                {v.value === 'All' ? `${firstFact.label}: all` : v.value}
              </Chip>
            );
          })}
          {(first?.facets.brands ?? []).slice(0, firstFact ? 4 : 6).map((b) => {
            const on = f.brands.includes(b.name);
            return (
              <Chip key={b.name} selected={on} onClick={() => setF({ ...stay, brands: on ? f.brands.filter((x) => x !== b.name) : [...f.brands, b.name] })}>
                {b.name}
              </Chip>
            );
          })}
          {canCompare && (
            <Chip selected={comparing} onClick={() => setComparing(!comparing)} icon={<Scale className="size-4" />}>
              Compare
            </Chip>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader back={back} crumbs={crumbs.length > 1 && <Crumbs steps={crumbs} />} lead={title.lead} accent={title.accent} sub={sub} phoneTitle={f.q ? `“${f.q}”` : (here?.name ?? (f.collection === 'deals' ? 'Offers' : 'Reward Store'))} band phoneActions={phoneActions}>
        <StoreSearchBox key={f.q} size="md" initial={f.q ?? ''} className="mt-4 lg:hidden" />
      </PageHeader>

      <div className="container-edge pb-28 lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-8 lg:pb-12 lg:pt-7">
        <aside className="max-lg:hidden">
          <div className="pb-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="t-h4 text-ink">Filters</p>
              {active > 0 && (
                <button type="button" onClick={clearAll} className="text-[14px] font-bold text-burgundy">
                  Clear all
                </button>
              )}
            </div>
            <Filters value={filters} onChange={setFilters} facets={first?.facets} balance={balance} query={query} />
          </div>
        </aside>

        <div className="relative min-w-0">
          <LiveStatus>{first && !pages.isPlaceholderData && !waitForBalance && `${fmtNum(total)} product${total === 1 ? '' : 's'}`}</LiveStatus>
          {chipBar}

          {crumbs.length > 1 && <Crumbs steps={crumbs} className={cn('min-h-11 pt-1 lg:hidden', path.length < 2 && browsing && 'hidden')} />}
          {!!first?.facets.subs.length && <SubTiles subs={first.facets.subs} value={here?.id} to={to} up={up?.id ?? null} />}

          {f.collection === 'deals' && (
            <div className="pb-1 pt-4 lg:pb-7 lg:pt-0">
              <OfferStrip />
            </div>
          )}

          {/* Web toolbar: count, active filters, sort */}
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <ActiveChips f={filters} onChange={setFilters} />
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {canCompare && (
                <Chip selected={comparing} onClick={() => setComparing(!comparing)} icon={<Scale className="size-4" />}>
                  Compare
                </Chip>
              )}
            <Segmented size="sm" value={f.sort} onChange={(sort) => setF({ ...stay, sort })} options={SORTS.map((s) => ({ value: s, label: <span className="whitespace-nowrap">{SORT_SHORT[s]}</span> }))} className="shrink-0" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-2 gap-y-3 lg:hidden">
            <ActiveChips f={filters} onChange={setFilters} />
          </div>

          {pages.error ? (
            <ErrorState error={pages.error} onRetry={() => pages.refetch()} />
          ) : pages.isPending || waitForBalance ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:gap-5 xl:grid-cols-4 wide:grid-cols-5">
              {Array.from({ length: 12 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title={f.q ? `Nothing matches “${f.q}”` : 'No products match these filters'}
              action={
                active > 0 ? (
                  <Button variant="secondary" onClick={clearAll}>
                    Clear filters
                  </Button>
                ) : (
                  <Button href="/store">Browse the store</Button>
                )
              }
            />
          ) : (
            <>
              <div className={cn('mt-4 grid gap-3 lg:mt-0 lg:gap-5', columns)}>
                {items.map((p, i) => (
                  <motion.div key={p.id} initial={hydrated && { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i % PAGE, 8) * 0.035 }}>
                    <StoreProductCard p={p} priority={i < 4} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} sizes="(min-width:1024px) 300px, 46vw" footer={comparing && canCompare && <CompareToggle p={p} className="mx-3.5 lg:mx-4" />} />
                  </motion.div>
                ))}
              </div>
              <div ref={sentinel} className="h-px" />
              <div className="flex justify-center py-8 empty:hidden">
                {pages.isFetchingNextPage ? (
                  <span className="inline-flex items-center gap-2 t-body-s text-ink-3">
                    <Loader2 className="size-4 animate-spin" /> Loading more
                  </span>
                ) : !pages.hasNextPage && items.length > PAGE ? (
                  <span className="t-body-s text-ink-3">You’ve seen all {fmtNum(total)} products</span>
                ) : null}
              </div>
            </>
          )}
          {!!f.q && !pages.isPending && <AffordableShelf narrow balance={balance} exclude={items.map((p) => p.id)} className="mt-6 pb-10" />}
        </div>
      </div>

      <FilterSheet open={sheet === 'filters'} onClose={() => setSheet(null)} category={category} sub={f.sub} q={f.q} sort={f.sort} collection={f.collection} value={filters} balance={balance} facets={first?.facets} onApply={setFilters} />
      <Sheet open={sheet === 'sort'} onOpenChange={(v) => !v && setSheet(null)} title="Sort by" size="sm">
        <RadioList browse aria-label="Sort by" className="divide-y divide-line">
          {SORTS.map((s) => (
            <FilterRow
              key={s}
              mode="single"
              selected={f.sort === s}
              onToggle={() => {
                setF({ ...stay, sort: s });
                setSheet(null);
              }}
            >
              {SORT_LABEL[s]}
            </FilterRow>
          ))}
        </RadioList>
      </Sheet>
      <CartFloat />
    </>
  );
}

/** What is inside this category as small photo tiles. At the lowest level they are its neighbours, and the open one leads back up. */
function SubTiles({ subs, value, to, up }: { subs: store.ProductFacets['subs']; value: string | undefined; to: (id: string | null) => string; up: string | null }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const on = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  // Web: an arrow while there is more to the right.
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const look = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    const ro = new ResizeObserver(look);
    ro.observe(el);
    el.addEventListener('scroll', look, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', look);
    };
  }, [subs.length]);
  return (
    <div className="relative">
    <div ref={strip} className={cn('no-scrollbar relative -mx-4 mb-1 flex items-start gap-3 overflow-x-auto px-4 pb-1 pt-4 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:mb-5 lg:gap-4 lg:px-0.5 lg:pt-0.5', more && 'lg:[mask-image:linear-gradient(to_right,#000_calc(100%-72px),transparent)]')}>
      {subs.map((x) => {
        const on = value === x.id;
        return (
          <QuietLink key={x.id} href={to(on ? up : x.id)} aria-current={on ? 'page' : undefined} className="group w-[84px] shrink-0 text-center lg:w-[104px]">
            <span className={cn('block overflow-hidden rounded-lg transition', on ? 'ring-2 ring-burgundy' : 'ring-1 ring-line group-hover:ring-line-strong')}>
              <StoreImage src={x.image.src} alt="" fit={x.image.fit} inset="sm" sizes="(min-width:1024px) 104px, 84px" />
            </span>
            <span className={cn('mt-2 block text-[12px] font-bold leading-4 lg:text-[13px]', on ? 'text-burgundy' : 'text-ink-2')}>{x.name}</span>
          </QuietLink>
        );
      })}
    </div>
      {more && (
        <button type="button" aria-label="More categories" onClick={() => strip.current?.scrollBy({ left: 420, behavior: 'smooth' })} className="absolute right-0 top-[30px] hidden size-11 place-items-center rounded-full bg-white text-burgundy shadow-card ring-1 ring-inset ring-line transition hover:ring-line-strong lg:grid">
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>
  );
}

function ActiveChips({ f, onChange }: { f: FilterValue; onChange: (v: FilterValue) => void }) {
  const range = RANGES.find((r) => r.min === f.min && r.max === f.max);
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (f.fits) chips.push({ key: 'fits', label: 'Fits my balance', clear: () => onChange({ ...f, fits: false }) });
  if (f.inStock) chips.push({ key: 'stock', label: 'In stock', clear: () => onChange({ ...f, inStock: false }) });
  if (f.min !== null || f.max !== null) chips.push({ key: 'pts', label: range?.label ?? `${f.min !== null ? fmtNum(f.min) : '0'} – ${f.max !== null ? fmtNum(f.max) : 'any'} pts`, clear: () => onChange({ ...f, min: null, max: null }) });
  if (f.days !== null) chips.push({ key: 'days', label: `In ${f.days} days`, clear: () => onChange({ ...f, days: null }) });
  f.brands.forEach((b) => chips.push({ key: `b-${b}`, label: b, clear: () => onChange({ ...f, brands: f.brands.filter((x) => x !== b) }) }));
  f.specs.forEach((x) => chips.push({ key: `s-${x}`, label: x.replace(':', ': '), clear: () => onChange({ ...f, specs: f.specs.filter((y) => y !== x) }) }));
  if (!chips.length) return null;
  return (
    <>
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={c.clear} className="relative max-lg:tap inline-flex h-8 items-center gap-1.5 rounded-full bg-blush pl-3 pr-2 text-[13px] font-bold text-burgundy ring-1 ring-inset ring-blush-strong transition hover:bg-blush-strong" aria-label={`Remove filter ${c.label}`}>
          {c.label} <X className="size-3.5" />
        </button>
      ))}
    </>
  );
}

/** Phone: the full filter set as a draft, with a live product count on the apply button. */
function FilterSheet({ open, onClose, category, sub, q, sort, collection, value, balance, facets, onApply }: { open: boolean; onClose: () => void; category: string; sub: string | null; q: string | null; sort: ProductSort; collection: Collection | null; value: FilterValue; balance?: number; facets?: store.ProductFacets; onApply: (v: FilterValue) => void }) {
  const [draft, setDraft] = useState<FilterValue>(value);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  const live = useApi(store.listProducts, { query: { ...toQuery(category, sub, q, sort, draft, collection, balance), limit: 1 } }, { enabled: open, placeholderData: (prev) => prev });
  const n = live.data?.total;
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Filters"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" size="lg" onClick={() => setDraft(EMPTY_FILTERS)} disabled={!countFilters(draft)}>
            Clear
          </Button>
          <Button
            size="lg"
            full
            className="flex-1"
            disabled={n === 0}
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            {n === undefined ? <Skeleton className="h-4 w-24 bg-white/30" /> : n === 0 ? 'No products match' : `Show ${fmtNum(n)} product${n === 1 ? '' : 's'}`}
          </Button>
        </div>
      }
    >
      <Filters value={draft} onChange={setDraft} facets={live.data?.facets ?? facets} balance={balance} query={toQuery(category, sub, q, sort, draft, collection, balance)} />
    </Sheet>
  );
}

export function ListingSkeleton() {
  return (
    <div className="container-edge pt-4 lg:pt-10">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-10 w-72" />
      <Skeleton className="mt-3 h-4 w-48" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:ml-[288px] lg:gap-5 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <ProductCardSkeleton key={i} className={cn(i > 3 && 'max-lg:hidden')} />
        ))}
      </div>
    </div>
  );
}
