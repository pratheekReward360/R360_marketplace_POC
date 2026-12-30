'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeftRight, BedDouble, CalendarDays, Plane, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmtDay, isoDay } from '@edge/core';
import { cn } from '@/lib/cn';
import { Button, FieldCell, FieldGroup, FieldRow, Segmented, SwapButton } from '@/components/ui';

const AIRPORTS = [
  { code: 'BOM', city: 'Mumbai' },
  { code: 'DEL', city: 'New Delhi' },
  { code: 'BLR', city: 'Bengaluru' },
  { code: 'GOI', city: 'Goa' },
  { code: 'MAA', city: 'Chennai' },
  { code: 'HYD', city: 'Hyderabad' },
  { code: 'CCU', city: 'Kolkata' },
  { code: 'DXB', city: 'Dubai' },
  { code: 'SIN', city: 'Singapore' },
];

function nextSat() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  return d;
}

/** Quick search on Home. The full search (airport picker, fare calendar) lives on /travel. */
export function TravelQuickSearch() {
  const router = useRouter();
  const [mode, setMode] = useState<'flights' | 'hotels' | 'experiences'>('flights');
  const [from, setFrom] = useState('BOM');
  const [to, setTo] = useState('GOI');
  const [date, setDate] = useState('');
  const [ret, setRet] = useState('');
  // Default to the next long weekend — computed in the browser (no clock reads during prerender).
  useEffect(() => {
    const out0 = nextSat();
    const back0 = new Date(out0);
    back0.setDate(back0.getDate() + 3);
    setDate(isoDay(out0));
    setRet(isoDay(back0));
  }, []);
  const [pax, setPax] = useState(2);

  const search = () => {
    if (mode === 'flights') router.push(`/travel/flights?from=${from}&to=${to}&date=${date}&ret=${ret}&pax=${pax}`, { transitionTypes: ['nav-forward'] } as never);
    else if (mode === 'hotels') router.push(`/travel/hotels?city=${to}&in=${date}&out=${ret}&guests=${pax}`, { transitionTypes: ['nav-forward'] } as never);
    else router.push(`/travel/experiences?city=${to}`, { transitionTypes: ['nav-forward'] } as never);
  };

  const box = 'flex min-w-0 flex-col justify-center rounded-md bg-white px-4 py-2.5 ring-1 ring-inset ring-line transition focus-within:ring-2 focus-within:ring-burgundy hover:ring-line-strong';
  const lab = 't-micro font-semibold text-ink-3';
  const sel = 'w-full cursor-pointer appearance-none bg-transparent text-[20px] font-bold text-ink outline-none';

  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-card max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none lg:p-6">
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'flights', label: <span className="flex items-center gap-1.5"><Plane className="size-4" />Flights</span> },
          { value: 'hotels', label: <span className="flex items-center gap-1.5"><BedDouble className="size-4" />Hotels</span> },
          { value: 'experiences', label: <span className="flex items-center gap-1.5"><Ticket className="size-4" />Experiences</span> },
        ]}
      />
      {/* Phone: one grouped card, the same pattern as the Travel EDGE search */}
      <div className="mt-4 md:hidden">
        <FieldGroup>
          {mode === 'flights' ? (
            <FieldRow swap={<SwapButton onClick={() => (setFrom(to), setTo(from))} />}>
              <FieldCell as="label" big label="From" value={from} sub={cityOf(from)} className="pr-8">
                <AirportSelect value={from} onChange={setFrom} label="From" />
              </FieldCell>
              <FieldCell as="label" big align="right" label="To" value={to} sub={cityOf(to)} className="pl-8">
                <AirportSelect value={to} onChange={setTo} label="To" />
              </FieldCell>
            </FieldRow>
          ) : (
            <FieldCell as="label" big label={mode === 'hotels' ? 'Where to' : 'City'} value={cityOf(to)} sub={countryOf(to)} chevron>
              <AirportSelect value={to} onChange={setTo} label="City" />
            </FieldCell>
          )}
          {mode !== 'experiences' && (
            <FieldRow>
              <FieldCell as="label" label={mode === 'hotels' ? 'Check-in' : 'Depart'} value={date ? fmtDay(date) : '—'}>
                <DateInput value={date} onChange={setDate} label={mode === 'hotels' ? 'Check-in' : 'Depart'} />
              </FieldCell>
              <FieldCell as="label" label={mode === 'hotels' ? 'Check-out' : 'Return'} value={ret ? fmtDay(ret) : '—'}>
                <DateInput value={ret} min={date} onChange={setRet} label={mode === 'hotels' ? 'Check-out' : 'Return'} />
              </FieldCell>
            </FieldRow>
          )}
          {mode !== 'experiences' && (
            <FieldCell as="label" label={mode === 'hotels' ? 'Guests' : 'Travellers'} value={`${pax} ${pax === 1 ? 'adult' : 'adults'}`} chevron>
              <select value={pax} onChange={(e) => setPax(Number(e.target.value))} aria-label="Travellers" className="absolute inset-0 cursor-pointer opacity-0">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'adult' : 'adults'}
                  </option>
                ))}
              </select>
            </FieldCell>
          )}
        </FieldGroup>
        <Button size="lg" full onClick={search} className="mt-3">
          {mode === 'flights' ? 'Search flights' : mode === 'hotels' ? 'Search stays' : 'Explore'}
        </Button>
      </div>

      <div className="mt-4 grid gap-2.5 max-md:hidden lg:grid-cols-[1fr_1fr_0.8fr_0.8fr_0.7fr_auto] lg:gap-3">
        <div className={cn('relative grid grid-cols-2 gap-2.5 lg:col-span-2 lg:gap-3', mode !== 'flights' && 'grid-cols-1 lg:col-span-2')}>
          {mode === 'flights' && <AirportField label="From" value={from} onChange={setFrom} className={box} labelClass={lab} />}
          <AirportField label={mode === 'flights' ? 'To' : 'City'} value={to} onChange={setTo} className={box} labelClass={lab} cityOnly={mode !== 'flights'} />
          {mode === 'flights' && (
            <button type="button" aria-label="Swap" onClick={() => (setFrom(to), setTo(from))} className="tap-target absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-burgundy shadow-card ring-1 ring-line transition hover:rotate-180">
              <ArrowLeftRight className="size-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:contents">
          <DateField label={mode === 'hotels' ? 'Check-in' : 'Depart'} value={date} onChange={setDate} className={box} labelClass={lab} />
          <DateField label={mode === 'hotels' ? 'Check-out' : 'Return'} value={ret} min={date} onChange={setRet} className={box} labelClass={lab} />
        </div>
        <label className={box}>
          <span className={lab}>{mode === 'hotels' ? 'Guests' : 'Travellers'}</span>
          <select value={pax} onChange={(e) => setPax(Number(e.target.value))} className={cn(sel, 'text-[16px]')} aria-label="Travellers">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'adult' : 'adults'}
              </option>
            ))}
          </select>
        </label>
        <Button size="lg" onClick={search} className="h-auto min-h-14 lg:px-9">
          Search
        </Button>
      </div>
    </div>
  );
}

const cityOf = (code: string) => AIRPORTS.find((x) => x.code === code)?.city ?? code;
const countryOf = (code: string) => ({ DXB: 'United Arab Emirates', SIN: 'Singapore' } as Record<string, string>)[code] ?? 'India';

/** Invisible native pickers laid over a grouped cell (tap anywhere on the cell). */
function AirportSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 cursor-pointer opacity-0">
      {AIRPORTS.map((x) => (
        <option key={x.code} value={x.code}>
          {x.code} · {x.city}
        </option>
      ))}
    </select>
  );
}
function DateInput({ value, min, onChange, label }: { value: string; min?: string; onChange: (v: string) => void; label: string }) {
  return (
    <input
      type="date"
      value={value}
      min={min}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
      className="absolute inset-0 cursor-pointer opacity-0"
    />
  );
}

/** Code large, city small, with a native select on top (accessible, works on every phone). */
function AirportField({ label, value, onChange, className, labelClass, cityOnly }: { label: string; value: string; onChange: (v: string) => void; className: string; labelClass: string; cityOnly?: boolean }) {
  const a = AIRPORTS.find((x) => x.code === value)!;
  return (
    <label className={cn(className, 'relative')}>
      <span className={labelClass}>{label}</span>
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="text-[20px] font-bold text-ink">{cityOnly ? a.city : a.code}</span>
        {!cityOnly && <span className="truncate t-body-s text-ink-3">{a.city}</span>}
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 cursor-pointer opacity-0">
        {AIRPORTS.map((x) => (
          <option key={x.code} value={x.code}>
            {x.code} · {x.city}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Date in the app's own format ("Sat, 24 Oct") over the native picker (opens on tap anywhere). */
function DateField({ label, value, min, onChange, className, labelClass }: { label: string; value: string; min?: string; onChange: (v: string) => void; className: string; labelClass: string }) {
  return (
    <label className={cn(className, 'relative')}>
      <span className={labelClass}>{label}</span>
      <span className="flex items-center gap-2">
        <span className="truncate text-[18px] font-bold text-ink">{value ? fmtDay(value) : '—'}</span>
        <CalendarDays className="ml-auto size-[18px] shrink-0 text-ink-3" aria-hidden />
      </span>
      <input
        type="date"
        value={value}
        min={min}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  );
}
