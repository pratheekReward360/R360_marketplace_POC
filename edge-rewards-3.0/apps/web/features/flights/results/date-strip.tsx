'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flights } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui';
import { EDGE_FADE, addDays, compactPts, daysBetween, type Cabin } from '../lib';

const fromIso = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y!, m! - 1, dd!);
};
const wd = (d: string) => fromIso(d).toLocaleDateString('en-IN', { weekday: 'short' });
const dm = (d: string) => fromIso(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/**
 * Fares around the chosen day. Phone: a full-bleed scroller with the chosen day centred.
 * Web: seven equal cells that fill the row, with week arrows.
 */
export function DateStrip({ from, to, date, min, max, cabin, onPick, unit }: { from: string; to: string; date: string; min: string; max?: string | null; cabin: Cabin; onPick: (d: string) => void; unit: 'pts' | 'inr' }) {
  const start = daysBetween(min, addDays(date, -14)) > 0 ? addDays(date, -14) : min;
  const { data } = useApi(flights.calendar, { query: { from, to, start, days: 35, cabin } }, { staleTime: 5 * 60_000 });
  const days = data?.days ?? Array.from({ length: 35 }, (_, i) => ({ date: addDays(start, i), lowest: null as null | { points: number; inr: number } }));
  const loading = !data;
  const visible = days.filter((d) => d.lowest);
  const low = visible.length ? Math.min(...visible.map((d) => d.lowest!.points)) : null;

  // Web window: 7 days with the chosen day in the middle, paged by week.
  const [shift, setShift] = useState(0);
  useEffect(() => {
    setShift(0);
  }, [date]);
  const idx = Math.max(0, days.findIndex((d) => d.date === date));
  const winStart = Math.min(Math.max(0, idx - 3 + shift * 7), Math.max(0, days.length - 7));
  const win = days.slice(winStart, winStart + 7);
  const winLow = win.filter((d) => d.lowest).length ? Math.min(...win.filter((d) => d.lowest).map((d) => d.lowest!.points)) : null;

  // Phone: keep the chosen day centred.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-day="${date}"]`);
    if (el && scroller.current) scroller.current.scrollTo({ left: el.offsetLeft - scroller.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'instant' as ScrollBehavior });
  }, [date, loading]);

  const fare = (p: number | undefined, compact: boolean) => (p === undefined ? '—' : unit === 'inr' ? `₹${compact ? compactPts(Math.round(p * 0.2)) : fmtNum(Math.round(p * 0.2))}` : compact ? compactPts(p) : fmtNum(p));

  const cell = (d: (typeof days)[number], compact: boolean, lowest: number | null) => {
    const on = d.date === date;
    const off = d.date < min || (!!max && d.date > max);
    const cheap = !!d.lowest && d.lowest.points === lowest;
    return (
      <button
        key={d.date}
        type="button"
        data-day={d.date}
        disabled={off || (!d.lowest && !loading)}
        onClick={() => onPick(d.date)}
        aria-pressed={on}
        className={cn(
          'relative flex shrink-0 flex-col items-center justify-center rounded-md px-2 py-2 text-center transition disabled:opacity-40',
          compact ? 'w-[76px]' : 'w-full',
          on ? 'bg-burgundy text-white shadow-cta' : 'bg-white text-ink ring-1 ring-inset ring-line hover:ring-line-strong',
        )}
      >
        <span className={cn('t-micro font-semibold', on ? 'text-white/80' : 'text-ink-3')}>{wd(d.date)}</span>
        <span className="t-body-s font-bold">{dm(d.date)}</span>
        {loading ? (
          <Skeleton className="mt-1 h-3 w-10" />
        ) : (
          <span className={cn('t-num mt-0.5 text-[12px] font-bold leading-4', on ? 'text-white' : cheap ? 'text-burgundy' : 'text-ink-2')}>{d.lowest ? fare(d.lowest.points, compact) : 'No flights'}</span>
        )}
        {cheap && !on && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-burgundy" aria-label="Lowest fare" />}
      </button>
    );
  };

  return (
    <>
      <div ref={scroller} className={cn('no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 py-1 lg:hidden', EDGE_FADE)}>
        {days.filter((d) => d.date >= min && (!max || d.date <= max)).map((d) => cell(d, true, low))}
      </div>
      <div className="hidden items-center gap-2 lg:flex">
        <button type="button" aria-label="Earlier dates" disabled={winStart === 0} onClick={() => setShift((s) => s - 1)} className="tap-target grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
          <ChevronLeft className="size-5" />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-2">{win.map((d) => cell(d, false, winLow))}</div>
        <button type="button" aria-label="Later dates" disabled={winStart + 7 >= days.length} onClick={() => setShift((s) => s + 1)} className="tap-target grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
          <ChevronRight className="size-5" />
        </button>
      </div>
    </>
  );
}
