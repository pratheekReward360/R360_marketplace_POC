'use client';

import { Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { EndpointOutput, hotels } from '@edge/api';
import { fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { FilterGroup, FilterRow, Slider } from '@/components/ui';
import { GroupLabel } from './bits';
import { NO_FILTERS, countFilters, priceLabel, priceRange, type Filters } from './lib';

export type Facets = EndpointOutput<typeof hotels.search>['facets'];

/** Every hotel filter. Used in the web left rail (live) and the phone sheet (draft + "Show N stays"). */
export function FilterPanel({ value, onChange, facets, live }: { value: Filters; onChange: (f: Filters) => void; facets: Facets; live?: boolean }) {
  const { lo, hi } = priceRange(facets.price);
  // The slider moves freely; the live rail commits after the thumb rests.
  // A max below the city's cheapest stay (e.g. from an old link) shows as the minimum, never a contradiction.
  const clamp = (v: number | null) => (v === null ? hi : Math.max(lo, Math.min(hi, v)));
  const [max, setMax] = useState(clamp(value.max));
  const [prevMax, setPrevMax] = useState(value.max);
  if (prevMax !== value.max) {
    setPrevMax(value.max);
    setMax(clamp(value.max));
  }
  const touched = useRef(false);
  useEffect(() => {
    if (!live || !touched.current) return;
    const next = max >= hi ? null : max;
    if (next === value.max) return;
    const t = setTimeout(() => onChange({ ...value, max: next }), 350);
    return () => clearTimeout(t);
  }, [max, hi, live, value, onChange]);
  const [allAmenities, setAllAmenities] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });
  const amenities = allAmenities ? facets.amenities : facets.amenities.slice(0, 6);

  const all = facets.stars.reduce((n, x) => n + x.count, 0);

  // One row language for every choice (the kit's FilterRow): indicator, name, and the number of stays in a
  // right-aligned column. Only the price is a slider.
  return (
    <div className="space-y-7">
      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <GroupLabel>Price per night</GroupLabel>
          <span className="t-body-s font-bold text-ink">{priceLabel(value.max !== null && value.max < lo && max <= lo ? value.max : max, facets.price)}</span>
        </div>
        <Slider
          label="Maximum price per night in points"
          min={lo}
          max={hi}
          step={500}
          value={Math.min(max, hi)}
          onChange={(v) => {
            touched.current = true;
            setMax(v);
            if (!live) set({ max: v >= hi ? null : v });
          }}
        />
        <div className="mt-1.5 flex justify-between t-micro text-ink-3">
          <span className="t-num">{fmtNum(lo)} pts</span>
          <span className="t-num">{fmtNum(hi)} pts</span>
        </div>
      </section>

      <FilterGroup title="Hotel class" aside="Stays">
        {facets.stars.map((st) => {
          const on = value.stars.includes(st.value);
          return (
            <FilterRow
              key={st.value}
              mode="multi"
              selected={on}
              empty={st.count === 0}
              onToggle={() => set({ stars: on ? value.stars.filter((x) => x !== st.value) : [...value.stars, st.value] })}
              lead={<Star className="size-4 fill-current" strokeWidth={0} />}
              trailing={st.count}
              trailingLabel={`${st.count} stays`}
            >
              {st.value}-star
            </FilterRow>
          );
        })}
      </FilterGroup>

      <FilterGroup title="Guest rating" aside="Stays" role="radiogroup">
        <FilterRow mode="single" selected={!value.rating} onToggle={() => set({ rating: null })} trailing={all} trailingLabel={`${all} stays`}>
          Any rating
        </FilterRow>
        {facets.ratings.map((r) => (
          <FilterRow
            key={r.value}
            mode="single"
            selected={value.rating === r.value}
            empty={r.count === 0}
            onToggle={() => set({ rating: value.rating === r.value ? null : r.value })}
            trailing={r.count}
            trailingLabel={`${r.count} stays`}
          >
            {r.label}
          </FilterRow>
        ))}
      </FilterGroup>

      <FilterGroup title="Your stay" aside="Stays">
        <FilterRow mode="multi" selected={value.fc} empty={facets.freeCancellation === 0} onToggle={() => set({ fc: !value.fc })} trailing={facets.freeCancellation} trailingLabel={`${facets.freeCancellation} stays`}>
          Free cancellation
        </FilterRow>
        <FilterRow mode="multi" selected={value.bf} empty={facets.breakfast === 0} onToggle={() => set({ bf: !value.bf })} trailing={facets.breakfast} trailingLabel={`${facets.breakfast} stays`}>
          Breakfast included
        </FilterRow>
      </FilterGroup>

      <FilterGroup
        title="Amenities"
        aside="Stays"
        action={
          facets.amenities.length > 6 && (
            <button type="button" onClick={() => setAllAmenities((v) => !v)} className="mt-1 inline-flex min-h-11 items-center t-body-s font-bold text-burgundy hover:underline">
              {allAmenities ? 'Show fewer' : `Show all ${facets.amenities.length}`}
            </button>
          )
        }
      >
        {amenities.map((a) => {
          const on = value.am.includes(a.value);
          return (
            <FilterRow key={a.value} mode="multi" selected={on} onToggle={() => set({ am: on ? value.am.filter((x) => x !== a.value) : [...value.am, a.value] })} trailing={a.count} trailingLabel={`${a.count} stays`}>
              {a.label}
            </FilterRow>
          );
        })}
      </FilterGroup>
    </div>
  );
}

export function ClearFilters({ value, onClear, className }: { value: Filters; onClear: (f: Filters) => void; className?: string }) {
  if (!countFilters(value)) return null;
  return (
    <button type="button" onClick={() => onClear(NO_FILTERS)} className={cn('t-body-s font-bold text-burgundy hover:underline', className)}>
      Clear all
    </button>
  );
}
