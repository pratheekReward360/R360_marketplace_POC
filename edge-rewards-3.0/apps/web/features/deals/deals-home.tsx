'use client';

/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Heart, ReceiptIndianRupee as Receipt, Search, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { deals } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/media';
import { AhaTip, Button, Card, Chip, ChipRow, EmptyState, ErrorState, ListRow, PageHeader, Rail, Skeleton } from '@/components/ui';
import { BrandBubble } from '@/components/commerce/cards';
import { DealHero } from './hero';
import { CATEGORY_ICON, DealGrid, DealTile, DealTileSkeleton, SubHeader, nb, useMounted } from './kit';

const SUB = nb('Shop with your Axis Bank Credit or Debit Card. Get cashback or 5X EDGE REWARD Points on top of the sale price.');
const SUB_PHONE = 'Cashback or 5X points with your Axis Bank card.';

export function DealsHome() {
  const { data, error, refetch } = useApi(deals.getHome);
  const desktop = useIsDesktop();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <PageHeader
        eyebrow={<img src="/EdgeRewards3.0/assets/brand/open_grab_deals.svg" alt="open Grab Deals" className="h-6 w-auto lg:h-7" />}
        lead="Dil Se "
        accent="Deals"
        sub={
          <>
            <span className="block lg:hidden">{SUB_PHONE}</span>
            <span className="block max-w-[640px] max-lg:hidden">{SUB}</span>
          </>
        }
        phoneTitle="Grab Deals"
        actions={<HeaderActions saved={data?.savedCount} inProgress={data?.tracker.inProgress} />}
        phoneActions={[
          {
            label: `Saved deals${data?.savedCount ? `, ${data.savedCount}` : ''}`,
            href: '/deals/saved',
            icon: <CountIcon icon={<Heart aria-hidden />} count={data?.savedCount} />,
          },
          {
            label: `Deal tracker${data?.tracker.inProgress ? `, ${data.tracker.inProgress} in progress` : ''}`,
            href: '/deals/tracker',
            icon: <CountIcon icon={<Receipt aria-hidden />} count={data?.tracker.inProgress} />,
          },
        ]}
      />
      <div className="container-edge pb-10 lg:pb-16">
        <FilterBar categories={data?.categories} q={q} setQ={setQ} />

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : debounced ? (
          <SearchResults q={debounced} onClear={() => setQ('')} />
        ) : (
          <>
            <div className="mt-5 lg:mt-6">
              <DealHero promos={data?.promos} />
            </div>

            <section className="mt-10 lg:mt-14">
              <SubHeader title="Shop by brand" sub="Tap a brand to see its offer" />
              <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:justify-between lg:gap-0 lg:px-0">
                {data
                  ? data.brands.map((b) => <BrandBubble key={b.id} {...b} />)
                  : Array.from({ length: 8 }, (_, i) => (
                      <div key={i} className="flex w-[92px] shrink-0 flex-col items-center lg:w-[120px]">
                        <Skeleton className="size-[76px] rounded-full lg:size-[96px]" />
                        <Skeleton className="mt-2 h-3 w-14" />
                      </div>
                    ))}
              </div>
            </section>

            <section className="mt-10 lg:mt-14">
              <SubHeader title="Top deals" sub="Most picked by Axis Bank card holders this week" />
              <DealGrid>
                {data
                  ? data.top.map((d, i) => (
                      <motion.div key={d.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} className={cn(i >= 6 && 'max-lg:hidden')}>
                        <DealTile deal={d} />
                      </motion.div>
                    ))
                  : Array.from({ length: 6 }, (_, i) => <DealTileSkeleton key={i} />)}
              </DealGrid>
            </section>

            <section className="mt-6 grid gap-3 lg:mt-8 lg:grid-cols-2 lg:gap-5">
              <Card className="overflow-hidden">
                <ListRow
                  href="/deals/saved"
                  leading={
                    <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
                      <Heart className="size-5" aria-hidden />
                    </span>
                  }
                  title="Saved deals"
                  sub={data ? (data.savedCount ? `${data.savedCount} saved · reminders on` : 'Tap the heart on a deal to keep it') : 'Loading…'}
                  chevron
                  className="min-h-[76px]"
                />
              </Card>
              <Card className="overflow-hidden">
                <ListRow
                  href="/deals/tracker"
                  leading={
                    <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
                      <Receipt className="size-5" aria-hidden />
                    </span>
                  }
                  title="Deal tracker"
                  sub={data ? trackerLine(data.tracker) : 'Loading…'}
                  chevron
                  className="min-h-[76px]"
                />
              </Card>
            </section>

            <section className="mt-10 lg:mt-14">
              <SubHeader title="In-store offers" sub="Pay with your Axis Bank card at 4,000+ partner stores" />
              {data ? (
                desktop ? (
                  <DealGrid className="lg:grid-cols-4">
                    {data.instore.map((d) => (
                      <DealTile key={d.id} deal={d} sizes="300px" />
                    ))}
                  </DealGrid>
                ) : (
                  <Rail arrows={false} itemClassName="basis-[62%] sm:basis-[40%]">
                    {data.instore.map((d) => (
                      <DealTile key={d.id} deal={d} sizes="62vw" />
                    ))}
                  </Rail>
                )
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
                  {Array.from({ length: 4 }, (_, i) => (
                    <DealTileSkeleton key={i} className={cn(i >= 2 && 'max-lg:hidden')} />
                  ))}
                </div>
              )}
            </section>

            <SavedThisYear />
          </>
        )}
      </div>
    </>
  );
}

const trackerLine = (t: { inProgress: number; pendingInr: number; pendingPoints: number }) => {
  if (!t.inProgress) return 'Nothing on the way right now';
  const parts = [t.pendingInr ? fmtINR(t.pendingInr) : '', t.pendingPoints ? `${fmtNum(t.pendingPoints)} pts` : ''].filter(Boolean);
  return `${parts.join(' + ')} on the way`;
};

/** Phone header icon with a count badge that sits off the glyph's corner (never covers the icon). */
function CountIcon({ icon, count }: { icon: ReactNode; count?: number }) {
  return (
    <span className="relative inline-grid">
      {icon}
      {!!count && (
        <span className="absolute -right-3 -top-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-burgundy px-1 text-[12px] font-bold leading-none text-white ring-2 ring-canvas">
          {count}
        </span>
      )}
    </span>
  );
}

function HeaderActions({ saved, inProgress }: { saved?: number; inProgress?: number }) {
  return (
    <>
      <Button href="/deals/saved" variant="secondary" leading={<Heart className="size-[18px]" aria-hidden />}>
        Saved{saved ? ` · ${saved}` : ''}
      </Button>
      <Button href="/deals/tracker" variant="secondary" leading={<Receipt className="size-[18px]" aria-hidden />}>
        Deal tracker{inProgress ? ` · ${inProgress}` : ''}
      </Button>
    </>
  );
}

/** One filter bar: category chips on the left, brand search on the right (web); search first on phone. */
function FilterBar({ categories, q, setQ }: { categories?: deals.DealCategory[]; q: string; setQ: (v: string) => void }) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-6">
      <label className="flex h-11 w-full shrink-0 items-center gap-2 rounded-full bg-white px-4 ring-1 ring-inset ring-line transition focus-within:ring-2 focus-within:ring-burgundy lg:w-[248px]">
        <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search brands and deals" aria-label="Search brands and deals" className="w-full min-w-0 bg-transparent text-[16px] outline-none placeholder:text-ink-3 lg:text-[14px]" />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="tap-target -mr-2 grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
            <X className="size-4" />
          </button>
        )}
      </label>
      <ChipRow className="lg:min-w-0 lg:flex-nowrap lg:gap-1.5">
        {(categories ?? []).map((c) => {
          const I = CATEGORY_ICON[c.id];
          return (
            <Chip key={c.id} icon={<I className="size-4" aria-hidden />} onClick={() => router.push(`/deals/c/${c.id}`, { transitionTypes: ['nav-forward'] } as never)}>
              {c.title}
            </Chip>
          );
        })}
        {!categories && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />)}
      </ChipRow>
    </div>
  );
}

function SearchResults({ q, onClear }: { q: string; onClear: () => void }) {
  const { data, isPending, error, refetch } = useApi(deals.listDeals, { query: { q, limit: 30, sort: 'best' } });
  return (
    <section className="mt-6 lg:mt-8" aria-live="polite">
      {!(data && data.total === 0) && (
        <SubHeader title={isPending ? 'Searching…' : `${data?.total ?? 0} ${data?.total === 1 ? 'deal' : 'deals'} for “${q}”`}>
          <Button variant="link" onClick={onClear}>
            Clear
          </Button>
        </SubHeader>
      )}
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isPending ? (
        <DealGrid>
          {Array.from({ length: 3 }, (_, i) => (
            <DealTileSkeleton key={i} />
          ))}
        </DealGrid>
      ) : data.items.length ? (
        <DealGrid>
          {data.items.map((d) => (
            <DealTile key={d.id} deal={d} />
          ))}
        </DealGrid>
      ) : (
        <Card>
          <EmptyState icon={<Search />} title={`No deals for “${q}”`} body="Try a brand like Myntra or Apple, or a category like travel." action={<Button variant="secondary" onClick={onClear}>Show all deals</Button>} />
        </Card>
      )}
    </section>
  );
}

function SavedThisYear() {
  const mounted = useMounted();
  const { data: w } = useWallet();
  const deals = mounted ? w?.savedThisYear.parts.find((p) => p.label === 'Deals') : undefined;
  if (!deals) return <div className="mt-10 h-[54px] lg:mt-14" aria-hidden />;
  return (
    <AhaTip className="mt-10 lg:mt-14" action={{ label: 'See tracker', href: '/deals/tracker' }}>
      You have saved {fmtINR(deals.inr)} with Grab Deals this year.
    </AhaTip>
  );
}
