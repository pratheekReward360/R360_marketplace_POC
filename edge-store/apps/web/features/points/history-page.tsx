'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { ChevronRight, Hourglass, ListFilter, Search, X } from 'lucide-react';
import { wallet, type Txn } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { useApiPages, useWallet } from '@/lib/api';
import { Button, Card, Chip, ChipRow, EmptyState, ErrorState, PageHeader, Select, Skeleton, AnimatedNumber, Coin } from '@/components/ui';
import { CATEGORY_LABEL, CardHead, KIND_LABEL, TxnRow, monthOf, useHydrated } from './visuals';

const KINDS = ['earned', 'redeemed', 'expired', 'refunded', 'bonus'] as const;
const CATS = ['store', 'card', 'bonus'] as const;
const PAGE = 8;

export function HistoryPage() {
  const [kind, setKind] = useQueryState('kind', parseAsStringLiteral(KINDS));
  const [cat, setCat] = useQueryState('cat', parseAsStringLiteral(CATS));
  const [q, setQ] = useQueryState('q', { defaultValue: '' });
  const [draft, setDraft] = useState(q);

  // Debounce typing into the URL (and the request).
  useEffect(() => {
    const t = setTimeout(() => {
      if (draft.trim() !== q) void setQ(draft.trim() || null);
    }, 280);
    return () => clearTimeout(t);
  }, [draft, q, setQ]);

  const query = { limit: PAGE, ...(kind ? { kind } : {}), ...(cat ? { category: cat } : {}), ...(q ? { q } : {}) };
  const pages = useApiPages(wallet.history, { query });
  const items = useMemo(() => pages.data?.pages.flatMap((p) => p.items) ?? [], [pages.data]);
  const total = pages.data?.pages[0]?.total ?? 0;
  const filtered = !!(kind || cat || q);

  const clear = () => {
    setDraft('');
    void setQ(null);
    void setKind(null);
    void setCat(null);
  };

  return (
    <>
      <PageHeader back={{ href: '/points', label: 'My Points' }} lead="Points " accent="history" phoneTitle="Points history" />
      <div className="container-edge pb-tabbar lg:pb-12">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <div className="min-w-0">
            {/* Filters */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <label className="relative flex-1">
                <span className="sr-only">Search points history</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" />
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Search by brand or booking"
                  style={{ outline: 'none' }}
                  className="h-11 w-full rounded-full bg-white pl-11 pr-11 t-body text-ink ring-1 ring-inset ring-line-strong outline-none transition placeholder:text-ink-3 focus:ring-2 focus:ring-burgundy"
                />
                {draft && (
                  <button type="button" aria-label="Clear search" onClick={() => setDraft('')} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                    <X className="size-4" />
                  </button>
                )}
              </label>
              <Select
                aria-label="Category"
                className="lg:w-[220px]"
                value={cat ?? ''}
                onChange={(e) => void setCat((e.target.value || null) as (typeof CATS)[number] | null)}
                options={[{ value: '', label: 'All categories' }, ...CATS.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))]}
              />
            </div>
            <ChipRow className="mt-3">
              <Chip selected={!kind} onClick={() => void setKind(null)}>
                All
              </Chip>
              {KINDS.map((k) => (
                <Chip key={k} selected={kind === k} onClick={() => void setKind(kind === k ? null : k)}>
                  {KIND_LABEL[k]}
                </Chip>
              ))}
            </ChipRow>

            <div className="mt-4 flex min-h-6 items-center justify-between gap-3">
              <p className="t-body-s text-ink-2" aria-live="polite">
                {pages.isPending || pages.isPlaceholderData ? 'Loading…' : filtered ? `${fmtNum(total)} ${total === 1 ? 'entry' : 'entries'} match` : `${fmtNum(total)} entries`}
              </p>
              {filtered && (
                <button type="button" onClick={clear} className="relative max-lg:tap t-body-s font-bold text-burgundy hover:underline">
                  Clear filters
                </button>
              )}
            </div>

            {!filtered && <ExpiringRow />}

            <div className="mt-3">
              {pages.error ? (
                <Card>
                  <ErrorState error={pages.error} onRetry={() => void pages.refetch()} />
                </Card>
              ) : pages.isPending ? (
                <ListSkeleton />
              ) : items.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={<ListFilter />}
                    title={filtered ? 'Nothing matches these filters' : 'No points activity yet'}
                    body={filtered ? 'Try another type or category, or clear the search.' : 'Spend on your Axis card to start earning.'}
                    action={filtered ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : <Button href="/points/earn">Ways to earn</Button>}
                  />
                </Card>
              ) : (
                <MonthGroups items={items} />
              )}
              <InfiniteFooter hasNext={!!pages.hasNextPage} loading={pages.isFetchingNextPage} onMore={() => void pages.fetchNextPage()} done={!pages.isPending && items.length > 0 && !pages.hasNextPage} />
            </div>
          </div>

          <aside className="mt-8 lg:mt-0">
            <div className="flex flex-col gap-5 lg:sticky lg:top-[96px]">
              <Summary />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function MonthGroups({ items }: { items: Txn[] }) {
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Txn[]; earned: number; back: number; used: number }[] = [];
    for (const t of items) {
      const m = monthOf(t.at);
      let g = out[out.length - 1];
      if (!g || g.key !== m.key) out.push((g = { ...m, items: [], earned: 0, back: 0, used: 0 }));
      g.items.push(t);
      if (t.kind === 'refunded') g.back += t.points;
      else if (t.points > 0) g.earned += t.points;
      else g.used -= t.points;
    }
    return out;
  }, [items]);

  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label}>
          <div className="sticky top-14 z-20 -mx-4 flex items-baseline justify-between gap-3 bg-canvas px-4 py-2.5 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-gradient-to-b after:from-canvas/90 after:to-transparent lg:top-[72px] lg:mx-0 lg:px-0">
            <h2 className="t-h4 text-ink">{g.label}</h2>
            <p className="t-num shrink-0 t-caption text-ink-2">
              {g.earned > 0 && (
                <>
                  <b className="text-ink">+{fmtNum(g.earned)}</b> earned
                </>
              )}
              {g.earned > 0 && g.back > 0 && ' · '}
              {g.back > 0 && (
                <>
                  <b className="text-ink">+{fmtNum(g.back)}</b> refunded
                </>
              )}
              {g.earned + g.back > 0 && g.used > 0 && ' · '}
              {g.used > 0 && (
                <>
                  <b className="text-ink">−{fmtNum(g.used)}</b> used
                </>
              )}
            </p>
          </div>
          <Card className="mt-1 divide-y divide-line overflow-hidden">
            {g.items.map((t, i) => (
              <motion.div key={t.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                <TxnRow txn={t} />
              </motion.div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

function InfiniteFooter({ hasNext, loading, onMore, done }: { hasNext: boolean; loading: boolean; onMore: () => void; done: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasNext) return;
    const io = new IntersectionObserver(([e]) => e!.isIntersecting && !loading && onMore(), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNext, loading, onMore]);
  return (
    <div ref={ref} className="py-6 text-center">
      {loading ? (
        <ListSkeleton rows={2} />
      ) : hasNext ? (
        <Button variant="secondary" onClick={onMore}>
          Load more
        </Button>
      ) : done ? (
        <p className="t-caption text-ink-3">That’s everything for now.</p>
      ) : null}
    </div>
  );
}

function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-4 lg:px-5">
          <Skeleton className="size-11 rounded-[14px]" />
          <div className="flex-1 space-y-2 text-left">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </Card>
  );
}

function ExpiringRow() {
  const hydrated = useHydrated();
  const { data: wd } = useWallet();
  const w = hydrated ? wd : undefined;
  if (!w?.expiring) return null;
  return (
    <Link href="/points/expiring" transitionTypes={['nav-forward']} className="mt-1 flex items-center gap-3 rounded-lg border border-warning/25 bg-warning-soft px-4 py-3 transition hover:border-warning/40">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-warning">
        <Hourglass className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1 t-body-s text-ink">
        <b>{fmtNum(w.expiring.points)} points</b> expire on {fmtDayMonth(w.expiring.on)}. See the best ways to use them.
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" />
    </Link>
  );
}

function Summary() {
  const hydrated = useHydrated();
  const { data: wd, isPending: p } = useWallet();
  const w = hydrated ? wd : undefined;
  const isPending = !hydrated || p;
  return (
    <>
      <Card className="p-5 lg:p-6">
        <CardHead eyebrow="Balance today" />
        {isPending || !w ? (
          <Skeleton className="mt-3 h-9 w-40" />
        ) : (
          <>
            <p className="mt-2 inline-flex items-baseline gap-1.5 text-ink">
              <Coin size={26} className="self-center" />
              <AnimatedNumber value={w.points} className="t-stat-l" />
              <span className="t-caption font-semibold text-ink-3">pts</span>
            </p>
            <p className="mt-2 t-body-s text-ink-2">
              Worth <b className="text-ink">{fmtINR(w.worthInr)}</b> · <b className="text-ink">{fmtNum(w.miles)}</b> EDGE Miles
            </p>
          </>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button href="/store" size="md">
            Redeem
          </Button>
          <Button href="/points/earn" variant="secondary" size="md">
            Earn more
          </Button>
        </div>
      </Card>
      <Card className="p-5 lg:p-6">
        <CardHead eyebrow="Points missing?" />
        <p className="mt-2 t-body-s text-ink-2">Card spend points can take 3 working days. Partner bookings can take up to 60 days.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button href="/help/contact" variant="secondary">
            Raise a request
          </Button>
          <Button href="/help/points" variant="ghost">
            Points FAQs
          </Button>
        </div>
      </Card>
    </>
  );
}
