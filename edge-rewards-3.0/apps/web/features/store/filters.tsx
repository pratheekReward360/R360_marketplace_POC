'use client';

import { Wallet } from 'lucide-react';
import { useState } from 'react';
import type { store } from '@edge/api';
import { fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { FilterGroup, FilterRow, Switch } from '@/components/ui';

export interface FilterValue {
  brands: string[];
  min: number | null;
  max: number | null;
  days: number | null;
  fits: boolean;
}

export const EMPTY_FILTERS: FilterValue = { brands: [], min: null, max: null, days: null, fits: false };

export const RANGES = [
  { id: 'u5', label: 'Under 5,000', min: null, max: 5000 },
  { id: '5-15', label: '5,000 – 15,000', min: 5000, max: 15000 },
  { id: '15-50', label: '15,000 – 50,000', min: 15000, max: 50000 },
  { id: '50+', label: '50,000 and above', min: 50000, max: null },
] as const;

export const countFilters = (f: FilterValue) => f.brands.length + (f.min !== null || f.max !== null ? 1 : 0) + (f.days !== null ? 1 : 0) + (f.fits ? 1 : 0);

/**
 * The full filter set. Used live in the web left rail and as a draft inside the phone sheet.
 */
export function Filters({ value, onChange, facets, balance, className }: { value: FilterValue; onChange: (v: FilterValue) => void; facets?: store.ProductFacets; balance?: number; className?: string }) {
  const [allBrands, setAllBrands] = useState(false);
  const brands = facets?.brands ?? [];
  const shown = allBrands ? brands : brands.slice(0, 8);
  const ranges = facets?.pointRanges ?? RANGES.map((r) => ({ ...r, count: undefined as number | undefined }));
  const rangeOn = (r: { min: number | null; max: number | null }) => value.min === r.min && value.max === r.max;
  return (
    <div className={cn('space-y-6', className)}>
      <div className="flex items-center gap-3 rounded-lg bg-blush px-3.5 py-3 ring-1 ring-inset ring-blush-strong">
        <Wallet className="size-5 shrink-0 text-burgundy" />
        <div className="min-w-0 flex-1">
          <p className="t-body-s font-bold text-ink">Fits my balance</p>
          <p className="t-caption text-ink-2">{balance !== undefined ? `Up to ${fmtNum(balance)} pts` : 'Only what your points cover'}</p>
        </div>
        <Switch checked={value.fits} onChange={(fits) => onChange({ ...value, fits })} label="Fits my balance" />
      </div>

      <FilterGroup title="Points" role="radiogroup">
        {ranges.map((r) => (
          <FilterRow key={r.id} mode="single" selected={rangeOn(r)} trailing={r.count === undefined ? undefined : fmtNum(r.count)} empty={r.count === 0} trailingLabel={r.count === undefined ? undefined : `${r.count} products`} onToggle={() => onChange({ ...value, min: rangeOn(r) ? null : r.min, max: rangeOn(r) ? null : r.max })}>
            {r.label}
          </FilterRow>
        ))}
      </FilterGroup>

      <FilterGroup title="Delivery" role="radiogroup">
        {(facets?.delivery ?? []).map((d) => (
          <FilterRow key={d.days} mode="single" selected={value.days === d.days} trailing={fmtNum(d.count)} empty={d.count === 0} trailingLabel={`${d.count} products`} onToggle={() => onChange({ ...value, days: value.days === d.days ? null : d.days })}>
            {d.label}
          </FilterRow>
        ))}
      </FilterGroup>

      <FilterGroup
        title="Brand"
        action={
          brands.length > 8 && (
            <button type="button" onClick={() => setAllBrands((v) => !v)} className="flex min-h-12 w-full items-center text-left text-[14px] font-bold text-burgundy hover:underline">
              {allBrands ? 'Show fewer brands' : `Show all ${brands.length} brands`}
            </button>
          )
        }
      >
        {shown.map((b) => {
          const on = value.brands.includes(b.name);
          return (
            <FilterRow key={b.name} mode="multi" selected={on} trailing={fmtNum(b.count)} empty={b.count === 0} trailingLabel={`${b.count} products`} onToggle={() => onChange({ ...value, brands: on ? value.brands.filter((x) => x !== b.name) : [...value.brands, b.name] })}>
              {b.name}
            </FilterRow>
          );
        })}
      </FilterGroup>
    </div>
  );
}
