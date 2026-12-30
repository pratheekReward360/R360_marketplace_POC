'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Package, ShoppingBag } from 'lucide-react';
import { orders, type OrderSummary } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApiPages } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { Thumb, monthOf, nbh } from '@/features/points/visuals';

const PAGE = 10;

function useOrders() {
  const pages = useApiPages(orders.listOrders, { query: { limit: PAGE } });
  return {
    items: pages.data?.pages.flatMap((p) => p.items) ?? [],
    isPending: pages.isPending,
    error: pages.error,
    refetch: () => void pages.refetch(),
    hasNext: !!pages.hasNextPage,
    fetchNext: () => void pages.fetchNextPage(),
    fetchingNext: pages.isFetchingNextPage,
  };
}

export function OrdersPage() {
  const o = useOrders();

  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="My " accent="orders" phoneTitle="My orders" />
      <div className="container-edge pb-tabbar lg:pb-12">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <div className="min-w-0">
            {o.error ? (
              <Card>
                <ErrorState error={o.error} onRetry={o.refetch} />
              </Card>
            ) : o.isPending ? (
              <ListSkeleton rows={9} />
            ) : o.items.length === 0 ? (
              <Card>
                <EmptyState icon={<Package />} title="No orders yet" body="Everything you buy with points or card shows up here." action={<Button href="/store">Explore the Reward Store</Button>} />
              </Card>
            ) : (
              <Groups items={o.items} />
            )}
            <MoreLoader hasNext={o.hasNext} loading={o.fetchingNext} onMore={o.fetchNext} />
          </div>
          <aside className="mt-6 lg:mt-0">
            <div className="flex flex-col gap-5 lg:sticky lg:top-[96px]">
              <Card className="p-5 lg:p-6">
                <p className="t-h4 text-ink">Need help with an order?</p>
                <p className="mt-1 t-body-s text-ink-2">Pick the order and tell us what went wrong. We reply within 24&nbsp;hours.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button href="/help/contact" variant="secondary">
                    Raise a request
                  </Button>
                  <Button href="/help" variant="ghost">
                    Help centre
                  </Button>
                </div>
              </Card>
              <AhaTip action={{ label: 'Ask', href: `/aha?q=${encodeURIComponent('Where is my latest order?')}` }}>Ask me where your latest order is.</AhaTip>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function Groups({ items }: { items: OrderSummary[] }) {
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: OrderSummary[] }[] = [];
    for (const o of items) {
      const m = monthOf(o.createdAt);
      const last = out[out.length - 1];
      if (last && last.key === m.key) last.items.push(o);
      else out.push({ ...m, items: [o] });
    }
    return out;
  }, [items]);
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label}>
          <h2 className="mb-2 t-h4 text-ink">{g.label}</h2>
          <Card className="divide-y divide-line overflow-hidden">
            {g.items.map((o, i) => (
              <motion.div key={o.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                <OrderRow o={o} />
              </motion.div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

function paidLabel(p: OrderSummary['paid']) {
  if (p.points > 0 && p.inr > 0) return `${fmtNum(p.points)} pts + ${fmtINR(p.inr)}`;
  if (p.inr > 0) return fmtINR(p.inr);
  if (p.points > 0) return `${fmtNum(p.points)} pts`;
  return 'Free';
}

/** Green means done (delivered, completed, credited …) everywhere; on-the-way and upcoming states use the brand tone. */
const DONE = new Set(['delivered', 'completed', 'credited', 'paid', 'success', 'resolved', 'refunded', 'used', 'fulfilled']);
export function statusTone(st: OrderSummary['status']): 'success' | 'warning' | 'danger' | 'neutral' | 'brand' {
  if (DONE.has(st.code.toLowerCase())) return 'success';
  if (st.tone === 'success') return 'brand';
  return st.tone;
}

const STATUS_WORDS = new Set(['delivered', 'completed', 'confirmed', 'cancelled', 'credited', 'upcoming', 'paid']);
/** The badge carries the status, so drop it from the subtitle ("1 item · Delivered" → "1 item"). */
const cleanSub = (sub: string) =>
  sub
    .split(' · ')
    .filter((p) => !STATUS_WORDS.has(p.trim().toLowerCase()))
    .join(' · ');

export function OrderRow({ o, compact }: { o: OrderSummary; compact?: boolean }) {
  const date = new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const badge = <Badge tone={statusTone(o.status)}>{o.status.label}</Badge>;
  return (
    <Link href={o.href} transitionTypes={['nav-forward']} className="group flex min-h-[76px] items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-canvas/70 active:bg-canvas lg:gap-5 lg:px-5">
      {o.image ? (
        <Thumb src={o.image} alt={o.title} size={44} />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-[22%] bg-blush text-burgundy">
          <ShoppingBag className="size-5" />
        </span>
      )}
      {/* Below 1280px: title + amount on line 1 (amounts form a right-aligned column), sub on line 2, status and date on line 3. */}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <p className="min-w-0 flex-1 t-body font-bold text-ink max-lg:line-clamp-2 lg:truncate">{nbh(o.title)}</p>
          <span className={cn('t-num shrink-0 text-right t-body-s font-bold text-ink', !compact && 'xl:hidden')}>{paidLabel(o.paid)}</span>
        </div>
        <p className="mt-0.5 truncate t-body-s text-ink-2">{cleanSub(o.subtitle)}</p>
        <div className={cn('mt-1.5 flex items-center gap-2 t-caption text-ink-3', !compact && 'xl:hidden')}>
          {badge}
          <span>{date}</span>
        </div>
      </div>
      {!compact && (
        <>
          <span className="hidden w-[96px] shrink-0 t-body-s text-ink-2 xl:block">{date}</span>
          <span className="t-num hidden w-[140px] shrink-0 text-right t-body-s font-bold text-ink xl:block">{paidLabel(o.paid)}</span>
          <span className="hidden w-[112px] shrink-0 justify-end xl:flex">{badge}</span>
        </>
      )}
      <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

function MoreLoader({ hasNext, loading, onMore }: { hasNext: boolean; loading: boolean; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasNext) return;
    const io = new IntersectionObserver(([e]) => e!.isIntersecting && !loading && onMore(), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNext, loading, onMore]);
  return (
    <div ref={ref} className="py-5 text-center">
      {loading ? <ListSkeleton rows={2} /> : hasNext ? <Button variant="secondary" onClick={onMore}>Load more</Button> : null}
    </div>
  );
}

function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-4 lg:px-5">
          <Skeleton className="size-12 rounded-[22%]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </Card>
  );
}
