'use client';

import { motion } from 'motion/react';
import { ViewTransition } from 'react';
import type { vouchers } from '@edge/api';
import { cn } from '@/lib/cn';
import { Badge, Segmented, Select, SkeletonCard } from '@/components/ui';
import { VoucherCard } from '@/components/commerce/cards';

type Brand = vouchers.VoucherBrand;

/**
 * The brand grid. Each card morphs into the brand page's card art (`voucher-<id>`).
 * Every logo sits a little low in its field, the same on every card, so a badge in the corner never touches a mark.
 */
export function BrandGrid({ brands, className, cols = 5 }: { brands: Brand[]; className?: string; cols?: 4 | 5 }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-5', cols === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4', className)}>
      {brands.map((b, i) => (
        <motion.div key={b.id} className="relative" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 14) * 0.03 }}>
          <ViewTransition name={`voucher-${b.id}`} share="morph" default="none">
            <VoucherCard brand={b.name} logo={b.mark} fromPoints={b.from.points} mode={b.mode} href={b.href} className="[&>div:first-child>div]:mt-5 [&>div:last-child>p:last-child]:mt-auto [&>div:last-child>p:last-child]:pt-2" />
          </ViewTransition>
          {b.badge && <Badge className="pointer-events-none absolute left-2.5 top-2.5 lg:left-3 lg:top-3">{b.badge.label}</Badge>}
        </motion.div>
      ))}
    </div>
  );
}

export function BrandGridSkeleton({ count = 10, cols = 5 }: { count?: number; cols?: 4 | 5 }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-5', cols === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} className="p-0 [&>div:first-child]:aspect-[16/10] [&>div:first-child]:rounded-none [&>div:last-child]:p-4" />
      ))}
    </div>
  );
}

export type ModeFilter = 'all' | 'online' | 'instore';
export type SortKey = 'popular' | 'points' | 'name';

/** Online / In-store filter + sort, one row on web, stacked on phone. */
export function BrandFilters({
  mode,
  onMode,
  sort,
  onSort,
  counts,
  className,
}: {
  mode: ModeFilter;
  onMode: (m: ModeFilter) => void;
  sort: SortKey;
  onSort: (s: SortKey) => void;
  counts?: { all: number; online: number; instore: number };
  className?: string;
}) {
  const n = (k: keyof NonNullable<typeof counts>) => (counts ? ` ${counts[k]}` : '');
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <Segmented
        className="max-lg:w-full"
        value={mode}
        onChange={onMode}
        options={[
          { value: 'all', label: <span className="whitespace-nowrap">All<span className="t-num font-semibold opacity-60">{n('all')}</span></span> },
          { value: 'online', label: <span className="whitespace-nowrap">Online<span className="t-num font-semibold opacity-60">{n('online')}</span></span> },
          {
            value: 'instore',
            label: (
              <span className="whitespace-nowrap">
                In-store<span className="t-num font-semibold opacity-60">{n('instore')}</span>
              </span>
            ),
          },
        ]}
      />
      <Select
        aria-label="Sort brands"
        className="w-[200px] max-lg:hidden"
        value={sort}
        onChange={(e) => onSort(e.target.value as SortKey)}
        options={[
          { value: 'popular', label: 'Sort: Popular' },
          { value: 'points', label: 'Sort: Lowest points' },
          { value: 'name', label: 'Sort: A to Z' },
        ]}
      />
    </div>
  );
}
