'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowDownUp, Loader2, SearchX, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { parseAsArrayOf, parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { use, useEffect, useRef, useState } from 'react';
import { store } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useApiPages } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Chip, EmptyState, ErrorState, FilterRow, PageHeader, Segmented, Sheet, Skeleton } from '@/components/ui';
import { countFilters, EMPTY_FILTERS, Filters, RANGES, type FilterValue } from './filters';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, useStorePhoneActions } from './ui';

type ProductSort = store.ProductSort;
const SORTS = ['popular', 'points_asc', 'points_desc', 'new'] as const;
const SORT_LABEL: Record<ProductSort, string> = { popular: 'Popular', points_asc: 'Points: low to high', points_desc: 'Points: high to low', new: 'Newest' };
const SORT_SHORT: Record<ProductSort, string> = { popular: 'Popular', points_asc: 'Low to high', points_desc: 'High to low', new: 'Newest' };
const CATEGORY_NAMES: Record<string, string> = {
  electronics: 'Electronics',
  'home-kitchen': 'Home & kitchen',
  fashion: 'Fashion',
  'beauty-wellness': 'Beauty & wellness',
  'travel-gear': 'Travel gear',
  kids: 'Kids',
};
const PAGE = 12;

const parsers = {
  q: parseAsString,
  sort: parseAsStringLiteral(SORTS).withDefault('popular'),
  brands: parseAsArrayOf(parseAsString, ',').withDefault([]),
  min: parseAsInteger,
  max: parseAsInteger,
  days: parseAsInteger,
  fits: parseAsBoolean.withDefault(false),
  collection: parseAsStringLiteral(['bestsellers', 'under-10k', 'new'] as const),
};

export function StoreListing({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  const router = useRouter();
  const [f, setF] = useQueryStates(parsers, { history: 'replace', scroll: false });
  const { data: w } = useLiveWallet();
  const balance = w?.points;
  const wl = useWishlist();
  const cart = useAddToCart();
  const [sheet, setSheet] = useState<'filters' | 'sort' | null>(null);
  const phoneActions = useStorePhoneActions();

  useEffect(() => {
    if (category === 'gift-cards') router.replace('/vouchers');
  }, [category, router]);

  const filters: FilterValue = { brands: f.brands, min: f.min, max: f.max, days: f.days, fits: f.fits };
  const query = toQuery(category, f.q, f.sort, filters, f.collection, balance);
  const waitForBalance = f.fits && balance === undefined;
  const pages = useApiPages(store.listProducts, { query: { ...query, limit: PAGE } });
  const first = pages.data?.pages[0];
  const items = pages.data?.pages.flatMap((p) => p.items) ?? [];
  const total = first?.total ?? 0;
  const active = countFilters(filters);

  // Infinite scroll: load the next page when the sentinel comes near.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && pages.hasNextPage && !pages.isFetchingNextPage && pages.fetchNextPage(), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [pages.hasNextPage, pages.isFetchingNextPage, pages.fetchNextPage, items.length]);

  const setFilters = (v: FilterValue) => setF({ brands: v.brands, min: v.min, max: v.max, days: v.days, fits: v.fits });
  const clearAll = () => setF({ brands: [], min: null, max: null, days: null, fits: false });

  const name = category === 'all' ? null : CATEGORY_NAMES[category];
  const unknown = category !== 'all' && !name && category !== 'gift-cards';
  const title = f.q ? { lead: 'Results for ', accent: `“${f.q}”` } : name ? { lead: 'Shop ', accent: name.toLowerCase() } : f.collection === 'bestsellers' ? { lead: 'Our ', accent: 'bestsellers' } : f.collection === 'new' || f.sort === 'new' ? { lead: 'New in ', accent: 'the store' } : f.fits ? { lead: 'Fits your ', accent: 'balance' } : { lead: 'All ', accent: 'products' };
  const sub = pages.isPending || waitForBalance ? ' ' : `${fmtNum(total)} product${total === 1 ? '' : 's'}${f.fits && balance !== undefined ? ` within your ${fmtNum(balance)} points` : ' · free delivery on every order'}`;

  if (unknown) {
    return (
      <>
        <PageHeader back={{ href: '/store', label: 'Store' }} eyebrow="Reward Store" lead="Category " accent="not found" />
        <EmptyState icon={<SearchX />} title="We couldn’t find that category" body="It may have moved. Browse the store instead." action={<Button href="/store">Go to the store</Button>} />
      </>
    );
  }

  const chipBar = (
    <div className="sticky top-14 z-30 -mx-4 border-b border-line bg-canvas/95 backdrop-blur-md lg:hidden">
      <div className="relative">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5 pr-8 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
          <Chip selected={active > 0} onClick={() => setSheet('filters')} icon={<SlidersHorizontal className="size-4" />} count={active || undefined}>
            Filters
          </Chip>
          <Chip onClick={() => setSheet('sort')} icon={<ArrowDownUp className="size-4" />}>
            {SORT_SHORT[f.sort]}
          </Chip>
          <Chip selected={f.fits} onClick={() => setF({ fits: !f.fits })} icon={<Wallet className="size-4" />}>
            Fits my balance
          </Chip>
          {(first?.facets.brands ?? []).slice(0, 6).map((b) => {
            const on = f.brands.includes(b.name);
            return (
              <Chip key={b.name} selected={on} onClick={() => setF({ brands: on ? f.brands.filter((x) => x !== b.name) : [...f.brands, b.name] })}>
                {b.name}
              </Chip>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} eyebrow="Reward Store" lead={title.lead} accent={title.accent} sub={sub} phoneTitle={name ?? (f.q ? `“${f.q}”` : 'Reward Store')} band phoneActions={phoneActions} />

      <div className="container-edge pb-28 lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-10 lg:pb-16 lg:pt-8">
        <aside className="max-lg:hidden">
          <div className="pb-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="t-h4 text-ink">Filters</p>
              {active > 0 && (
                <button type="button" onClick={clearAll} className="tap-target text-[14px] font-bold text-burgundy">
                  Clear all
                </button>
              )}
            </div>
            <Filters value={filters} onChange={setFilters} facets={first?.facets} balance={balance} />
          </div>
        </aside>

        <div className="min-w-0">
          {chipBar}

          {/* Web toolbar: count, active filters, sort */}
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <ActiveChips f={filters} onChange={setFilters} />
            </div>
            <Segmented size="sm" value={f.sort} onChange={(sort) => setF({ sort })} options={SORTS.map((s) => ({ value: s, label: <span className="whitespace-nowrap">{SORT_SHORT[s]}</span> }))} className="shrink-0" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2 lg:hidden">
            <ActiveChips f={filters} onChange={setFilters} />
          </div>

          {pages.error ? (
            <ErrorState error={pages.error} onRetry={() => pages.refetch()} />
          ) : pages.isPending || waitForBalance ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:gap-5">
              {Array.from({ length: 9 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title={f.q ? `Nothing matches “${f.q}”` : 'No products match these filters'}
              body={f.fits ? 'Nothing here fits your balance yet. Turn off “Fits my balance” and use Points + Pay instead.' : 'Try removing a filter or two.'}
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
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:gap-5">
                {items.map((p, i) => (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i % PAGE, 8) * 0.035 }}>
                    <StoreProductCard p={p} balance={balance} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} sizes="(min-width:1024px) 300px, 46vw" />
                  </motion.div>
                ))}
              </div>
              <div ref={sentinel} className="h-px" />
              <div className="flex justify-center py-8">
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
        </div>
      </div>

      <FilterSheet open={sheet === 'filters'} onClose={() => setSheet(null)} category={category} q={f.q} sort={f.sort} collection={f.collection} value={filters} balance={balance} facets={first?.facets} onApply={setFilters} />
      <Sheet open={sheet === 'sort'} onOpenChange={(v) => !v && setSheet(null)} title="Sort by" size="sm">
        <div role="radiogroup" aria-label="Sort by" className="divide-y divide-line">
          {SORTS.map((s) => (
            <FilterRow
              key={s}
              mode="single"
              selected={f.sort === s}
              onToggle={() => {
                setF({ sort: s });
                setSheet(null);
              }}
            >
              {SORT_LABEL[s]}
            </FilterRow>
          ))}
        </div>
      </Sheet>
      <CartFloat />
    </>
  );
}

function toQuery(category: string, q: string | null, sort: ProductSort, f: FilterValue, collection: 'bestsellers' | 'under-10k' | 'new' | null, balance: number | undefined) {
  const max = f.fits && balance !== undefined ? Math.min(f.max ?? Infinity, balance) : f.max;
  return {
    category: category === 'all' ? undefined : category,
    q: q || undefined,
    sort,
    brands: f.brands.length ? f.brands.join(',') : undefined,
    minPoints: f.min ?? undefined,
    maxPoints: max === null || max === Infinity ? undefined : max,
    maxDeliveryDays: f.days ?? undefined,
    collection: collection ?? undefined,
  };
}

function ActiveChips({ f, onChange }: { f: FilterValue; onChange: (v: FilterValue) => void }) {
  const range = RANGES.find((r) => r.min === f.min && r.max === f.max);
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (f.fits) chips.push({ key: 'fits', label: 'Fits my balance', clear: () => onChange({ ...f, fits: false }) });
  if (f.min !== null || f.max !== null) chips.push({ key: 'pts', label: range?.label ?? `${f.min !== null ? fmtNum(f.min) : '0'} – ${f.max !== null ? fmtNum(f.max) : 'any'} pts`, clear: () => onChange({ ...f, min: null, max: null }) });
  if (f.days !== null) chips.push({ key: 'days', label: `In ${f.days} days`, clear: () => onChange({ ...f, days: null }) });
  f.brands.forEach((b) => chips.push({ key: `b-${b}`, label: b, clear: () => onChange({ ...f, brands: f.brands.filter((x) => x !== b) }) }));
  if (!chips.length) return null;
  return (
    <>
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={c.clear} className="tap-target inline-flex h-8 items-center gap-1.5 rounded-full bg-blush pl-3 pr-2 text-[13px] font-bold text-burgundy ring-1 ring-inset ring-blush-strong transition hover:bg-blush-strong" aria-label={`Remove filter ${c.label}`}>
          {c.label} <X className="size-3.5" />
        </button>
      ))}
    </>
  );
}

/** Phone: the full filter set as a draft, with a live product count on the apply button. */
function FilterSheet({ open, onClose, category, q, sort, collection, value, balance, facets, onApply }: { open: boolean; onClose: () => void; category: string; q: string | null; sort: ProductSort; collection: 'bestsellers' | 'under-10k' | 'new' | null; value: FilterValue; balance?: number; facets?: store.ProductFacets; onApply: (v: FilterValue) => void }) {
  const [draft, setDraft] = useState<FilterValue>(value);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  const live = useApi(store.listProducts, { query: { ...toQuery(category, q, sort, draft, collection, balance), limit: 1 } }, { enabled: open, placeholderData: (prev) => prev });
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
      <Filters value={draft} onChange={setDraft} facets={live.data?.facets ?? facets} balance={balance} />
    </Sheet>
  );
}

export function ListingSkeleton() {
  return (
    <div className="container-edge pt-4 lg:pt-10">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-10 w-72" />
      <Skeleton className="mt-3 h-4 w-48" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:ml-[296px] lg:gap-5">
        {Array.from({ length: 6 }, (_, i) => (
          <ProductCardSkeleton key={i} className={cn(i > 3 && 'max-lg:hidden')} />
        ))}
      </div>
    </div>
  );
}
