'use client';

import { Search, Wallet } from 'lucide-react';
import { useState } from 'react';
import { store, type EndpointInput } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { FilterGroup, FilterRow, Switch } from '@/components/ui';

export interface FilterValue {
  brands: string[];
  min: number | null;
  max: number | null;
  days: number | null;
  fits: boolean;
  inStock: boolean;
  /** facts ticked, as "Material:Steel" */
  specs: string[];
}

export const EMPTY_FILTERS: FilterValue = { brands: [], min: null, max: null, days: null, fits: false, inStock: false, specs: [] };

export const RANGES = [
  { id: 'u5', label: 'Under 5,000', min: null, max: 5000 },
  { id: '5-15', label: '5,000 – 15,000', min: 5000, max: 15000 },
  { id: '15-50', label: '15,000 – 50,000', min: 15000, max: 50000 },
  { id: '50+', label: '50,000 and above', min: 50000, max: null },
] as const;

export const countFilters = (f: FilterValue) => f.brands.length + f.specs.length + (f.min !== null || f.max !== null ? 1 : 0) + (f.days !== null ? 1 : 0) + (f.fits ? 1 : 0) + (f.inStock ? 1 : 0);

export type ListQuery = NonNullable<EndpointInput<typeof store.listProducts>['query']>;

/**
 * The full filter set. Used live in the web left rail and as a draft inside the phone sheet.
 */
export function Filters({ value, onChange, facets, balance, query, className }: { value: FilterValue; onChange: (v: FilterValue) => void; facets?: store.ProductFacets; balance?: number; /** the list being filtered, to look for a brand in it */ query: ListQuery; className?: string }) {
  const [allBrands, setAllBrands] = useState(false);
  const books = facets?.type === 'read' || query.category === 'books';
  const one = books ? 'publisher' : 'brand';
  const [find, setFind] = useState('');
  const looking = find.trim();
  const found = useApi(store.listProducts, { query: { ...query, brandQ: looking, limit: 1 } }, { enabled: !!looking, placeholderData: (prev) => prev });
  const brands = facets?.brands ?? [];
  const total = facets?.brandTotal ?? 0;
  const on = brands.filter((b) => value.brands.includes(b.name));
  // What is ticked stays in sight, even far down the list.
  const top = allBrands ? brands : [...brands.slice(0, 8), ...on.filter((b) => brands.indexOf(b) >= 8)];
  const shown = looking ? (found.data?.facets.brands.filter((b) => b.name.toLowerCase().includes(looking.toLowerCase())) ?? []).slice(0, 20) : top;
  const ranges = facets?.pointRanges ?? RANGES.map((r) => ({ ...r, count: undefined as number | undefined }));
  // The two facts people decide on first come before Brand, the others after it.
  const facts = (facets?.specs ?? []).filter((g) => g.values.some((v) => v.count > 0 || value.specs.includes(`${g.label}:${v.value}`)));
  const fact = (g: (typeof facts)[number]) => <SpecGroup key={g.label} group={g} ticked={value.specs} onChange={(specs) => onChange({ ...value, specs })} />;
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

      {(ranges.some((r) => r.count !== 0) || value.min !== null || value.max !== null) && <FilterGroup title="Full price in points" role="radiogroup">
        {ranges.map((r) => (
          <FilterRow key={r.id} mode="single" selected={rangeOn(r)} trailing={r.count === undefined ? undefined : fmtNum(r.count)} empty={r.count === 0} trailingLabel={r.count === undefined ? undefined : `${r.count} products`} onToggle={() => onChange({ ...value, min: rangeOn(r) ? null : r.min, max: rangeOn(r) ? null : r.max })}>
            {r.label}
          </FilterRow>
        ))}
      </FilterGroup>}

      {facts.slice(0, 2).map(fact)}

      {(!facets || brands.length > 0) && <FilterGroup
        title={books ? 'Publisher' : 'Brand'}
        action={
          !looking && brands.length > 8 && (
            <button type="button" onClick={() => setAllBrands((v) => !v)} className="flex min-h-12 w-full items-center text-left text-[14px] font-bold text-burgundy hover:underline">
              {allBrands ? `Show fewer ${one}s` : brands.length < total ? `Show ${brands.length} of ${fmtNum(total)} ${one}s` : `Show all ${brands.length} ${one}s`}
            </button>
          )
        }
      >
        {total > 12 && (
          <label className="flex min-h-12 items-center gap-2.5 rounded-sm outline-offset-2 outline-pink focus-within:outline-2">
            <Search className="size-[18px] shrink-0 text-ink-3" />
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Find a ${one}`} aria-label={`Find a ${one}`} className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3 lg:text-[14px]" />
          </label>
        )}
        {looking && found.data && !found.isPlaceholderData && !shown.length && <p className="flex min-h-12 items-center t-body-s text-ink-3">No {one} like “{looking}” here</p>}
        {shown.map((b) => {
          const on = value.brands.includes(b.name);
          return (
            <FilterRow key={b.name} mode="multi" selected={on} trailing={fmtNum(b.count)} empty={b.count === 0} trailingLabel={`${b.count} products`} onToggle={() => onChange({ ...value, brands: on ? value.brands.filter((x) => x !== b.name) : [...value.brands, b.name] })}>
              {b.name}
            </FilterRow>
          );
        })}
      </FilterGroup>}

      {facts.slice(2).map(fact)}

      {(facets?.inStock !== 0 || value.inStock) && <FilterGroup title="Availability">
        <FilterRow mode="multi" selected={value.inStock} trailing={facets && fmtNum(facets.inStock)} trailingLabel={facets && `${facets.inStock} products`} empty={facets?.inStock === 0} onToggle={() => onChange({ ...value, inStock: !value.inStock })}>
          In stock only
        </FilterRow>
      </FilterGroup>}

      {(!facets || value.days !== null || facets.delivery.some((d) => d.count > 0)) && <FilterGroup title="Delivery" role="radiogroup">
        {(facets?.delivery ?? []).map((d) => (
          <FilterRow key={d.days} mode="single" selected={value.days === d.days} trailing={fmtNum(d.count)} empty={d.count === 0} trailingLabel={`${d.count} products`} onToggle={() => onChange({ ...value, days: value.days === d.days ? null : d.days })}>
            {d.label}
          </FilterRow>
        ))}
      </FilterGroup>}
    </div>
  );
}

/** One fact, such as Material: the commonest values first, the rest on request. */
function SpecGroup({ group, ticked, onChange }: { group: store.ProductFacets['specs'][number]; ticked: string[]; onChange: (specs: string[]) => void }) {
  const [all, setAll] = useState(false);
  const on = (value: string) => ticked.includes(`${group.label}:${value}`);
  const shown = all ? group.values : group.values.filter((v, i) => i < 5 || on(v.value));
  return (
    <FilterGroup
      title={group.label}
      action={
        group.values.length > 5 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="flex min-h-12 w-full items-center text-left text-[14px] font-bold text-burgundy hover:underline">
            {all ? 'Show fewer' : `Show all ${group.values.length}`}
          </button>
        )
      }
    >
      {shown.map((v) => (
        <FilterRow key={v.value} mode="multi" selected={on(v.value)} trailing={fmtNum(v.count)} empty={v.count === 0} trailingLabel={`${v.count} products`} onToggle={() => onChange(on(v.value) ? ticked.filter((x) => x !== `${group.label}:${v.value}`) : [...ticked, `${group.label}:${v.value}`])}>
          {v.value}
        </FilterRow>
      ))}
    </FilterGroup>
  );
}
