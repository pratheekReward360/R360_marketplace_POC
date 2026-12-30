'use client';

import { Check, ChevronLeft, ChevronRight, History, MapPin, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flights } from '@edge/api';
import { fmtNum, isoDay } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { Button, Chip, ChipRow, QtyStepper, Sheet, Skeleton } from '@/components/ui';
import { MonthGrid, fareInfo } from '../calendar';
import { CABINS, SELECTED, addDays, compactPts, dayLabel, type Cabin, type Pax } from '../lib';

/* ---------------- Airport picker ---------------- */

export function AirportSheet({ open, onOpenChange, title, value, exclude, onPick, cityMode }: { open: boolean; onOpenChange: (v: boolean) => void; title: string; value: string; exclude?: string; onPick: (code: string) => void; cityMode?: boolean }) {
  const { data, isPending } = useApi(flights.airports, undefined, { staleTime: 5 * 60_000, enabled: open });
  const [q, setQ] = useState('');
  useEffect(() => {
    if (open) setQ('');
  }, [open]);
  const list = useMemo(() => {
    const all = (data?.airports ?? []).filter((a) => a.code !== exclude);
    const s = q.trim().toLowerCase();
    if (!s) return null;
    return all
      .map((a) => {
        const code = a.code.toLowerCase();
        const city = a.city.toLowerCase();
        const score = code === s ? 0 : city.startsWith(s) ? 1 : code.startsWith(s) ? 2 : city.includes(s) || a.name.toLowerCase().includes(s) || a.country.toLowerCase().includes(s) ? 3 : 9;
        return { a, score };
      })
      .filter((x) => x.score < 9)
      .sort((x, y) => x.score - y.score)
      .map((x) => x.a);
  }, [data, q, exclude]);
  const byCode = (c: string) => data?.airports.find((a) => a.code === c);
  const pick = (c: string) => {
    onPick(c);
    onOpenChange(false);
  };
  const row = (a: flights.Airport, icon?: ReactNode) => (
    <button
      key={a.code}
      type="button"
      onClick={() => pick(a.code)}
      aria-current={a.code === value || undefined}
      className={cn('-mx-2 flex w-[calc(100%+16px)] items-center gap-3.5 rounded-md px-2 py-3 text-left transition-colors hover:bg-canvas/70', a.code === value && 'bg-blush/60 hover:bg-blush/60')}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-lavender text-[13px] font-black tracking-wide text-burgundy">{icon ?? a.code}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate t-body font-bold text-ink">
          {a.city}
          {!cityMode && a.countryCode !== 'IN' && <span className="font-normal text-ink-3">, {a.country}</span>}
        </span>
        <span className="block truncate t-body-s text-ink-3">{cityMode ? a.country : a.name}</span>
      </span>
      {a.code === value && <Check className="size-5 shrink-0 text-burgundy" strokeWidth={2.5} aria-label="Selected" />}
    </button>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} description={cityMode ? 'Search a city' : 'Search a city or airport code'}>
      <label className="sticky top-0 z-10 flex h-12 items-center gap-2 rounded-md bg-white px-3.5 ring-2 ring-inset ring-burgundy">
        <Search className="size-[18px] text-ink-3" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={cityMode ? 'Goa, Jaipur, Dubai…' : 'Mumbai, BOM, Dubai…'} aria-label="Search airports" className="w-full bg-transparent text-[16px] outline-none focus-visible:outline-none placeholder:text-ink-3" />
        {q && (
          <button type="button" aria-label="Clear" onClick={() => setQ('')} className="tap-target grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
            <X className="size-4" />
          </button>
        )}
      </label>
      {isPending ? (
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-[14px]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : list ? (
        list.length ? (
          <div className="mt-2 divide-y divide-line">{list.map((a) => row(a))}</div>
        ) : (
          <p className="mt-8 text-center t-body text-ink-2">No airports match “{q}”. Try a city name.</p>
        )
      ) : (
        <>
          {!!data?.recent.filter((c) => c !== exclude).length && (
            <div className="mt-5">
              <p className="mb-2 t-eyebrow text-ink-3">Recent</p>
              <ChipRow className="lg:mx-0">
                {data.recent
                  .filter((c) => c !== exclude)
                  .map((c) => byCode(c))
                  .filter(Boolean)
                  .map((a) => (
                    <Chip key={a!.code} icon={<History className="size-4" />} onClick={() => pick(a!.code)} selected={a!.code === value}>
                      {a!.city}
                    </Chip>
                  ))}
              </ChipRow>
            </div>
          )}
          <p className="mb-1 mt-6 t-eyebrow text-ink-3">Popular</p>
          <div className="divide-y divide-line">
            {data?.popular
              .filter((c) => c !== exclude)
              .map((c) => byCode(c))
              .filter(Boolean)
              .map((a) => row(a!, cityMode ? <MapPin className="size-5" /> : undefined))}
          </div>
        </>
      )}
    </Sheet>
  );
}

/* ---------------- Date picker with fare calendar ---------------- */

const monthStart = (today: string, offset: number) => {
  const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

export function DateSheet({
  open,
  onOpenChange,
  range,
  start,
  end,
  focus = 'start',
  onApply,
  fares,
  labels = ['Depart', 'Return'],
  title,
  maxNights,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  range: boolean;
  start: string;
  end: string | null;
  focus?: 'start' | 'end';
  onApply: (v: { start: string; end: string | null }) => void;
  fares?: { from: string; to: string; cabin: Cabin } | null;
  labels?: [string, string];
  title: string;
  maxNights?: number;
}) {
  const today = useClientValue(() => isoDay(new Date()));
  const desktop = useIsDesktop();
  const [page, setPage] = useState(0);
  const [s, setS] = useState(start);
  const [e, setE] = useState<string | null>(end);
  const [active, setActive] = useState<'start' | 'end'>(focus);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setS(start);
    setE(range ? end : null);
    setActive(range ? focus : 'start');
    if (today) {
      const target = (range && focus === 'end' && end) || start || today;
      const diff = (Number(target.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(target.slice(5, 7)) - Number(today.slice(5, 7));
      setPage(Math.max(0, Math.min(3, diff)));
    }
  }, [open, start, end, range, focus, today]);
  useEffect(() => {
    if (!open || desktop) return;
    const t = setTimeout(() => {
      const target = (active === 'end' && e) || s;
      const el = document.querySelector(`[data-date="${target}"]`);
      el?.scrollIntoView({ block: 'center' });
    }, 260);
    return () => clearTimeout(t);
    // only when opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const enabled = open && !!today && !!fares;
  const days = 150;
  const outCal = useApi(flights.calendar, { query: { from: fares?.from ?? 'BOM', to: fares?.to ?? 'GOI', start: today ?? '2026-01-01', days, cabin: fares?.cabin ?? 'economy' } }, { enabled, staleTime: 5 * 60_000 });
  const retCal = useApi(flights.calendar, { query: { from: fares?.to ?? 'GOI', to: fares?.from ?? 'BOM', start: today ?? '2026-01-01', days, cabin: fares?.cabin ?? 'economy' } }, { enabled: enabled && range, staleTime: 5 * 60_000 });
  const cal = !fares ? undefined : range && active === 'end' ? retCal.data : outCal.data;
  const info = useMemo(() => (cal ? fareInfo(cal.days.map((d) => ({ date: d.date, points: d.lowest?.points ?? null })), compactPts) : undefined), [cal]);
  const loadingFares = !!fares && (range && active === 'end' ? retCal.isPending : outCal.isPending);

  const pick = (d: string) => {
    if (!range) {
      setS(d);
      onApply({ start: d, end: null });
      onOpenChange(false);
      return;
    }
    if (active === 'start' || d < s) {
      setS(d);
      if (e && e <= d) setE(null);
      setActive('end');
      return;
    }
    if (maxNights && e === null && d > addDays(s, maxNights)) return;
    setE(d);
  };
  const ready = !!s && (!range || !!e);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size={desktop ? 'lg' : 'md'}
      description={fares ? 'Lowest fare per adult, in EDGE REWARD Points' : range ? 'Pick check-in, then check-out' : undefined}
      footer={
        <div className="flex items-center gap-3">
          {range ? (
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
              {(['start', 'end'] as const).map((k) => {
                const v = k === 'start' ? s : e;
                return (
                  <button key={k} type="button" onClick={() => setActive(k)} className={cn('min-w-0 rounded-md px-3 py-1.5 text-left ring-1 ring-inset transition', active === k ? SELECTED : 'ring-line')}>
                    <span className="block t-micro font-semibold text-ink-3">{k === 'start' ? labels[0] : labels[1]}</span>
                    <span className={cn('block truncate t-body-s font-bold', v ? 'text-ink' : 'text-ink-3')}>{v ? dayLabel(v) : 'Pick a date'}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="min-w-0 flex-1 truncate t-body-s font-bold text-ink">{dayLabel(s)}</p>
          )}
          <Button size="md" disabled={!ready} onClick={() => (onApply({ start: s, end: range ? e : null }), onOpenChange(false))}>
            Done
          </Button>
        </div>
      }
    >
      <div ref={body} className="relative">
        {(fares || desktop) && (
          <div className="mb-1 flex min-h-9 items-center gap-2 t-caption text-ink-3">
            {fares && (
              <>
                <span className="size-1.5 rounded-full bg-burgundy" aria-hidden /> Lowest · <b className="font-bold text-burgundy">cheap days</b> in burgundy
              </>
            )}
            <span className="ml-auto flex items-center gap-3">
              {fares && range && <span className="font-semibold text-burgundy">{active === 'start' ? `${labels[0]} fares` : `${labels[1]} fares`}</span>}
              {fares && loadingFares && <span>Loading fares…</span>}
              {desktop && (
                <span className="flex gap-2">
                  <button type="button" aria-label="Previous month" disabled={page === 0} onClick={() => setPage((x) => x - 1)} className="tap-target grid size-9 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
                    <ChevronLeft className="size-5" />
                  </button>
                  <button type="button" aria-label="Next month" disabled={page >= 3} onClick={() => setPage((x) => x + 1)} className="tap-target grid size-9 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
                    <ChevronRight className="size-5" />
                  </button>
                </span>
              )}
            </span>
          </div>
        )}
        {!today ? (
          <Skeleton className="h-80 w-full" />
        ) : desktop ? (
          <div>
            <div className="grid grid-cols-2 gap-8">
              {[page, page + 1].map((k) => (
                <MonthGrid key={k} titleFirst from={monthStart(today, k)} months={1} min={today} max={addDays(today, days - 1)} start={s} end={range ? e : null} info={info} onPick={pick} />
              ))}
            </div>
          </div>
        ) : (
          <MonthGrid from={today} months={5} min={today} max={addDays(today, days - 1)} start={s} end={range ? e : null} info={info} onPick={pick} />
        )}
      </div>
    </Sheet>
  );
}

/* ---------------- Travellers & class ---------------- */

export function PaxSheet({ open, onOpenChange, pax, cabin, onApply }: { open: boolean; onOpenChange: (v: boolean) => void; pax: Pax; cabin: Cabin; onApply: (v: { pax: Pax; cabin: Cabin }) => void }) {
  const [p, setP] = useState(pax);
  const [c, setC] = useState(cabin);
  useEffect(() => {
    if (open) {
      setP(pax);
      setC(cabin);
    }
  }, [open, pax, cabin]);
  const seats = p.adults + p.children;
  const rows: { key: keyof Pax; label: string; sub: string; min: number; max: number }[] = [
    { key: 'adults', label: 'Adults', sub: '12 years and above', min: 1, max: 9 - p.children },
    { key: 'children', label: 'Children', sub: '2–11 years', min: 0, max: 9 - p.adults },
    { key: 'infants', label: 'Infants', sub: 'Under 2, on an adult’s lap', min: 0, max: Math.min(4, p.adults) },
  ];
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Travellers and class"
      size="sm"
      footer={
        <Button full size="lg" onClick={() => (onApply({ pax: p, cabin: c }), onOpenChange(false))}>
          Done · {seats + p.infants} {seats + p.infants === 1 ? 'traveller' : 'travellers'}
        </Button>
      }
    >
      <div className="divide-y divide-line">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="t-body font-bold text-ink">{r.label}</p>
              <p className="t-body-s text-ink-3">{r.sub}</p>
            </div>
            <QtyStepper
              value={p[r.key]}
              min={r.min}
              max={r.max}
              onChange={(v) =>
                setP((x) => {
                  const next = { ...x, [r.key]: v };
                  if (next.infants > next.adults) next.infants = next.adults;
                  return next;
                })
              }
            />
          </div>
        ))}
      </div>
      <p className="mt-2 t-caption text-ink-3">Up to 9 seats per booking. One infant per adult.</p>
      <p className="mt-6 t-eyebrow text-ink-3">Cabin class</p>
      <div role="radiogroup" aria-label="Cabin class" className="divide-y divide-line">
        {CABINS.map((o) => {
          const on = c === o.value;
          return (
            <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => setC(o.value)} className="flex min-h-16 w-full items-center justify-between gap-4 py-3 text-left">
              <span>
                <span className="block t-body font-bold text-ink">{o.label}</span>
                <span className="block t-body-s text-ink-3">{o.sub}</span>
              </span>
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full ring-2 ring-inset transition', on ? 'ring-burgundy' : 'ring-line-strong')}>{on && <span className="size-3 rounded-full bg-burgundy" />}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/* ---------------- Rooms & guests (hotels tab) ---------------- */

export function RoomsSheet({ open, onOpenChange, rooms, guests, onApply }: { open: boolean; onOpenChange: (v: boolean) => void; rooms: number; guests: number; onApply: (v: { rooms: number; guests: number }) => void }) {
  const [r, setR] = useState(rooms);
  const [g, setG] = useState(guests);
  useEffect(() => {
    if (open) {
      setR(rooms);
      setG(guests);
    }
  }, [open, rooms, guests]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Rooms and guests" size="sm" footer={<Button full size="lg" onClick={() => (onApply({ rooms: r, guests: g }), onOpenChange(false))}>Done</Button>}>
      <div className="divide-y divide-line">
        <div className="flex items-center justify-between py-4">
          <div>
            <p className="t-body font-bold text-ink">Rooms</p>
            <p className="t-body-s text-ink-3">Up to 4 per booking</p>
          </div>
          <QtyStepper value={r} min={1} max={4} onChange={(v) => (setR(v), setG((x) => Math.max(x, v)))} />
        </div>
        <div className="flex items-center justify-between py-4">
          <div>
            <p className="t-body font-bold text-ink">Guests</p>
            <p className="t-body-s text-ink-3">Up to {fmtNum(r * 3)} for {r} {r === 1 ? 'room' : 'rooms'}</p>
          </div>
          <QtyStepper value={g} min={r} max={r * 3} onChange={setG} />
        </div>
      </div>
    </Sheet>
  );
}
