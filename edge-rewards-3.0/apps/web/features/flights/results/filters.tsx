'use client';

import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import type { flights } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { BrandLogo, FilterGroup, FilterRow, Segmented } from '@/components/ui';
import { clock } from '../lib';

export const SORTS = ['best', 'cheapest', 'earliest', 'fastest'] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABEL: Record<Sort, string> = { best: 'Best value', cheapest: 'Cheapest', earliest: 'Earliest', fastest: 'Fastest' };

const TIMES = [
  { id: 'early', label: 'Early', sub: 'Before 6 am', icon: Sunrise, test: (h: number) => h < 6 },
  { id: 'morning', label: 'Morning', sub: '6 am – 12 pm', icon: Sun, test: (h: number) => h >= 6 && h < 12 },
  { id: 'afternoon', label: 'Afternoon', sub: '12 – 6 pm', icon: Sunset, test: (h: number) => h >= 12 && h < 18 },
  { id: 'evening', label: 'Evening', sub: 'After 6 pm', icon: Moon, test: (h: number) => h >= 18 },
] as const;

const STOPS = [
  { id: '0', label: 'Non-stop', test: (n: number) => n === 0 },
  { id: '1', label: '1 stop', test: (n: number) => n === 1 },
  { id: '2', label: '2+ stops', test: (n: number) => n >= 2 },
] as const;

/** Sort, filters and price unit live in the URL so a refresh or a shared link keeps them. */
export function useFlightFilters() {
  const [f, set] = useQueryStates(
    {
      sort: parseAsStringLiteral(SORTS).withDefault('best'),
      stops: parseAsArrayOf(parseAsString).withDefault([]),
      times: parseAsArrayOf(parseAsString).withDefault([]),
      air: parseAsArrayOf(parseAsString).withDefault([]),
      unit: parseAsStringLiteral(['pts', 'inr'] as const).withDefault('pts'),
    },
    { history: 'replace', scroll: false },
  );
  const active = f.stops.length + f.times.length + f.air.length;
  const clear = () => set({ stops: null, times: null, air: null });
  return { f, set, active, clear };
}
export type Filters = ReturnType<typeof useFlightFilters>['f'];

const hourOf = (o: flights.FlightOffer) => Number(clock(o.departAt).slice(0, 2));

type Group = 'stops' | 'times' | 'air';
function matches(o: flights.FlightOffer, f: Pick<Filters, Group>, skip?: Group) {
  if (skip !== 'stops' && f.stops.length && !STOPS.some((s) => f.stops.includes(s.id) && s.test(o.stops))) return false;
  if (skip !== 'times' && f.times.length && !TIMES.some((t) => f.times.includes(t.id) && t.test(hourOf(o)))) return false;
  if (skip !== 'air' && f.air.length && !f.air.includes(o.airline.code)) return false;
  return true;
}

function score(o: flights.FlightOffer, minPrice: number, minDur: number) {
  const h = hourOf(o);
  return o.price.points / minPrice + (0.6 * o.durationMin) / minDur + (h < 6 || h >= 22 ? 0.08 : 0);
}

export function applyFilters(offers: flights.FlightOffer[], f: Filters) {
  const live = offers.filter((o) => !o.soldOut);
  const minPrice = Math.max(1, Math.min(...live.map((o) => o.price.points)));
  const minDur = Math.max(1, Math.min(...live.map((o) => o.durationMin)));
  const by: Record<Sort, (a: flights.FlightOffer, b: flights.FlightOffer) => number> = {
    best: (a, b) => score(a, minPrice, minDur) - score(b, minPrice, minDur),
    cheapest: (a, b) => a.price.points - b.price.points || Date.parse(a.departAt) - Date.parse(b.departAt),
    earliest: (a, b) => Date.parse(a.departAt) - Date.parse(b.departAt),
    fastest: (a, b) => a.durationMin - b.durationMin || a.price.points - b.price.points,
  };
  return offers.filter((o) => matches(o, f)).sort((a, b) => Number(a.soldOut) - Number(b.soldOut) || by[f.sort](a, b));
}

/** Values shown on the sort tabs: "Cheapest · 18,440 pts". */
export function sortHints(offers: flights.FlightOffer[], f: Filters, unit: 'pts' | 'inr'): Record<Sort, string> | null {
  const list = applyFilters(offers, { ...f, sort: 'best' }).filter((o) => !o.soldOut);
  if (!list.length) return null;
  const money = (p: number) => (unit === 'inr' ? fmtINR(Math.round(p * 0.2)) : `${fmtNum(p)} pts`);
  const fastest = Math.min(...list.map((o) => o.durationMin));
  const earliest = [...list].sort((a, b) => Date.parse(a.departAt) - Date.parse(b.departAt))[0]!;
  const h = Math.floor(fastest / 60);
  const m = fastest % 60;
  return { best: money(list[0]!.price.points), cheapest: money(Math.min(...list.map((o) => o.price.points))), earliest: clock(earliest.departAt), fastest: h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m` };
}

/** The full filter set — left rail on web, sheet on phone. */
export function FilterPanel({ offers, airlines, f, set, onClear, active, bare }: { offers: flights.FlightOffer[]; airlines: { code: string; name: string; logo: string }[]; f: Filters; set: ReturnType<typeof useFlightFilters>['set']; onClear: () => void; active: number; /** In a sheet: no own heading */ bare?: boolean }) {
  const count = (g: Group, test: (o: flights.FlightOffer) => boolean) => offers.filter((o) => !o.soldOut && matches(o, f, g) && test(o)).length;
  const low = (g: Group, test: (o: flights.FlightOffer) => boolean) => {
    const xs = offers.filter((o) => !o.soldOut && matches(o, f, g) && test(o)).map((o) => o.price.points);
    return xs.length ? Math.min(...xs) : null;
  };
  const toggle = (g: Group, id: string) => set({ [g]: f[g].includes(id) ? f[g].filter((x) => x !== id) : [...f[g], id] });
  const money = (p: number | null) => (p === null ? '—' : f.unit === 'inr' ? fmtINR(Math.round(p * 0.2)) : fmtNum(p));
  const flightsSub = (n: number) => (n ? `${n} ${n === 1 ? 'flight' : 'flights'}` : 'None on this date');
  const aside = f.unit === 'inr' ? 'From, ₹' : 'From, pts';
  const priceLabel = (p: number | null) => (p === null ? undefined : `from ${f.unit === 'inr' ? fmtINR(Math.round(p * 0.2)) : `${fmtNum(p)} points`}`);

  return (
    <div className="space-y-6">
      <section>
        {!bare && (
          <div className="mb-3 flex items-center justify-between">
            <h3 className="t-h4 text-ink">Filters</h3>
            <button type="button" onClick={onClear} disabled={!active} className="-mr-2 inline-flex min-h-11 items-center rounded-md px-2 t-body-s font-bold text-burgundy hover:bg-blush disabled:text-ink-3 disabled:hover:bg-transparent">
              Clear all
            </button>
          </div>
        )}
        <p className="mb-2 t-eyebrow text-ink-3">Show prices in</p>
        <Segmented value={f.unit} onChange={(v) => set({ unit: v })} options={[{ value: 'pts', label: 'Points' }, { value: 'inr', label: '₹ Rupees' }]} className="w-full" />
      </section>

      <FilterGroup title="Stops" aside={aside}>
        {STOPS.map((s) => {
          const n = count('stops', (o) => s.test(o.stops));
          const p = low('stops', (o) => s.test(o.stops));
          return (
            <FilterRow key={s.id} selected={f.stops.includes(s.id)} onToggle={() => toggle('stops', s.id)} empty={!n} lead={<StopsGlyph n={Number(s.id)} />} sub={flightsSub(n)} trailing={money(p)} trailingLabel={priceLabel(p)}>
              {s.label}
            </FilterRow>
          );
        })}
      </FilterGroup>

      <FilterGroup title="Departure time" aside={aside}>
        {TIMES.map((t) => {
          const n = count('times', (o) => t.test(hourOf(o)));
          const p = low('times', (o) => t.test(hourOf(o)));
          return (
            <FilterRow key={t.id} selected={f.times.includes(t.id)} onToggle={() => toggle('times', t.id)} empty={!n} lead={<t.icon className="size-5" />} sub={n ? `${t.sub} · ${flightsSub(n)}` : `${t.sub} · none`} trailing={money(p)} trailingLabel={priceLabel(p)}>
              {t.label}
            </FilterRow>
          );
        })}
      </FilterGroup>

      <FilterGroup title="Airlines" aside={aside}>
        {airlines.map((a) => {
          const n = count('air', (o) => o.airline.code === a.code);
          const p = low('air', (o) => o.airline.code === a.code);
          return (
            <FilterRow key={a.code} selected={f.air.includes(a.code)} onToggle={() => toggle('air', a.code)} empty={!n} lead={<BrandLogo src={a.logo} name={a.name} size={28} />} sub={flightsSub(n)} trailing={money(p)} trailingLabel={priceLabel(p)}>
              {a.name}
            </FilterRow>
          );
        })}
      </FilterGroup>
    </div>
  );
}

/** Stops shown as a route line with 0, 1 or 2 stop dots (same 28px slot as the time icons and airline logos). */
function StopsGlyph({ n }: { n: number }) {
  const dots = n === 0 ? [] : n === 1 ? [12] : [9, 15];
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <path d="M3 12h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="3" cy="12" r="2" fill="currentColor" />
      <circle cx="21" cy="12" r="2" fill="currentColor" />
      {dots.map((x) => (
        <circle key={x} cx={x} cy="12" r="2.6" fill="var(--color-surface)" stroke="currentColor" strokeWidth="1.8" />
      ))}
    </svg>
  );
}

export const filterCount = (offers: flights.FlightOffer[], f: Filters) => applyFilters(offers, f).filter((o) => !o.soldOut).length;
