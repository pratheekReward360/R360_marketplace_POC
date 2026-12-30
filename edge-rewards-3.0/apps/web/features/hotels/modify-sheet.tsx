'use client';

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { hotels } from '@edge/api';
import { isoDay } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Button, Chip, QtyStepper, Sheet, Skeleton } from '@/components/ui';
import { GroupLabel } from './bits';
import { addDays, day, fmtStayDay, nightsBetween, nightsLabel } from './lib';

export interface StayInput {
  city: string;
  in: string;
  out: string;
  rooms: number;
  guests: number;
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

function monthDays(y: number, m: number) {
  const first = new Date(y, m, 1);
  const n = new Date(y, m + 1, 0).getDate();
  return { lead: first.getDay(), days: Array.from({ length: n }, (_, i) => isoDay(new Date(y, m, i + 1))) };
}

/** Check-in / check-out range calendar. Two months side by side on web, stacked on phone. */
export function RangeCalendar({ start, end, onChange, maxNights = 30 }: { start: string | null; end: string | null; onChange: (s: string | null, e: string | null) => void; maxNights?: number }) {
  const today = useClientValue(() => isoDay(new Date()));
  const anchor = day(start ?? today ?? '2026-01-01');
  const [offset, setOffset] = useState(0);
  if (!today) return <Skeleton className="h-[300px] w-full rounded-lg" />;
  const base = new Date(anchor.getFullYear(), anchor.getMonth() + offset, 1);
  const months = [0, 1].map((k) => new Date(base.getFullYear(), base.getMonth() + k, 1));
  const last = addDays(today, 365);
  const minMonth = day(today);
  const canPrev = base.getFullYear() * 12 + base.getMonth() > minMonth.getFullYear() * 12 + minMonth.getMonth();

  const pick = (d: string) => {
    if (!start || (start && end) || d <= start) return onChange(d, null);
    const n = nightsBetween(start, d);
    onChange(start, n > maxNights ? addDays(start, maxNights) : d);
  };

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between">
        <button type="button" aria-label="Previous month" disabled={!canPrev} onClick={() => setOffset((o) => o - 1)} className="tap-target pointer-events-auto grid size-9 place-items-center rounded-full text-ink-2 hover:bg-ink/5 disabled:opacity-30">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" aria-label="Next month" onClick={() => setOffset((o) => o + 1)} className="tap-target pointer-events-auto grid size-9 place-items-center rounded-full text-ink-2 hover:bg-ink/5">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
        {months.map((m, mi) => {
          const { lead, days } = monthDays(m.getFullYear(), m.getMonth());
          return (
            <div key={m.toISOString()} className={cn(mi === 1 && 'max-sm:hidden')}>
              <p className="flex h-9 items-center justify-center t-body font-bold text-ink">{monthFmt.format(m)}</p>
              <div className="mt-2 grid grid-cols-7 text-center">
                {WEEK.map((w, i) => (
                  <span key={i} className="pb-1 t-micro font-semibold text-ink-3">
                    {w}
                  </span>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`l${i}`} />
                ))}
                {days.map((d) => {
                  const disabled = d < today || d > last;
                  const isStart = d === start;
                  const isEnd = d === end;
                  const inRange = !!start && !!end && d > start && d < end;
                  return (
                    <div key={d} className={cn('relative py-0.5', inRange && 'bg-blush', isStart && end && 'bg-gradient-to-r from-transparent from-50% to-blush to-50%', isEnd && 'bg-gradient-to-r from-blush from-50% to-transparent to-50%')}>
                      <button
                        type="button"
                        disabled={disabled}
                        aria-pressed={isStart || isEnd}
                        aria-label={`${fmtStayDay(d)}${isStart ? ', check-in' : isEnd ? ', check-out' : ''}`}
                        onClick={() => pick(d)}
                        className={cn(
                          'tap-target t-num relative mx-auto grid size-10 place-items-center rounded-full text-[15px] font-semibold transition',
                          disabled ? 'text-ink-3/40' : 'text-ink hover:ring-1 hover:ring-burgundy',
                          (isStart || isEnd) && 'bg-burgundy text-white hover:ring-0',
                          d === today && !isStart && !isEnd && 'ring-1 ring-line-strong',
                        )}
                      >
                        {day(d).getDate()}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ModifySheet({
  open,
  onOpenChange,
  initial,
  onApply,
  showCity = true,
  title = 'Change your search',
  submitLabel = 'Search stays',
  description,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: StayInput;
  onApply: (s: StayInput) => void;
  showCity?: boolean;
  title?: string;
  submitLabel?: string;
  /** One useful line under the title (never a rewording of it). */
  description?: string;
}) {
  const [city, setCity] = useState(initial.city);
  const [range, setRange] = useState<[string | null, string | null]>([initial.in, initial.out]);
  const [rooms, setRooms] = useState(initial.rooms);
  const [guests, setGuests] = useState(Math.max(initial.guests, initial.rooms));
  // Start from the current search every time the sheet opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCity(initial.city);
      setRange([initial.in, initial.out]);
      setRooms(initial.rooms);
      setGuests(Math.max(initial.guests, initial.rooms));
    }
  }
  const { data: cities, isPending } = useApi(hotels.cities, undefined, { enabled: open && showCity, staleTime: 5 * 60_000 });
  const [s, e] = range;
  const ready = !!s && !!e;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="lg"
      description={description ?? (showCity ? 'Weekend nights cost a little more, so a Sunday check-in is often cheaper.' : 'Prices and rooms update for your new dates.')}
      footer={
        <Button full size="lg" disabled={!ready} onClick={() => ready && onApply({ city, in: s, out: e, rooms, guests })}>
          {ready ? submitLabel : 'Pick your check-out date'}
        </Button>
      }
    >
      <div className="space-y-7">
        {showCity && (
          <section>
            <GroupLabel className="mb-3">City</GroupLabel>
            <div className="flex flex-wrap gap-2">
              {isPending
                ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-24 rounded-full" />)
                : (cities ?? []).map((c) => (
                    <Chip key={c.code} selected={city === c.code} onClick={() => setCity(c.code)} count={c.hotels || undefined}>
                      {c.name}
                    </Chip>
                  ))}
            </div>
          </section>
        )}
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <GroupLabel>Dates</GroupLabel>
            <p className="flex items-center gap-2 t-body-s font-semibold text-ink">
              {s ? fmtStayDay(s) : 'Check-in'}
              <ArrowRight className="size-3.5 text-ink-3" />
              {e ? fmtStayDay(e) : <span className="text-ink-3">Check-out</span>}
              {ready && <span className="font-normal text-ink-3">· {nightsLabel(nightsBetween(s, e))}</span>}
            </p>
          </div>
          <RangeCalendar start={s} end={e} onChange={(a, b) => setRange([a, b])} />
        </section>
        <section>
          <GroupLabel className="mb-1">Rooms and guests</GroupLabel>
          {/* Web: side by side, so the whole sheet fits a 900px-tall screen without scrolling. */}
          <div className="divide-y divide-line lg:grid lg:grid-cols-2 lg:gap-10 lg:divide-y-0">
            <div className="flex items-center justify-between py-3">
              <div>
                <p className="t-body font-bold text-ink">Rooms</p>
                <p className="t-caption text-ink-3">Up to 5 per booking</p>
              </div>
              <QtyStepper
                value={rooms}
                min={1}
                max={5}
                onChange={(v) => {
                  setRooms(v);
                  setGuests((g) => Math.max(g, v));
                }}
              />
            </div>
            <div className="flex items-center justify-between py-3">
              <div>
                <p className="t-body font-bold text-ink">Guests</p>
                <p className="t-caption text-ink-3">Adults and children over 6</p>
              </div>
              <QtyStepper value={guests} min={rooms} max={12} onChange={setGuests} />
            </div>
          </div>
        </section>
      </div>
    </Sheet>
  );
}
