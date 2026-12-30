'use client';

import { useRouter } from 'next/navigation';
import { ArrowUpDown, BedDouble, CalendarDays, Plane, Ticket, Users, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { flights } from '@edge/api';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Chip, FieldCell, FieldGroup, FieldRow, Segmented, SwapButton, toast } from '@/components/ui';
import { addDays, cabinLabel, dayLabel, nextSaturday, paxLabel, resultsHref, type Cabin, type Pax, type SearchState } from '../lib';
import { AirportSheet, DateSheet, PaxSheet, RoomsSheet } from './sheets';

type Tab = 'flights' | 'hotels' | 'experiences';
type Sheet = null | 'from' | 'to' | 'dates' | 'pax' | 'city' | 'stay' | 'rooms' | 'day';

const go = (router: ReturnType<typeof useRouter>, href: string) => router.push(href, { transitionTypes: ['nav-forward'] } as never);

/**
 * The full Travel EDGE search: Flights (one-way / round trip, airport picker, fare calendar, travellers & class),
 * Hotels and Experiences. `variant="modify"` is the flights-only version used on the results page.
 */
export function TravelSearchPanel({ variant = 'hub', initial, onDone, className }: { variant?: 'hub' | 'modify'; initial?: Partial<SearchState>; onDone?: () => void; className?: string }) {
  const router = useRouter();
  const { data: ap } = useApi(flights.airports, undefined, { staleTime: 5 * 60_000 });
  const city = (c: string) => ap?.airports.find((a) => a.code === c);

  const [tab, setTab] = useState<Tab>('flights');
  const [round, setRound] = useState(initial ? !!initial.ret : true);
  const [from, setFrom] = useState(initial?.from ?? 'BOM');
  const [to, setTo] = useState(initial?.to ?? 'GOI');
  const [date, setDate] = useState(initial?.date ?? '');
  const [ret, setRet] = useState<string | null>(initial?.ret ?? null);
  const [pax, setPax] = useState<Pax>(initial?.pax ?? { adults: 2, children: 0, infants: 0 });
  const [cabin, setCabin] = useState<Cabin>(initial?.cabin ?? 'economy');
  const [rooms, setRooms] = useState(1);
  const [guests, setGuests] = useState(2);
  const [expDate, setExpDate] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [focus, setFocus] = useState<'start' | 'end'>('start');

  // Default dates: the next Saturday at least two weeks out, back on Tuesday (browser clock only).
  useEffect(() => {
    if (date) return;
    const d = nextSaturday(14);
    setDate(d);
    setRet((r) => r ?? addDays(d, 3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const swap = () => (setFrom(to), setTo(from));
  const open = (s: Sheet, f: 'start' | 'end' = 'start') => (setFocus(f), setSheet(s));

  const search = () => {
    if (!date) return;
    if (tab === 'flights') {
      if (from === to) return void toast.error('Pick different airports for From and To');
      go(router, resultsHref({ from, to, date, ret: round ? (ret ?? addDays(date, 3)) : null, pax, cabin }));
    } else if (tab === 'hotels') {
      go(router, `/travel/hotels?city=${to}&in=${date}&out=${ret ?? addDays(date, 2)}&rooms=${rooms}&guests=${guests}`);
    } else {
      go(router, `/travel/experiences?city=${to}${expDate ? `&date=${expDate}` : ''}`);
    }
    onDone?.();
  };

  const fromA = city(from);
  const toA = city(to);
  const flightsTab = tab === 'flights';
  const nights = date && ret ? Math.max(1, Math.round((Date.parse(ret) - Date.parse(date)) / 86400000)) : 2;

  return (
    <div className={cn(variant === 'hub' && 'rounded-xl border border-line bg-white p-4 shadow-raised max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none lg:p-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {variant === 'hub' && (
          <Segmented
            value={tab}
            onChange={setTab}
            className="max-lg:w-full"
            options={[
              { value: 'flights', label: <span className="flex items-center justify-center gap-1.5"><Plane className="size-4" />Flights</span> },
              { value: 'hotels', label: <span className="flex items-center justify-center gap-1.5"><BedDouble className="size-4" />Hotels</span> },
              { value: 'experiences', label: <span className="flex items-center justify-center gap-1.5"><Ticket className="size-4" />Experiences</span> },
            ]}
          />
        )}
        {flightsTab && (
          <div className="flex gap-2 max-md:hidden">
            <Chip selected={!round} onClick={() => setRound(false)}>
              One way
            </Chip>
            <Chip selected={round} onClick={() => (setRound(true), setRet((r) => r ?? (date ? addDays(date, 3) : null)))}>
              Round trip
            </Chip>
          </div>
        )}
      </div>

      {/* Phone: one grouped card (From ⇄ To / dates / who), then the button */}
      <div className="mt-4 md:hidden">
        <FieldGroup>
          {flightsTab ? (
            <FieldRow swap={<SwapButton onClick={swap} />}>
              <FieldCell big label="From" value={from} sub={fromA?.city ?? ' '} onClick={() => open('from')} className="pr-8" />
              <FieldCell big align="right" label="To" value={to} sub={toA?.city ?? ' '} onClick={() => open('to')} className="pl-8" />
            </FieldRow>
          ) : (
            <FieldCell big label={tab === 'hotels' ? 'Where to' : 'City'} value={toA?.city ?? to} sub={toA ? (toA.countryCode !== 'IN' ? toA.country : 'India') : ' '} chevron onClick={() => open('city')} />
          )}
          {tab === 'experiences' ? (
            <FieldCell label="When" value={expDate ? dayLabel(expDate) : 'Any day'} accent={!expDate} chevron onClick={() => open('day')} />
          ) : (
            <FieldRow>
              <FieldCell label={flightsTab ? 'Depart' : 'Check-in'} value={date ? dayLabel(date) : ' '} sub={flightsTab ? undefined : '\u00a0'} onClick={() => open(flightsTab ? 'dates' : 'stay', 'start')} />
              <div className="relative">
                <FieldCell
                  label={flightsTab ? 'Return' : 'Check-out'}
                  value={flightsTab && !round ? 'Add return' : ret ? dayLabel(ret) : ' '}
                  sub={flightsTab ? undefined : `${nights} ${nights === 1 ? 'night' : 'nights'}`}
                  accent={flightsTab && !round}
                  className={flightsTab && round ? 'pr-12' : undefined}
                  onClick={() => {
                    if (flightsTab && !round) {
                      setRound(true);
                      setRet((r) => r ?? (date ? addDays(date, 3) : null));
                    }
                    open(flightsTab ? 'dates' : 'stay', 'end');
                  }}
                />
                {flightsTab && round && (
                  <button type="button" aria-label="Make it one way" onClick={() => setRound(false)} className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-canvas hover:text-ink">
                    <X className="size-[18px]" />
                  </button>
                )}
              </div>
            </FieldRow>
          )}
          {flightsTab && <FieldCell label="Travellers and class" value={paxLabel(pax, true)} sub={cabinLabel(cabin)} chevron onClick={() => open('pax')} />}
          {tab === 'hotels' && <FieldCell label="Rooms and guests" value={`${guests} ${guests === 1 ? 'guest' : 'guests'}`} sub={`${rooms} ${rooms === 1 ? 'room' : 'rooms'}`} chevron onClick={() => open('rooms')} />}
        </FieldGroup>
        <Button size="lg" full onClick={search} disabled={!date} className="mt-3">
          {tab === 'flights' ? 'Search flights' : tab === 'hotels' ? 'Search stays' : 'Explore'}
        </Button>
      </div>

      {/* Tablet and web: fields in a row */}
      <div className={cn('mt-4 grid gap-2.5 max-md:hidden md:grid-cols-2 lg:gap-3', flightsTab ? 'lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]' : tab === 'hotels' ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto]' : 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto]')}>
        {flightsTab ? (
          <div className="relative grid gap-2.5 md:col-span-2 md:grid-cols-2 lg:col-span-1 lg:gap-3">
            <Field label="From" value={from} sub={fromA?.city} onClick={() => open('from')} />
            <Field label="To" value={to} sub={toA?.city} onClick={() => open('to')} className="md:pl-8" />
            <button
              type="button"
              aria-label="Swap From and To"
              onClick={swap}
              className="tap-target absolute right-4 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white text-burgundy shadow-card ring-1 ring-line transition hover:ring-burgundy active:scale-95 md:left-1/2 md:right-auto md:-translate-x-1/2"
            >
              <ArrowUpDown className="size-[18px] md:rotate-90" />
            </button>
          </div>
        ) : (
          <Field label="City" value={toA?.city ?? to} sub={toA && toA.countryCode !== 'IN' ? toA.country : undefined} onClick={() => open('city')} className={tab === 'hotels' ? 'md:col-span-2 lg:col-span-1' : undefined} />
        )}

        {tab === 'experiences' && <Field label="When" icon={<CalendarDays className="size-3.5" />} value={expDate ? dayLabel(expDate) : 'Any day'} muted={!expDate} onClick={() => open('day')} />}

        {tab !== 'experiences' && (
          <div className="grid grid-cols-2 gap-2.5 md:col-span-2 lg:contents">
            <Field label={flightsTab ? 'Depart' : 'Check-in'} icon={<CalendarDays className="size-3.5" />} value={date ? dayLabel(date) : ' '} onClick={() => open(flightsTab ? 'dates' : 'stay', 'start')} />
            <Field
              label={flightsTab ? 'Return' : `Check-out · ${nights} ${nights === 1 ? 'night' : 'nights'}`}
              icon={<CalendarDays className="size-3.5" />}
              value={flightsTab && !round ? 'Add return' : ret ? dayLabel(ret) : ' '}
              muted={flightsTab && !round}
              onClick={() => {
                if (flightsTab && !round) {
                  setRound(true);
                  setRet((r) => r ?? (date ? addDays(date, 3) : null));
                }
                open(flightsTab ? 'dates' : 'stay', 'end');
              }}
            />
          </div>
        )}

        {flightsTab && <Field label="Travellers and class" icon={<Users className="size-3.5" />} value={paxLabel(pax, true)} sub={`· ${cabinLabel(cabin)}`} onClick={() => open('pax')} />}
        {tab === 'hotels' && <Field label="Rooms and guests" icon={<Users className="size-3.5" />} value={`${guests} ${guests === 1 ? 'guest' : 'guests'}`} sub={`· ${rooms} ${rooms === 1 ? 'room' : 'rooms'}`} onClick={() => open('rooms')} />}

        <Button size="lg" onClick={search} disabled={!date} className={cn('lg:px-8', tab === 'experiences' && 'md:col-span-2 lg:col-span-1')}>
          {tab === 'flights' ? 'Search flights' : tab === 'hotels' ? 'Search stays' : 'Explore'}
        </Button>
      </div>

      <AirportSheet open={sheet === 'from'} onOpenChange={(v) => !v && setSheet(null)} title="Flying from" value={from} exclude={to} onPick={setFrom} />
      <AirportSheet open={sheet === 'to'} onOpenChange={(v) => !v && setSheet(null)} title="Flying to" value={to} exclude={from} onPick={setTo} />
      <AirportSheet open={sheet === 'city'} onOpenChange={(v) => !v && setSheet(null)} title={tab === 'hotels' ? 'Where do you want to stay?' : 'Which city?'} value={to} onPick={setTo} cityMode />
      <DateSheet
        open={sheet === 'dates'}
        onOpenChange={(v) => !v && setSheet(null)}
        title={round ? 'When are you flying?' : 'Departure date'}
        range={round}
        start={date}
        end={ret}
        focus={focus}
        fares={{ from, to, cabin }}
        onApply={(v) => (setDate(v.start), v.end && setRet(v.end))}
      />
      <DateSheet open={sheet === 'stay'} onOpenChange={(v) => !v && setSheet(null)} title="Your stay" range start={date} end={ret ?? (date ? addDays(date, 2) : null)} focus={focus} labels={['Check-in', 'Check-out']} maxNights={30} onApply={(v) => (setDate(v.start), setRet(v.end))} />
      <DateSheet open={sheet === 'day'} onOpenChange={(v) => !v && setSheet(null)} title="Which day?" range={false} start={expDate ?? date} end={null} onApply={(v) => setExpDate(v.start)} />
      <PaxSheet open={sheet === 'pax'} onOpenChange={(v) => !v && setSheet(null)} pax={pax} cabin={cabin} onApply={(v) => (setPax(v.pax), setCabin(v.cabin))} />
      <RoomsSheet open={sheet === 'rooms'} onOpenChange={(v) => !v && setSheet(null)} rooms={rooms} guests={guests} onApply={(v) => (setRooms(v.rooms), setGuests(v.guests))} />
    </div>
  );
}

/** One field style: 56px, label over value (with a quieter inline sub). Same height as the 56px button. */
function Field({ label, value, sub, onClick, className, icon, muted }: { label: string; value: string; sub?: string; onClick: () => void; className?: string; icon?: ReactNode; muted?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex h-14 min-w-0 flex-col justify-center rounded-md bg-white px-4 text-left ring-1 ring-inset ring-line transition hover:ring-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy', className)}>
      <span className="flex w-full min-w-0 items-center gap-1.5 t-micro font-semibold text-ink-3">
        {icon && <span className="shrink-0 max-sm:hidden">{icon}</span>}
        <span className="truncate">{label}</span>
      </span>
      <span className="flex w-full min-w-0 items-baseline gap-1.5">
        <span className={cn('shrink-0 text-[17px] font-bold leading-6', muted ? 'text-burgundy' : 'text-ink')}>{value}</span>
        {sub && <span className="min-w-0 truncate t-body-s text-ink-3">{sub}</span>}
      </span>
    </button>
  );
}
