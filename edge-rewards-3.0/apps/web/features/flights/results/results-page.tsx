'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Check, Pencil, Plane, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { flights, isApiError } from '@edge/api';
import { fmtNum, isoDay } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { AhaTip, BrandLogo, Button, Card, Chip, EmptyState, ErrorState, PageHeader, Sheet, Skeleton } from '@/components/ui';
import { TravelSearchPanel } from '../search/search-panel';
import { EDGE_FADE, SELECTED, addDays, apiPax, cabinLabel, clock, dayLabel, nextSaturday, paxCount, paxLabel, paxQuery, readSearch, resultsHref, type SearchState } from '../lib';
import { PageMotion } from '../page-motion';
import { DateStrip } from './date-strip';
import { FlightDetailsSheet } from './details-sheet';
import { FlightCard, FlightCardSkeleton } from './flight-card';
import { FilterPanel, SORTS, SORT_LABEL, applyFilters, filterCount, sortHints, useFlightFilters } from './filters';

export function FlightResultsPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const desktop = useIsDesktop();
  const fallback = useClientValue(() => nextSaturday(14));
  const today = useClientValue(() => isoDay(new Date()));
  const s = readSearch(sp, fallback);

  // No date in the link: settle on the default (next Saturday ≥ 2 weeks out) and write it into the URL.
  useEffect(() => {
    if (!sp.get('date') && s) router.replace(resultsHref(s), { scroll: false });
  }, [sp, s, router]);

  const outId = sp.get('out');
  const step: 'out' | 'ret' = s?.ret && outId ? 'ret' : 'out';
  const q = s ? (step === 'out' ? { from: s.from, to: s.to, date: s.date } : { from: s.to, to: s.from, date: s.ret! }) : { from: 'BOM', to: 'GOI', date: '2026-01-01' };
  const window_ = s?.ret ? (step === 'out' ? { ret: s.ret, notAfter: addDays(s.ret, -1) } : { notBefore: addDays(s.date, 1) }) : {};
  const res = useApi(flights.search, { query: { ...q, cabin: s?.cabin ?? 'economy', ...apiPax(s?.pax ?? { adults: 1, children: 0, infants: 0 }), ...window_ } }, { enabled: !!s, placeholderData: keepPreviousData });
  const onward = useApi(flights.offer, { params: { id: outId ?? '' }, query: apiPax(s?.pax ?? { adults: 1, children: 0, infants: 0 }) }, { enabled: step === 'ret' && !!outId });
  const { data: ap } = useApi(flights.airports, undefined, { staleTime: 5 * 60_000 });
  const cityOf = (c: string) => ap?.airports.find((a) => a.code === c)?.city ?? c;

  const { f, set, active, clear } = useFlightFilters();
  const [details, setDetails] = useState<flights.FlightOffer | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [retPick, setRetPick] = useState<string | null>(null);
  useEffect(() => {
    setRetPick(null);
  }, [outId, s?.ret]);

  const offers = res.data?.offers ?? [];
  const list = useMemo(() => applyFilters(offers, f), [offers, f]);
  const hints = useMemo(() => sortHints(offers, f, f.unit), [offers, f]);
  const stale = res.isPlaceholderData;

  if (!s) return <ResultsSkeleton />;

  const replace = (patch: Partial<SearchState>, extra = '') => router.replace(resultsHref({ ...s, ...patch }, extra), { scroll: false });
  const pickDate = (d: string) => {
    if (step === 'out') {
      const ret = s.ret && s.ret < d ? null : s.ret;
      replace({ date: d, ret: s.ret ? (ret ?? d) : null });
    } else replace({ ret: d }, `&out=${outId}`);
  };
  const bookHref = (o: flights.FlightOffer) => `/travel/flights/book/${o.id}?${paxQuery(s.pax)}`;
  const chooseOnward = (o: flights.FlightOffer) => {
    router.push(resultsHref(s, `&out=${o.id}`), { scroll: true });
  };
  const retOffer = offers.find((o) => o.id === retPick) ?? null;
  const fromCity = res.data && step === 'out' ? res.data.from.city : cityOf(s.from);
  const toCity = res.data && step === 'out' ? res.data.to.city : cityOf(s.to);
  const people = paxCount(s.pax);

  const header = (
    <PageHeader
      back={{ href: '/travel', label: 'Travel EDGE' }}
      eyebrow="Travel EDGE · Flights"
      lead={`${fromCity} to `}
      accent={toCity}
      phoneTitle={`${s.from} → ${s.to}`}
      sub={
        <span>
          {s.ret ? `${dayLabel(s.date)} – ${dayLabel(s.ret)}` : dayLabel(s.date)} · {paxLabel(s.pax)} · {cabinLabel(s.cabin)}
        </span>
      }
      actions={
        <Button variant="secondary" size="md" leading={editing ? <X className="size-4" /> : <Pencil className="size-4" />} onClick={() => setEditing((v) => !v)}>
          {editing ? 'Close' : 'Modify search'}
        </Button>
      }
      phoneActions={[{ icon: <Pencil />, label: 'Modify search', onClick: () => setEditing(true) }]}
    >
      {editing && desktop && (
        <Card className="mt-6 p-5">
          <TravelSearchPanel key={sp.toString()} variant="modify" initial={s} onDone={() => setEditing(false)} />
        </Card>
      )}
    </PageHeader>
  );

  const error = res.error;
  const bodyState = error ? (
    isApiError(error) && error.status < 500 ? (
      <EmptyState icon={<SearchX />} title="Let’s fix that search" body={error.message} action={<Button onClick={() => setEditing(true)}>Change search</Button>} />
    ) : (
      <div className="py-6">
        <ErrorState error={error} onRetry={() => res.refetch()} />
      </div>
    )
  ) : res.data && !offers.length ? (
    <EmptyState
      icon={<Plane />}
      title="No flights on this route yet"
      body={res.data.from.countryCode !== 'IN' ? `We don’t fly ${fromCity} to ${toCity}. Flights from ${fromCity} go to cities in India.` : `We don’t fly ${fromCity} to ${toCity} yet. These routes are open.`}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {['BOM', 'DEL', 'BLR']
            .filter((c) => c !== s.from && c !== s.to)
            .map((c) => (
              <Link key={c} href={resultsHref({ ...s, to: c, ret: null })} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 t-body-s font-bold text-burgundy ring-1 ring-inset ring-line transition hover:ring-burgundy">
                {fromCity} <ArrowRight className="size-4" /> {cityOf(c)}
              </Link>
            ))}
        </div>
      }
    />
  ) : null;

  return (
    <PageMotion>
      {header}
      <div className={cn('container-edge lg:pb-16', step === 'ret' ? 'pb-[132px] lg:pb-32' : 'pb-12')}>
        {s.ret && <TripSteps step={step} s={s} onward={onward.data?.offer ?? null} onChange={() => router.push(resultsHref(s), { scroll: true })} cityOf={cityOf} />}

        {today && !error && !(res.data && !offers.length) && (
          <div className="mb-4 lg:mb-6">
            <DateStrip from={q.from} to={q.to} date={q.date} min={step === 'ret' ? s.date : today} max={step === 'out' ? s.ret : null} cabin={s.cabin} onPick={pickDate} unit={f.unit} />
          </div>
        )}

        {/* Phone: filters first, then sort */}
        {!bodyState && (
        <div className="sticky top-14 z-30 -mx-4 mb-3 flex items-center gap-1 bg-canvas/95 py-1.5 pr-4 backdrop-blur lg:hidden">
          <div role="radiogroup" aria-label="Sort flights" className={cn('no-scrollbar -my-1.5 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 py-1.5', EDGE_FADE)}>
            {SORTS.map((k) => (
              <Chip key={k} selected={f.sort === k} onClick={() => set({ sort: k })}>
                {SORT_LABEL[k]}
              </Chip>
            ))}
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label={active ? `Filters, ${active} on` : 'Filters'} className={cn('relative grid size-11 shrink-0 place-items-center rounded-full transition active:scale-95', active ? 'bg-burgundy text-white shadow-cta' : 'bg-white text-ink-2 ring-1 ring-inset ring-line')}>
            <SlidersHorizontal className="size-5" />
            {active > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] font-bold text-burgundy ring-2 ring-burgundy">{active}</span>}
          </button>
        </div>
        )}

        {bodyState ?? (
          <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
            <aside className="hidden lg:block">
              <div className={cn('sticky top-[136px] overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface p-5 pb-0 shadow-card [scrollbar-width:thin]', step === 'ret' ? 'max-h-[calc(100dvh-248px)]' : 'max-h-[calc(100dvh-152px)]')}>
                {res.data ? <FilterPanel offers={offers} airlines={res.data.airlines} f={f} set={set} onClear={clear} active={active} /> : <FiltersSkeleton />}
                <div aria-hidden className="pointer-events-none sticky bottom-0 -mx-5 h-6 bg-gradient-to-t from-surface to-surface/0" />
              </div>
            </aside>

            <div className="min-w-0">
              <div className="mb-4 hidden grid-cols-4 overflow-hidden rounded-lg border border-line bg-surface shadow-card lg:grid" role="tablist" aria-label="Sort flights">
                {SORTS.map((k, i) => {
                  const on = f.sort === k;
                  return (
                    <button key={k} type="button" role="tab" aria-selected={on} onClick={() => set({ sort: k })} className={cn('relative px-4 py-3 text-left transition-colors hover:bg-canvas/60', i > 0 && 'border-l border-line')}>
                      <span className={cn('block t-body-s font-bold', on ? 'text-burgundy' : 'text-ink-2')}>{SORT_LABEL[k]}</span>
                      <span className="block t-num t-caption text-ink-3">{hints ? hints[k] : res.data ? '—' : <Skeleton className="mt-1 h-3 w-16" />}</span>
                      {on && <motion.span layoutId="sort-underline" className="absolute inset-x-0 bottom-0 h-[3px] bg-burgundy" />}
                    </button>
                  );
                })}
              </div>

              {res.data?.aha && list.length > 0 && !(res.data.aha.date && ((step === 'out' && s.ret && res.data.aha.date >= s.ret) || (step === 'ret' && res.data.aha.date <= s.date))) && (
                <AhaTip className="mb-4" action={res.data.aha.date ? { label: 'Switch', onClick: () => pickDate(res.data!.aha!.date!) } : undefined}>
                  {res.data.aha.text}
                </AhaTip>
              )}

              {res.data && (
                <p className="mb-3 t-caption text-ink-3">
                  {step === 'ret' ? 'Return flights' : s.ret ? 'Onward flights' : 'Flights'} · {fmtNum(filterCount(offers, f))} of {fmtNum(offers.filter((o) => !o.soldOut).length)} · prices per adult, taxes included
                </p>
              )}

              {!res.data ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <FlightCardSkeleton key={i} />
                  ))}
                </div>
              ) : !list.length ? (
                <Card>
                  <EmptyState icon={<SlidersHorizontal />} title="No flights match your filters" body="Try fewer stops, another time of day or more airlines." action={<Button onClick={clear}>Clear filters</Button>} />
                </Card>
              ) : (
                <div className={cn('space-y-3 transition-opacity', stale && 'opacity-60')}>
                  {list.map((o, i) => (
                    <motion.div key={o.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.035, duration: 0.28 }}>
                      {step === 'out' && !s.ret ? (
                        <FlightCard offer={o} unit={f.unit} href={bookHref(o)} onDetails={() => setDetails(o)} />
                      ) : step === 'out' ? (
                        <FlightCard offer={o} unit={f.unit} onSelect={() => chooseOnward(o)} onDetails={() => setDetails(o)} />
                      ) : (
                        <FlightCard offer={o} unit={f.unit} selected={retPick === o.id} onSelect={() => setRetPick(o.id)} onDetails={() => setDetails(o)} />
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {step === 'ret' && !error && <RoundTripBar onward={onward.data?.offer ?? null} ret={retOffer} people={people} unit={f.unit} href={onward.data && retOffer ? `/travel/flights/book/${onward.data.offer.id}?ret=${retOffer.id}&${paxQuery(s.pax)}` : null} />}

      <FlightDetailsSheet
        offer={details}
        open={!!details}
        onOpenChange={(v) => !v && setDetails(null)}
        footer={
          details && !details.soldOut ? (
            step === 'out' && !s.ret ? (
              <Button full size="lg" href={bookHref(details)} transitionTypes={['nav-forward']} trailing={<ArrowRight className="size-5" />}>
                Choose this flight
              </Button>
            ) : (
              <Button full size="lg" onClick={() => (step === 'out' ? chooseOnward(details) : setRetPick(details.id), setDetails(null))}>
                {step === 'out' ? 'Choose as onward flight' : 'Choose as return flight'}
              </Button>
            )
          ) : undefined
        }
      />

      <Sheet
        open={filtersOpen && !desktop}
        onOpenChange={setFiltersOpen}
        title="Filters"
        footer={
          <div className="grid grid-cols-[auto_1fr] gap-3">
            <Button size="lg" variant="secondary" disabled={!active} onClick={clear}>
              Clear all
            </Button>
            <Button size="lg" onClick={() => setFiltersOpen(false)}>
              Show {fmtNum(filterCount(offers, f))} {filterCount(offers, f) === 1 ? 'flight' : 'flights'}
            </Button>
          </div>
        }
      >
        {res.data && <FilterPanel bare offers={offers} airlines={res.data.airlines} f={f} set={set} onClear={clear} active={active} />}
      </Sheet>

      <Sheet open={editing && !desktop} onOpenChange={setEditing} title="Change search">
        <TravelSearchPanel key={sp.toString()} variant="modify" initial={s} onDone={() => setEditing(false)} />
      </Sheet>
    </PageMotion>
  );
}

/* ---------------- Round trip ---------------- */

function TripSteps({ step, s, onward, onChange, cityOf }: { step: 'out' | 'ret'; s: SearchState; onward: flights.FlightOffer | null; onChange: () => void; cityOf: (c: string) => string }) {
  const item = (n: number, on: boolean, done: boolean, title: ReactNode, sub: ReactNode, action?: ReactNode) => (
    <div onClick={action ? onChange : undefined} className={cn('flex min-w-0 items-center gap-2.5 rounded-lg bg-white px-3 py-2.5 ring-inset transition lg:gap-3 lg:px-4 lg:py-3', on ? SELECTED : 'ring-1 ring-line', action && 'cursor-pointer max-lg:active:bg-canvas/60')}>
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold', done ? 'bg-burgundy text-white' : on ? 'bg-white text-burgundy ring-2 ring-burgundy' : 'bg-white text-ink-3 ring-1 ring-line-strong')}>{done ? <Check className="size-4" strokeWidth={3} /> : n}</span>
      <div className="min-w-0 flex-1">
        <p className={cn('truncate t-body-s font-bold', on || done ? 'text-ink' : 'text-ink-3')}>{title}</p>
        <div className="truncate t-caption text-ink-3">{sub}</div>
      </div>
      {action}
    </div>
  );
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 lg:mb-6 lg:gap-3">
      {item(
        1,
        step === 'out',
        step === 'ret',
        step === 'ret' ? (
          <span>
            Onward <span className="font-semibold text-burgundy lg:hidden">· Change</span>
          </span>
        ) : (
          'Onward'
        ),
        step === 'ret' && onward ? (
          <span className="flex items-center gap-1.5">
            <span className="max-lg:hidden">{cityOf(s.from)} → {cityOf(s.to)} ·</span> {onward.legs[0]!.flightNo} · {clock(onward.departAt)}
          </span>
        ) : (
          <span>
            <span className="max-lg:hidden">{cityOf(s.from)} → {cityOf(s.to)} · </span>
            {dayLabel(s.date)}
          </span>
        ),
        step === 'ret' ? (
          <button type="button" onClick={(e) => (e.stopPropagation(), onChange())} className="tap-target -mr-1 hidden shrink-0 rounded-md px-2 py-1 t-body-s font-bold text-burgundy hover:bg-blush lg:block">
            Change
          </button>
        ) : undefined,
      )}
      {item(
        2,
        step === 'ret',
        false,
        'Return',
        <span>
          <span className="max-lg:hidden">{cityOf(s.to)} → {cityOf(s.from)} · </span>
          {dayLabel(s.ret!)}
        </span>,
      )}
    </div>
  );
}

function RoundTripBar({ onward, ret, people, unit, href }: { onward: flights.FlightOffer | null; ret: flights.FlightOffer | null; people: number; unit: 'pts' | 'inr'; href: string | null }) {
  const total = (onward?.total.points ?? 0) + (ret?.total.points ?? 0);
  const money = unit === 'inr' ? `₹${fmtNum(Math.round(total * 0.2))}` : `${fmtNum(total)} pts`;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgb(16_24_40/.18)] backdrop-blur-md">
      <div className="container-edge flex items-center gap-4">
        <div className="hidden min-w-0 flex-1 items-center gap-6 lg:flex">
          {[onward, ret].map((o, i) => (
            <div key={i} className="flex min-w-0 items-center gap-3">
              {o ? <BrandLogo src={o.airline.logo} name={o.airline.name} size={36} /> : <span className="grid size-9 place-items-center rounded-[22%] bg-canvas text-ink-3"><Plane className="size-4" /></span>}
              <div className="min-w-0">
                <p className="t-micro font-semibold text-ink-3">{i === 0 ? 'Onward' : 'Return'}</p>
                <p className="truncate t-body-s font-bold text-ink">{o ? `${o.legs[0]!.flightNo} · ${clock(o.departAt)}–${clock(o.arriveAt)}` : 'Pick a return flight'}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 lg:flex-none lg:text-right">
          <p className="t-micro text-ink-3">{ret ? `Total for ${people} ${people === 1 ? 'traveller' : 'travellers'}` : 'Onward picked · now choose return'}</p>
          <p className="t-num truncate text-[20px] font-bold text-ink">{ret ? money : onward ? `${unit === 'inr' ? `₹${fmtNum(Math.round(onward.total.points * 0.2))}` : `${fmtNum(onward.total.points)} pts`} + return` : '—'}</p>
        </div>
        {href ? (
          <Button size="lg" href={href} transitionTypes={['nav-forward']} trailing={<ArrowRight className="size-5" />}>
            Continue
          </Button>
        ) : (
          <Button size="lg" disabled trailing={<ArrowRight className="size-5" />}>
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

function FiltersSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-full rounded-full" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-4 w-4/5" />
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-14 lg:pt-8">
        <Skeleton className="mb-3 h-3 w-40" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-3 h-4 w-60" />
      </div>
      <div className="container-edge space-y-3">
        <Skeleton className="h-[74px] w-full rounded-md" />
        {[0, 1, 2, 3].map((i) => (
          <FlightCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
