'use client';

import { cn } from '@/lib/cn';
import { addDays, monthOf, weekdayOf } from './lib';

export interface DayInfo {
  /** Short line under the day number, e.g. "19.4k" */
  label?: string;
  /** Lowest in its month — the one highlight */
  low?: boolean;
  /** No flights / sold out */
  none?: boolean;
  /** Same as most days — shown quieter */
  common?: boolean;
  /** Among the cheapest days (lowest quarter) */
  cheap?: boolean;
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthsFrom(start: string, count: number) {
  const [y, m] = start.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(y!, m! - 1 + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
const daysIn = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y!, m!, 0).getDate();
};
const monthName = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y!, m! - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

/**
 * Month grids with one weekday header. Picks a single day or a range; each day can carry a short
 * fare line. The lowest day in each month gets the only highlight (burgundy text and dot).
 */
export function MonthGrid({
  from,
  months = 4,
  min,
  max,
  start,
  end,
  current,
  info,
  onPick,
  stickyTop = 0,
  titleFirst,
  className,
}: {
  from: string;
  months?: number;
  min: string;
  max?: string;
  start: string | null;
  end?: string | null;
  /** A date to ring (e.g. the booked date on a change) */
  current?: string | null;
  info?: Record<string, DayInfo>;
  onPick: (d: string) => void;
  stickyTop?: number;
  /** One month: title above the weekday row (for side-by-side months). */
  titleFirst?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      {titleFirst && <h4 className="mb-3 px-1 t-h4 text-ink">{monthName(from.slice(0, 7))}</h4>}
      <div className="sticky z-10 grid grid-cols-7 border-b border-line bg-surface pb-2 pt-1" style={{ top: stickyTop }}>
        {WEEK.map((w, i) => (
          <span key={w} className={cn('text-center t-micro font-semibold', i === 0 || i === 6 ? 'text-burgundy' : 'text-ink-3')}>
            {w}
          </span>
        ))}
      </div>
      {monthsFrom(from, months).map((ym) => {
        const first = `${ym}-01`;
        const lead = weekdayOf(first);
        const n = daysIn(ym);
        return (
          <section key={ym} className={titleFirst ? 'pt-3' : 'pt-5'} aria-label={monthName(ym)}>
            {!titleFirst && <h4 className="mb-2 px-1 t-h4 text-ink">{monthName(ym)}</h4>}
            <div className="grid grid-cols-7 gap-y-1">
              {Array.from({ length: lead }, (_, i) => (
                <span key={`b${i}`} />
              ))}
              {Array.from({ length: n }, (_, i) => {
                const d = addDays(first, i);
                const off = d < min || (max ? d > max : false);
                const meta = info?.[d];
                const isStart = d === start;
                const isEnd = !!end && d === end;
                const inRange = !!start && !!end && d > start && d < end;
                const picked = isStart || isEnd;
                return (
                  <div key={d} className={cn('relative px-0.5', inRange && 'bg-lavender', isStart && end && end > start && 'bg-[linear-gradient(90deg,transparent_50%,var(--color-lavender)_50%)]', isEnd && start && 'bg-[linear-gradient(90deg,var(--color-lavender)_50%,transparent_50%)]')}>
                    <button
                      type="button"
                      data-date={d}
                      disabled={off}
                      onClick={() => onPick(d)}
                      aria-pressed={picked}
                      aria-label={`${d}${meta?.label ? `, ${meta.label} points` : ''}`}
                      className={cn(
                        'relative flex h-14 w-full flex-col items-center rounded-md transition-colors lg:h-[60px]',
                        info ? 'justify-start pt-2 lg:pt-2.5' : 'justify-center',
                        off ? 'cursor-default text-ink-3/40' : picked ? 'bg-burgundy text-white shadow-cta' : 'text-ink hover:bg-blush',
                        current === d && !picked && 'ring-2 ring-inset ring-burgundy/40',
                      )}
                    >
                      <span className="t-num text-[16px] font-bold leading-5">{Number(d.slice(8))}</span>
                      {info && (
                        <span className={cn('t-num mt-0.5 h-4 text-[12px] leading-4', off || !meta?.label ? 'invisible' : picked ? 'font-semibold text-white/85' : meta.low || meta.cheap ? 'font-bold text-burgundy' : meta.none || meta.common ? 'text-ink-3' : 'font-semibold text-ink-2')} aria-hidden={!meta?.label}>
                          {!off && meta?.label ? meta.label : '·'}
                        </span>
                      )}
                      {!off && meta?.low && !picked && <span className="absolute left-1/2 top-2 size-1.5 translate-x-[13px] rounded-full bg-burgundy" aria-hidden />}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Builds DayInfo from lowest-per-day values, marking the lowest of each month. */
export function fareInfo(days: { date: string; points: number | null }[], fmt: (n: number) => string, noneLabel = '—', fadeCommon = false) {
  const out: Record<string, DayInfo> = {};
  const common = fadeCommon ? commonValue(days) : null;
  // Lowest quarter of the fares on show: highlighted so the cheap days stand out (not when most days share one price).
  const vals = days.map((d) => d.points).filter((p): p is number => p !== null).sort((a, b) => a - b);
  const q1 = vals.length >= 8 && common === null ? vals[Math.floor((vals.length - 1) / 4)]! : null;
  const lowByMonth = new Map<string, number>();
  for (const d of days) if (d.points !== null) lowByMonth.set(monthOf(d.date), Math.min(lowByMonth.get(monthOf(d.date)) ?? Infinity, d.points));
  const marked = new Set<string>();
  for (const d of days) {
    if (d.points === null) {
      out[d.date] = { label: noneLabel, none: true };
      continue;
    }
    const m = monthOf(d.date);
    const low = d.points === lowByMonth.get(m) && !marked.has(m) && (common === null || d.points < common);
    if (low) marked.add(m);
    // Days at the usual price stay quiet (no number); the page explains the usual price once.
    out[d.date] = d.points === common ? { common: true } : { label: fmt(d.points), low, cheap: q1 !== null && d.points <= q1 };
  }
  return out;
}

/** The price most days share (shown once instead of on every day), or null when prices vary. */
export function commonValue(days: { points: number | null }[]) {
  const freq = new Map<number, number>();
  for (const d of days) if (d.points !== null) freq.set(d.points, (freq.get(d.points) ?? 0) + 1);
  const mode = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
  return mode && mode[1] >= days.length / 3 ? mode[0] : null;
}
