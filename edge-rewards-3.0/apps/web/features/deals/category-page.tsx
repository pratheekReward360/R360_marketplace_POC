'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { ArrowUpDown, SearchX } from 'lucide-react';
import { use, useEffect, useRef, useState } from 'react';
import { deals } from '@edge/api';
import { useApi } from '@/lib/api';
import { Button, Card, Chip, ChipRow, EmptyState, ErrorState, PageHeader, RadioCards, Segmented, Sheet, Skeleton } from '@/components/ui';
import { CATEGORY_ICON, CATEGORY_TITLE, DealGrid, DealTile, DealTileSkeleton, isCategory } from './kit';

const SORTS = ['best', 'ending', 'new'] as const;
const MODES = ['all', 'online', 'instore'] as const;
const SORT_LABEL: Record<(typeof SORTS)[number], string> = { best: 'Best value', ending: 'Ending soon', new: 'New' };
const SORT_SUB: Record<(typeof SORTS)[number], string> = { best: 'Highest cashback, points or discount first', ending: 'Deals that end soonest first', new: 'Newest deals first' };

export function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  if (!isCategory(category))
    return (
      <>
        <PageHeader back={{ href: '/deals', label: 'Grab Deals' }} eyebrow="Grab Deals" lead="Deals " accent="not found" />
        <div className="container-edge pb-12">
          <Card>
            <EmptyState icon={<SearchX />} title="We don't have that category" body="Try Fashion, Electronics or Travel, or browse every deal." action={<Button href="/deals">Browse all deals</Button>} />
          </Card>
        </div>
      </>
    );
  return <CategoryView category={category} />;
}

function CategoryView({ category }: { category: deals.DealCategoryId }) {
  const router = useRouter();
  const [sort, setSort] = useQueryState('sort', parseAsStringLiteral(SORTS).withDefault('best'));
  const [mode, setMode] = useQueryState('mode', parseAsStringLiteral(MODES).withDefault('all'));
  const { data, isPending, error, refetch } = useApi(deals.listDeals, { query: { category, sort, mode: mode === 'all' ? undefined : mode, limit: 50 } });
  const title = CATEGORY_TITLE[category];
  const [sortOpen, setSortOpen] = useState(false);
  // Phone: bring the selected category chip into view (it can start off-screen in the scrolling row).
  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = chipsRef.current?.firstElementChild as HTMLElement | null;
    const on = row?.querySelector<HTMLElement>('button[aria-pressed="true"]');
    if (row && on && row.scrollWidth > row.clientWidth) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
  }, [category]);
  const count = data?.total;

  return (
    <>
      <PageHeader
        back={{ href: '/deals', label: 'Grab Deals' }}
        eyebrow="Grab Deals"
        lead={`${title} `}
        accent="deals"
        phoneTitle={`${title} deals`}
        sub={data?.category ? `${data.category.blurb} ${data.category.count} offers with Axis\u00a0Bank\u00a0cards.` : <Skeleton className="mt-1 h-5 w-72" />}
      />
      <div className="container-edge pb-12 lg:pb-16">
        <div ref={chipsRef}>
        <ChipRow className="lg:gap-1.5">
          {(Object.keys(CATEGORY_TITLE) as deals.DealCategoryId[]).map((c) => {
            const I = CATEGORY_ICON[c];
            return (
              <Chip key={c} selected={c === category} icon={<I className="size-4" aria-hidden />} onClick={() => c !== category && router.replace(`/deals/c/${c}`, { scroll: false })}>
                {CATEGORY_TITLE[c]}
              </Chip>
            );
          })}
        </ChipRow>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 max-xs:gap-2 lg:mt-5 lg:border-t lg:border-line lg:pt-5">
          <Segmented
            size="sm"
            value={mode}
            onChange={(v) => setMode(v === 'all' ? null : v)}
            options={[
              { value: 'all', label: 'All' },
              { value: 'online', label: 'Online' },
              { value: 'instore', label: 'In store' },
            ]}
            className="[&_button]:whitespace-nowrap"
          />
          <div className="hidden items-center gap-3 lg:flex">
            <span className="t-body-s font-semibold text-ink-3">Sort</span>
            <Segmented size="sm" value={sort} onChange={(v) => setSort(v === 'best' ? null : v)} options={SORTS.map((s) => ({ value: s, label: SORT_LABEL[s] }))} className="[&_button]:whitespace-nowrap [&_button]:px-3" />
          </div>
          <button
            type="button"
            onClick={() => setSortOpen(true)}
            className="tap-target inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[14px] font-semibold text-ink-2 ring-1 ring-inset ring-line lg:hidden"
          >
            <ArrowUpDown className="size-4" aria-hidden /> {SORT_LABEL[sort]}
          </button>
        </div>

        <p className="mt-4 t-body-s text-ink-3 lg:mt-5" aria-live="polite">
          {isPending ? '\u00a0' : `${count} ${count === 1 ? 'deal' : 'deals'}${mode !== 'all' ? (mode === 'online' ? ' online' : ' in store') : ''} · sorted by ${SORT_LABEL[sort].toLowerCase()}`}
        </p>

        <Sheet open={sortOpen} onOpenChange={setSortOpen} title="Sort deals">
          <RadioCards
            value={sort}
            onChange={(v) => (setSort(v === 'best' ? null : v), setSortOpen(false))}
            options={SORTS.map((s) => ({ value: s, label: SORT_LABEL[s], sub: SORT_SUB[s] }))}
          />
        </Sheet>

        <div className="mt-3">
          {error ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : isPending ? (
            <DealGrid>
              {Array.from({ length: 6 }, (_, i) => (
                <DealTileSkeleton key={i} />
              ))}
            </DealGrid>
          ) : data.items.length ? (
            <DealGrid>
              {data.items.map((d, i) => (
                <motion.div key={`${d.id}-${sort}-${mode}`} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 9) * 0.035 }}>
                  <DealTile deal={d} />
                </motion.div>
              ))}
            </DealGrid>
          ) : (
            <Card>
              <EmptyState
                icon={<SearchX />}
                title={mode === 'instore' ? `No in-store ${title.toLowerCase()} deals right now` : `No online ${title.toLowerCase()} deals right now`}
                body="New deals land every week. Try all deals in this category."
                action={
                  <Button variant="secondary" onClick={() => setMode(null)}>
                    Show all {title.toLowerCase()} deals
                  </Button>
                }
              />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export function CategorySkeleton() {
  return (
    <div className="container-edge pb-12 pt-16 lg:pt-10">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-10 w-64" />
      <Skeleton className="mt-3 h-5 w-80" />
      <DealGrid className="mt-8">
        {Array.from({ length: 6 }, (_, i) => (
          <DealTileSkeleton key={i} />
        ))}
      </DealGrid>
    </div>
  );
}
