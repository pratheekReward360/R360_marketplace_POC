'use client';

import { CalendarDays, List, Map as MapIcon, MapPin, Pencil, SlidersHorizontal, Users, X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hotels, isApiError } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { AhaTip, Button, Card, Chip, ChipRow, Coin, EmptyState, ErrorState, PageHeader, Segmented, Select, Sheet, Skeleton } from '@/components/ui';
import { PageTransition } from './bits';
import { CityMap, type MapPin as Pin } from './city-map';
import { ClearFilters, FilterPanel, type Facets } from './filters';
import { HotelCard, MapCard } from './hotel-card';
import { CITY_NAMES, NO_FILTERS, SORT_LABEL, SORTS, cityName, countFilters, defaultStay, fmtRange, fmtStayDay, guestsLabel, nightsBetween, nightsLabel, priceLabel, ptsCompact, resultsParsers, type Filters, type SortKey } from './lib';
import { ModifySheet, type StayInput } from './modify-sheet';

type SearchOut = NonNullable<ReturnType<typeof useApi<typeof hotels.search>>['data']>;

function toQuery(city: string, checkIn: string, checkOut: string, rooms: number, guests: number, sort: SortKey, f: Filters) {
  return {
    city,
    in: checkIn,
    out: checkOut,
    rooms,
    guests,
    sort,
    maxPoints: f.max ?? undefined,
    stars: f.stars.length ? f.stars : undefined,
    minRating: f.rating ?? undefined,
    amenities: f.am.length ? (f.am as hotels.Amenity[]) : undefined,
    freeCancellation: f.fc ? 'true' : undefined,
    breakfast: f.bf ? 'true' : undefined,
  };
}

export function HotelResults() {
  const [p, setP] = useQueryStates(resultsParsers, { history: 'replace', scroll: false });
  const defaults = useClientValue(defaultStay);
  const city = p.city.toUpperCase();
  const checkIn = p.in ?? defaults?.in ?? null;
  const checkOut = p.out ?? defaults?.out ?? null;
  const rooms = Math.max(1, Math.min(5, p.rooms));
  const guests = Math.max(rooms, Math.min(12, p.guests));
  const filters: Filters = { max: p.max, stars: p.stars ?? [], rating: p.rating, am: p.am ?? [], fc: !!p.fc, bf: !!p.bf };
  const ready = !!checkIn && !!checkOut;
  const query = toQuery(city, checkIn ?? '', checkOut ?? '', rooms, guests, p.sort, filters);
  const { data, error, refetch, isFetching } = useApi(hotels.search, { query }, { enabled: ready, placeholderData: (prev) => (prev?.city.code === city ? prev : undefined) });
  const { data: w } = useWallet();
  const desktop = useIsDesktop();
  const [modify, setModify] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const setFilters = (f: Filters) => setP({ max: f.max, stars: f.stars.length ? f.stars : null, rating: f.rating, am: f.am.length ? f.am : null, fc: f.fc || null, bf: f.bf || null });
  const applyStay = (s: StayInput) => {
    setModify(false);
    setP({ city: s.city, in: s.in, out: s.out, rooms: s.rooms, guests: s.guests });
  };
  const name = data?.city.name ?? cityName(city);
  const stayInput: StayInput = { city, in: checkIn ?? '', out: checkOut ?? '', rooms, guests };
  const nFilters = countFilters(filters);
  const view = p.view;
  // Nothing to sort or filter (unknown city, bad dates, error, or a city with no stays): the state gets the full width.
  const nothingToSort = (!!error && !data) || (!!data && data.city.hotels === 0);
  const unknown = !data && isApiError(error) && error.code === 'unknown_city';
  // Nothing to sort or map when the filters leave no stays (still loading counts as "has results").
  const hasResults = !data || data.total > 0;
  // Web map view is a mode: the toolbar sticks under the site header and the map fills the rest of the screen.
  const toolbar = useRef<HTMLDivElement>(null);
  const hasData = !!data;
  useEffect(() => {
    if (view !== 'map' || !desktop || !hasData) return;
    const el = toolbar.current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 121, behavior: 'smooth' });
  }, [view, desktop, hasData]);
  const showRail = view === 'list';
  const bodyEl = (
    <Body
      data={data}
      error={error}
      ready={ready}
      refetch={refetch}
      fetching={isFetching}
      filters={filters}
      onFilters={setFilters}
      onDates={(a, b) => setP({ in: a, out: b })}
      onCity={(c) => setP({ city: c })}
      onModify={() => setModify(true)}
      view={view}
      desktop={desktop}
      active={active}
      setActive={setActive}
      balance={w?.points ?? null}
      city={city}
      name={name}
    />
  );

  return (
    <PageTransition>
      {unknown ? (
        // Not a city we know: a calm header, no accent on the bad news and no search bar pretending a search happened.
        <PageHeader back={{ href: '/travel', label: 'Travel' }} eyebrow="Travel EDGE" lead="Find a " accent="stay" phoneTitle="Stays" band />
      ) : (
        <PageHeader back={{ href: '/travel', label: 'Travel' }} eyebrow="Travel EDGE" lead="Stays in " accent={name} phoneTitle={`Stays in ${name}`} band>
          {ready ? <SummaryBar city={name} checkIn={checkIn} checkOut={checkOut} rooms={rooms} guests={guests} onEdit={() => setModify(true)} /> : <Skeleton className="mt-4 h-12 w-full rounded-full lg:mt-6 lg:h-[72px] lg:rounded-xl" />}
        </PageHeader>
      )}

      <div className="container-edge pb-tabbar lg:pb-16 lg:pt-8">
        {nothingToSort ? (
          bodyEl
        ) : (
          <div className={cn('lg:grid lg:gap-8', showRail ? 'lg:grid-cols-[288px_minmax(0,1fr)]' : 'lg:grid-cols-1')}>
            {/* Web: filters rail (list view). It scrolls with the page so nothing is ever cut off. */}
            {showRail && (
              <aside className="self-start max-lg:hidden">
                <Card className="p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="t-h4 text-ink">Filters</p>
                    <ClearFilters value={filters} onClear={setFilters} />
                  </div>
                  {data ? <FilterPanel value={filters} onChange={setFilters} facets={data.facets} live /> : <RailSkeleton />}
                </Card>
              </aside>
            )}

            <div className="min-w-0">
              {/* Phone: filters, map, sort — sticky under the app bar */}
              <div className="sticky top-14 z-30 -mx-4 bg-canvas/95 px-4 pb-3 pt-1 backdrop-blur-md lg:hidden">
                <ChipRow>
                  <Chip selected={nFilters > 0} onClick={() => setSheet(true)} icon={<SlidersHorizontal className="size-4" />} count={nFilters || undefined}>
                    Filters
                  </Chip>
                  {hasResults && (
                    <>
                      <Chip onClick={() => setP({ view: 'map' })} icon={<MapIcon className="size-4" />}>
                        Map
                      </Chip>
                      <span className="my-1.5 w-px shrink-0 bg-line-strong" aria-hidden />
                      {(['recommended', 'price_asc', 'rating', 'stars'] as SortKey[]).map((s) => (
                        <Chip key={s} selected={p.sort === s} onClick={() => setP({ sort: s })}>
                          {SORT_LABEL[s]}
                        </Chip>
                      ))}
                    </>
                  )}
                </ChipRow>
              </div>

              {/* Web: count, sort, view */}
              {/* Nothing to count, sort or map when the filters leave no stays: the empty state says it all. */}
              <div ref={toolbar} className={cn('mb-5 hidden items-center justify-between gap-6', hasResults && 'lg:flex', view === 'map' && 'lg:sticky lg:top-[121px] lg:z-20 lg:-mx-2 lg:mb-3 lg:bg-canvas lg:px-2 lg:py-3')}>
                <div>
                  <div className="t-h4 text-ink">{data ? `${data.total} ${data.total === 1 ? 'stay' : 'stays'} in ${name}` : <Skeleton className="h-6 w-48" />}</div>
                  <p className="mt-0.5 t-body-s text-ink-3">Prices include taxes · zero convenience fee</p>
                </div>
                <div className="flex items-center gap-3">
                  {view === 'map' && (
                    <Button variant="secondary" leading={<SlidersHorizontal className="size-4" />} onClick={() => setSheet(true)}>
                      Filters{nFilters ? ` · ${nFilters}` : ''}
                    </Button>
                  )}
                  {hasResults && <Select aria-label="Sort by" value={p.sort} onChange={(e) => setP({ sort: e.target.value as SortKey })} options={SORTS.map((s) => ({ value: s, label: `Sort: ${SORT_LABEL[s]}` }))} className="w-[230px]" />}
                  {hasResults && <Segmented
                    value={view}
                    onChange={(v) => setP({ view: v })}
                    options={[
                      { value: 'list', label: <span className="flex items-center gap-1.5"><List className="size-4" />List</span> },
                      { value: 'map', label: <span className="flex items-center gap-1.5"><MapIcon className="size-4" />Map</span> },
                    ]}
                  />}
                </div>
              </div>

              {bodyEl}
            </div>
          </div>
        )}
      </div>

      {/* Phone map view: back to the list */}
      {view === 'map' && data && data.items.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom))] z-40 flex justify-center lg:hidden">
          <button type="button" onClick={() => setP({ view: 'list' })} className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-bold text-white shadow-overlay transition active:scale-95">
            <List className="size-[18px]" />
            List
          </button>
        </div>
      )}

      {data && <FiltersSheet open={sheet} onOpenChange={setSheet} value={filters} facets={data.facets} onApply={(f) => (setFilters(f), setSheet(false))} base={{ city, checkIn: checkIn!, checkOut: checkOut!, rooms, guests, sort: p.sort }} />}
      <ModifySheet
        open={modify}
        onOpenChange={setModify}
        initial={stayInput}
        onApply={applyStay}
        description={nFilters ? 'Your filters stay on. Weekend nights cost a little more.' : undefined}
      />
    </PageTransition>
  );
}

/* ---------------- Body: states, list, map ---------------- */

function Body({
  data,
  error,
  ready,
  refetch,
  fetching,
  filters,
  onFilters,
  onDates,
  onCity,
  onModify,
  view,
  desktop,
  active,
  setActive,
  balance,
  city,
  name,
}: {
  data: SearchOut | undefined;
  error: unknown;
  ready: boolean;
  refetch: () => void;
  fetching: boolean;
  filters: Filters;
  onFilters: (f: Filters) => void;
  onDates: (a: string, b: string) => void;
  onCity: (c: string) => void;
  onModify: () => void;
  view: 'list' | 'map';
  desktop: boolean;
  active: string | null;
  setActive: (id: string | null) => void;
  balance: number | null;
  city: string;
  name: string;
}) {
  if (error && !data) {
    if (isApiError(error) && error.code === 'unknown_city') return <OtherCities title={`We don’t have stays in ${name} yet`} body="Pick another city — every stay can be paid with points." onCity={onCity} exclude={city} />;
    if (isApiError(error) && error.code === 'invalid_dates')
      return <EmptyState icon={<CalendarDays />} title="Those dates don’t work" body={error.message} action={<Button onClick={onModify}>Change dates</Button>} />;
    return <ErrorState error={error} onRetry={refetch} />;
  }
  if (!ready || !data) return <ListSkeleton />;
  if (data.city.hotels === 0) return <OtherCities title={`We’re adding stays in ${name}`} body="Hotels here are coming soon. Meanwhile, these cities are ready to book with points." onCity={onCity} exclude={city} />;

  const tip = data.tip && (
    <AhaTip
      className="mb-5"
      action={
        data.tip.action
          ? {
              label: data.tip.action.label,
              onClick: () => {
                const a = data.tip!.action!;
                if (a.kind === 'dates') onDates(a.in, a.out);
                else onFilters({ ...filters, [a.filter === 'freeCancellation' ? 'fc' : 'bf']: true });
              },
            }
          : undefined
      }
    >
      {data.tip.text}
    </AhaTip>
  );

  if (data.items.length === 0) {
    // Name every filter that's on, so one tap removes just the one that's in the way.
    const on = activeFilters(filters, data);
    const stays = `${data.city.hotels} ${data.city.hotels === 1 ? 'stay' : 'stays'}`;
    const all = `${stays} in ${name}`;
    return (
      <EmptyState
        icon={<SlidersHorizontal />}
        title="No stays match your filters"
        body={on.length === 1 ? `“${on[0]!.label}” hides all ${all}.` : `These filters hide all ${all}. Tap one to remove it.`}
        action={
          on.length === 1 ? (
            <Button onClick={() => onFilters(NO_FILTERS)}>Show all {stays}</Button>
          ) : (
            <div className="flex flex-col items-center gap-5">
              <ul className="flex max-w-[520px] flex-wrap justify-center gap-2" aria-label="Filters that are on">
                {on.map((f) => (
                  <li key={f.key}>
                    <Chip onClick={() => onFilters(f.without)}>
                      <span className="sr-only">Remove filter: </span>
                      {f.label}
                      <X className="size-3.5 text-ink-3" aria-hidden />
                    </Chip>
                  </li>
                ))}
              </ul>
              <Button variant="secondary" onClick={() => onFilters(NO_FILTERS)}>
                Clear all filters
              </Button>
            </div>
          )
        }
      />
    );
  }

  return (
    <div className={cn('transition-opacity duration-200', fetching && 'opacity-60')} aria-busy={fetching}>
      <p className="mb-3 t-body-s text-ink-3 lg:hidden">
        {data.total} {data.total === 1 ? 'stay' : 'stays'} · prices include taxes · zero convenience fee
      </p>
      {view === 'list' && tip}
      {view === 'list' ? (
        <div className="grid gap-4 lg:gap-5">
          {data.items.map((h, i) => (
            <HotelCard key={h.id} h={h} balance={balance} priority={i < 2} onModify={onModify} />
          ))}
          <p className="pt-2 text-center t-caption text-ink-3">That’s every stay in {name} for your dates.</p>
        </div>
      ) : desktop ? (
        <WebMap data={data} active={active} setActive={setActive} />
      ) : (
        <PhoneMap data={data} active={active} setActive={setActive} onModify={onModify} />
      )}
    </div>
  );
}

/** The filters that are on, each with a label and the filters without it. */
function activeFilters(f: Filters, data: SearchOut) {
  const out: { key: string; label: string; without: Filters }[] = [];
  if (f.max) out.push({ key: 'max', label: priceLabel(f.max, data.facets.price), without: { ...f, max: null } });
  for (const n of f.stars) out.push({ key: `s${n}`, label: `${n}-star`, without: { ...f, stars: f.stars.filter((x) => x !== n) } });
  if (f.rating) out.push({ key: 'rating', label: data.facets.ratings.find((r) => r.value === f.rating)?.label ?? `Rated ${f.rating}+`, without: { ...f, rating: null } });
  for (const a of f.am) out.push({ key: `a${a}`, label: data.facets.amenities.find((x) => x.value === a)?.label ?? a, without: { ...f, am: f.am.filter((x) => x !== a) } });
  if (f.fc) out.push({ key: 'fc', label: 'Free cancellation', without: { ...f, fc: false } });
  if (f.bf) out.push({ key: 'bf', label: 'Breakfast included', without: { ...f, bf: false } });
  return out;
}

function pinsFor(data: SearchOut, active: string | null, onPick: (id: string) => void, onHover?: (id: string | null) => void): Pin[] {
  return data.items.map((h) => ({
    id: h.id,
    x: h.map.x,
    y: h.map.y,
    // A sold-out stay is a quiet grey dot (no price to show); its card says why.
    kind: h.soldOut ? 'dot' : 'price',
    active: h.id === active,
    title: h.soldOut ? `${h.name}, sold out for your dates` : `${h.name}, ${fmtNum(h.nightly.points)} pts a night`,
    w: ptsCompact(h.nightly.points).length * 9 + 46,
    label: (
      <>
        <Coin size={14} />
        {ptsCompact(h.nightly.points)}
      </>
    ),
    onClick: () => onPick(h.id),
    onHover: onHover ? (on) => onHover(on ? h.id : null) : undefined,
  }));
}

function WebMap({ data, active, setActive }: { data: SearchOut; active: string | null; setActive: (id: string | null) => void }) {
  const pick = (id: string) => {
    setActive(id);
    document.getElementById(`map-card-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  return (
    <div className="grid grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-6">
      <div className="space-y-3">
        {data.items.map((h, i) => (
          <MapCard key={h.id} h={h} active={active === h.id} onSelect={() => setActive(h.id)} priority={i < 3} />
        ))}
      </div>
      <div className="sticky top-[197px] h-[calc(100dvh-213px)] min-h-[480px] overflow-hidden rounded-xl border border-line shadow-card">
        <CityMap city={data.city.code} label={`Map of stays in ${data.city.name}`} pins={pinsFor(data, active, pick)} className="absolute inset-0" />
      </div>
    </div>
  );
}

function PhoneMap({ data, active, setActive, onModify }: { data: SearchOut; active: string | null; setActive: (id: string | null) => void; onModify: () => void }) {
  const rail = useRef<HTMLDivElement>(null);
  const current = active && data.items.some((h) => h.id === active) ? active : data.items[0]?.id ?? null;
  const pick = (id: string) => {
    setActive(id);
    document.getElementById(`map-card-${id}`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  };
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const mid = el.scrollLeft + el.clientWidth / 2;
        let best: string | null = null;
        let dist = Infinity;
        for (const c of Array.from(el.children) as HTMLElement[]) {
          const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
          if (d < dist) {
            dist = d;
            best = c.dataset.id ?? null;
          }
        }
        if (best) setActive(best);
      }, 120);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [setActive]);
  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 bg-canvas">
      <CityMap city={data.city.code} label={`Map of stays in ${data.city.name}`} pins={pinsFor(data, current, pick)} pad={{ t: 64, r: 0, b: 212, l: 0 }} autoTurn className="absolute inset-0" />
      <button type="button" onClick={onModify} className="absolute inset-x-4 top-3 flex h-12 items-center gap-3 rounded-full bg-white px-4 text-left shadow-raised ring-1 ring-line">
        <MapPin className="size-4 shrink-0 text-burgundy" />
        <span className="min-w-0 flex-1 truncate t-body-s">
          <span className="font-bold text-ink">{data.city.name}</span>
          <span className="text-ink-2">
            {' '}
            · {fmtRange(data.stay.checkIn, data.stay.checkOut)} · {data.total} {data.total === 1 ? 'stay' : 'stays'}
          </span>
        </span>
        <Pencil className="size-4 shrink-0 text-ink-3" />
      </button>
      <div ref={rail} className="no-scrollbar absolute inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
        {data.items.map((h, i) => (
          <div key={h.id} data-id={h.id} className="w-[86%] max-w-[360px] shrink-0 snap-center">
            <MapCard h={h} active={current === h.id} className="shadow-raised" priority={i < 2} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Search summary ---------------- */

function SummaryBar({ city, checkIn, checkOut, rooms, guests, onEdit }: { city: string; checkIn: string; checkOut: string; rooms: number; guests: number; onEdit: () => void }) {
  const nights = nightsBetween(checkIn, checkOut);
  return (
    <>
      <button type="button" onClick={onEdit} className="mt-4 flex h-12 w-full items-center gap-3 rounded-full bg-white px-4 text-left shadow-card ring-1 ring-line transition active:scale-[.99] lg:hidden">
        <MapPin className="size-4 shrink-0 text-burgundy" />
        <span className="min-w-0 flex-1 truncate t-body-s">
          <span className="font-bold text-ink">{city}</span>
          <span className="text-ink-2"> · {fmtRange(checkIn, checkOut)} · {guests} {guests === 1 ? 'guest' : 'guests'}</span>
        </span>
        <Pencil className="size-4 shrink-0 text-ink-3" />
        <span className="sr-only">Modify search</span>
      </button>
      <div className="mt-6 hidden items-stretch overflow-hidden rounded-xl border border-line bg-white shadow-card lg:flex">
        <Seg icon={<MapPin className="size-4" />} label="City" value={city} onClick={onEdit} />
        <Seg icon={<CalendarDays className="size-4" />} label="Check-in" value={fmtStayDay(checkIn)} onClick={onEdit} />
        <Seg icon={<CalendarDays className="size-4" />} label={`Check-out · ${nightsLabel(nights)}`} value={fmtStayDay(checkOut)} onClick={onEdit} />
        <Seg icon={<Users className="size-4" />} label="Rooms and guests" value={guestsLabel(rooms, guests)} onClick={onEdit} />
        <div className="flex items-center p-2.5">
          <Button size="lg" onClick={onEdit} leading={<Pencil className="size-4" />}>
            Modify search
          </Button>
        </div>
      </div>
    </>
  );
}

function Seg({ icon, label, value, onClick }: { icon: ReactNode; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 flex-1 flex-col justify-center border-r border-line px-5 py-3 text-left transition hover:bg-canvas/60">
      <span className="flex items-center gap-1.5 t-micro font-semibold text-ink-3">
        <span className="text-burgundy">{icon}</span>
        {label}
      </span>
      <span className="mt-0.5 truncate t-body font-bold text-ink">{value}</span>
    </button>
  );
}

/* ---------------- Phone filters sheet (draft + live count) ---------------- */

function FiltersSheet({
  open,
  onOpenChange,
  value,
  facets,
  onApply,
  base,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: Filters;
  facets: Facets;
  onApply: (f: Filters) => void;
  base: { city: string; checkIn: string; checkOut: string; rooms: number; guests: number; sort: SortKey };
}) {
  const [draft, setDraft] = useState(value);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  const { data, isFetching } = useApi(hotels.search, { query: toQuery(base.city, base.checkIn, base.checkOut, base.rooms, base.guests, base.sort, draft) }, { enabled: open, placeholderData: (prev) => prev });
  const n = data?.total;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Filters"
      footer={
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => setDraft(NO_FILTERS)} disabled={!countFilters(draft)}>
            Clear all
          </Button>
          <Button full size="lg" loading={isFetching && n === undefined} onClick={() => onApply(draft)} disabled={n === 0}>
            {n === undefined ? 'Show stays' : n === 0 ? 'No stays match' : `Show ${n} ${n === 1 ? 'stay' : 'stays'}`}
          </Button>
        </div>
      }
    >
      <FilterPanel value={draft} onChange={setDraft} facets={facets} />
    </Sheet>
  );
}

/* ---------------- Empty / other cities ---------------- */

function OtherCities({ title, body, onCity, exclude }: { title: string; body: string; onCity: (c: string) => void; exclude: string }) {
  const { data } = useApi(hotels.cities, undefined, { staleTime: 5 * 60_000 });
  const list = (data ?? []).filter((c) => c.hotels > 0 && c.code !== exclude);
  return (
    <EmptyState
      icon={<MapPin />}
      title={title}
      body={body}
      action={
        <div className="flex max-w-[520px] flex-wrap justify-center gap-2">
          {(list.length ? list : Object.entries(CITY_NAMES).slice(0, 4).map(([code, name]) => ({ code, name, hotels: 0 }))).map((c) => (
            <Chip key={c.code} onClick={() => onCity(c.code)} count={c.hotels || undefined}>
              {c.name}
            </Chip>
          ))}
        </div>
      }
    />
  );
}

/* ---------------- Skeletons ---------------- */

function RailSkeleton() {
  return (
    <div className="space-y-6">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-line bg-white lg:flex-row">
      <Skeleton className="aspect-[16/10] w-full rounded-none sm:aspect-[16/8] lg:aspect-auto lg:h-[252px] lg:w-[340px]" />
      <div className="flex flex-1 flex-col gap-3 p-4 lg:px-6 lg:py-5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-6 w-40" />
        <div className="mt-auto flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-28" />
          </div>
          <div className="space-y-2">
            <Skeleton className="ml-auto h-7 w-36" />
            <Skeleton className="ml-auto h-3.5 w-28" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 lg:gap-5" aria-label="Loading stays">
      <Skeleton className="h-[54px] w-full rounded-lg" />
      {[0, 1, 2].map((i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-9 w-64" />
        <Skeleton className="mt-6 h-12 w-full rounded-full lg:h-[72px] lg:rounded-xl" />
      </div>
      <div className="container-edge lg:grid lg:grid-cols-[288px_minmax(0,1fr)] lg:gap-8">
        <div className="max-lg:hidden">
          <Skeleton className="h-[520px] w-full rounded-lg" />
        </div>
        <ListSkeleton />
      </div>
    </div>
  );
}
