'use client';

import Link from 'next/link';
import { Loader2, Search, SearchX } from 'lucide-react';
import { parseAsString, useQueryStates } from 'nuqs';
import { store } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApiPages } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { CartFloat, useStorePhoneActions } from './ui';

/** Every brand, A to Z, a page at a time. */
export function BrandsPage() {
  const [f, setF] = useQueryStates({ letter: parseAsString, q: parseAsString.withDefault('') }, { history: 'replace', scroll: false, throttleMs: 200 });
  const pages = useApiPages(store.listBrands, { query: { limit: 60, letter: f.letter ?? undefined, q: f.q.trim() || undefined } });
  const letters = pages.data?.pages[0]?.letters ?? [];
  const items = pages.data?.pages.flatMap((p) => p.items) ?? [];
  const phoneActions = useStorePhoneActions();
  const pill = (on: boolean) => cn('grid h-11 min-w-11 shrink-0 place-items-center rounded-full px-3 lg:h-10 lg:min-w-0 lg:px-0 text-[15px] font-bold transition', on ? 'bg-burgundy text-white' : 'bg-white text-ink-2 ring-1 ring-inset ring-line hover:ring-line-strong');
  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="Brands " accent="A to Z" band phoneActions={phoneActions}>
        <label className="mt-4 flex h-12 max-w-[440px] items-center gap-2.5 rounded-full bg-white px-4 ring-1 ring-inset ring-line-strong transition focus-within:ring-2 focus-within:ring-burgundy">
          <Search className="size-[18px] shrink-0 text-ink-3" />
          <input type="search" value={f.q} onChange={(e) => setF({ q: e.target.value || null, letter: null })} placeholder="Find a brand" aria-label="Find a brand" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3" />
        </label>
      </PageHeader>
      <div className="container-edge pb-28 lg:pb-12 lg:pt-7">
        <div role="group" aria-label="First letter" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-5 lg:mx-0 lg:grid lg:gap-1.5 lg:px-0" style={{ gridTemplateColumns: `repeat(${letters.length + 1}, minmax(0, 1fr))` }}>
          <button type="button" aria-pressed={!f.letter} onClick={() => setF({ letter: null })} className={pill(!f.letter)}>
            All
          </button>
          {letters.map((l) => (
            <button key={l.letter} type="button" aria-pressed={f.letter === l.letter} onClick={() => setF({ letter: l.letter, q: null })} className={pill(f.letter === l.letter)}>
              {l.letter}
            </button>
          ))}
        </div>
        {pages.error ? (
          <ErrorState error={pages.error} onRetry={() => pages.refetch()} />
        ) : pages.isPending ? (
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
            {Array.from({ length: 24 }, (_, i) => (
              <Skeleton key={i} className="h-6 w-3/4" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={<SearchX />} title={f.q ? `No brand called “${f.q}”` : 'No brands here'} action={<Button variant="secondary" onClick={() => setF({ q: null, letter: null })}>See all brands</Button>} />
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-x-6 lg:grid-cols-4">
              {items.map((b) => (
                <li key={b.name} className="border-b border-line">
                  <Link href={b.href} transitionTypes={['nav-forward']} className="flex min-h-12 items-center justify-between gap-3 t-body-s font-semibold text-ink hover:text-burgundy">
                    <span className="min-w-0 truncate">{b.name}</span>
                    <span className="t-num shrink-0 font-normal text-ink-3">{fmtNum(b.count)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {pages.hasNextPage && (
              <div className="flex justify-center pt-8">
                <Button variant="secondary" onClick={() => pages.fetchNextPage()} disabled={pages.isFetchingNextPage}>
                  {pages.isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : 'Show more brands'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      <CartFloat />
    </>
  );
}
