'use client';

import Link from 'next/link';
import { use } from 'react';
import { SearchX, Store } from 'lucide-react';
import { parseAsStringLiteral, useQueryStates } from 'nuqs';
import { isApiError, vouchers } from '@edge/api';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton } from '@/components/ui';
import { CategoryIcon } from './art';
import { BrandFilters, BrandGrid, BrandGridSkeleton } from './brand-grid';

const MODES = ['all', 'online', 'instore'] as const;
const SORTS = ['popular', 'points', 'name'] as const;

export function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  const [f, setF] = useQueryStates({ mode: parseAsStringLiteral(MODES).withDefault('all'), sort: parseAsStringLiteral(SORTS).withDefault('popular') }, { history: 'replace' });
  const list = useApi(vouchers.listBrands, { query: { category, mode: f.mode === 'all' ? undefined : f.mode, sort: f.sort } }, { placeholderData: (p) => p });
  const home = useApi(vouchers.getHome);
  // Short categories (Fuel, Wellness…) continue with popular brands from elsewhere, so the page never ends in blank space.
  const short = !!list.data && list.data.items.length > 0 && list.data.items.length < 5;
  const popular = useApi(vouchers.listBrands, { query: { sort: 'popular', limit: 12 } }, { enabled: short });
  const more = (popular.data?.items ?? []).filter((b) => !b.categories.includes(category)).slice(0, 5);
  const cat = list.data?.category ?? home.data?.categories.find((c) => c.id === category);

  if (list.error && isApiError(list.error) && list.error.status === 404)
    return (
      <>
        <PageHeader back={{ href: '/vouchers', label: 'Vouchers' }} eyebrow="Gift cards & vouchers" lead="Gift " accent="cards" />
        <EmptyState icon={<SearchX />} title="We couldn’t find that category" body="Browse every brand instead." action={<Button href="/vouchers">All vouchers</Button>} />
      </>
    );

  return (
    <>
      <PageHeader
        back={{ href: '/vouchers', label: 'Vouchers' }}
        eyebrow="Gift cards & vouchers"
        lead={cat ? `${cat.title} ` : ''}
        accent="gift cards"
        phoneTitle={cat ? `${cat.title} gift cards` : 'Gift cards'}
        sub={cat ? `${cat.count} brand${cat.count === 1 ? '' : 's'} · instant delivery` : ' '}
      >
        <nav aria-label="Categories" className="no-scrollbar -mx-4 -mb-1 mt-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:mb-0 lg:mt-6 lg:flex-wrap lg:px-0 lg:py-0 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
          {(home.data?.categories ?? []).map((c) => {
            const on = c.id === category;
            return (
              <Link
                key={c.id}
                href={`/vouchers/c/${c.id}`}
                replace
                aria-current={on ? 'page' : undefined}
                className={cn('tap-target inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition active:scale-[.97]', on ? 'bg-burgundy text-white shadow-cta' : 'bg-white text-ink-2 ring-1 ring-inset ring-line hover:ring-line-strong')}
              >
                <CategoryIcon icon={c.icon} className="size-4" />
                {c.title}
              </Link>
            );
          })}
          {!home.data && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-28 shrink-0 rounded-full" />)}
        </nav>
      </PageHeader>

      <div className="container-edge pb-16">
        <BrandFilters className="mb-5 lg:mb-6" mode={f.mode} onMode={(m) => setF({ mode: m === 'all' ? null : m })} sort={f.sort} onSort={(s) => setF({ sort: s === 'popular' ? null : s })} counts={list.data?.counts} />
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data ? (
          <BrandGridSkeleton count={5} />
        ) : list.data.items.length === 0 ? (
          <EmptyState
            icon={<Store />}
            title={`No ${f.mode === 'online' ? 'online' : 'in-store'} ${cat?.title.toLowerCase() ?? ''} vouchers`}
            body={`${cat?.title ?? 'These'} vouchers here work ${f.mode === 'online' ? 'in-store' : 'online'}. Show them all?`}
            action={<Button variant="secondary" onClick={() => setF({ mode: null })}>Show all</Button>}
          />
        ) : (
          <div className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <BrandGrid brands={list.data.items} />
          </div>
        )}
        {short && (
          <section className="mt-10 border-t border-line pt-8 lg:mt-12 lg:pt-10">
            <SectionHeader size="h2" eyebrow="Keep exploring" lead="Popular in " accent="other categories" action={{ href: '/vouchers', label: 'All brands' }} />
            {more.length ? <BrandGrid brands={more} className="[&>*:nth-child(n+5)]:max-lg:hidden" /> : <BrandGridSkeleton count={5} />}
          </section>
        )}
      </div>
    </>
  );
}

export function CategorySkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-6 h-9 w-full max-w-[720px] rounded-full" />
      <div className="mt-8">
        <BrandGridSkeleton count={5} />
      </div>
    </div>
  );
}
