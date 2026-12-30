'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { flights } from '@edge/api';
import { fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';

type Leg = flights.SeatMap['legs'][number];
type Seat = flights.Seat;

const seatBase = 'relative grid size-[34px] place-items-center rounded-t-[11px] rounded-b-[6px] text-[12px] font-bold transition sm:size-9 lg:size-10';

/** Aircraft seat map: nose at the top, exits marked, one tap to seat the active traveller. */
export function SeatMap({ leg, picks, initialsOf, onPick, activeKey }: { leg: Leg; picks: Record<string, string>; initialsOf: (travellerKey: string) => string; onPick: (seat: Seat, row: Leg['rows'][number]) => void; activeKey: string | null }) {
  const bySeat = new Map(Object.entries(picks).map(([k, v]) => [v, k] as const));
  return (
    <div className="mx-auto w-fit rounded-[56px_56px_20px_20px] bg-surface px-3 pb-6 pt-12 ring-1 ring-line sm:px-5 lg:px-7">
      <p className="-mt-6 mb-5 text-center t-micro font-semibold uppercase tracking-[0.12em] text-ink-3">Front</p>
      <div className="flex items-center gap-1.5 sm:gap-2" aria-hidden>
        <span className="w-6" />
        {leg.columns.map((c, i) => (c ? <span key={c} className="w-[34px] text-center t-micro font-semibold text-ink-3 sm:w-9 lg:w-10">{c}</span> : <span key={`a${i}`} className="w-4 sm:w-5" />))}
        <span className="w-6" />
      </div>
      <div className="mt-2 space-y-1.5 sm:space-y-2">
        {leg.rows.map((r) => (
          <div key={r.number} className={cn('relative flex items-center gap-1.5 sm:gap-2', r.exit && 'mt-5')}>
            {r.exit && (
              <>
                <span className="absolute -left-3 -top-4 t-micro font-bold text-burgundy sm:-left-4">EXIT</span>
                <span className="absolute -right-3 -top-4 t-micro font-bold text-burgundy sm:-right-4">EXIT</span>
              </>
            )}
            <span className="w-6 text-center t-micro font-semibold text-ink-3">{r.number}</span>
            {r.seats.map((s, i) => {
              if (!s) return <span key={`a${i}`} className="w-4 sm:w-5" />;
              const who = bySeat.get(s.id);
              const mine = !!who;
              const taken = s.status === 'taken';
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={taken}
                  onClick={() => onPick(s, r)}
                  title={taken ? `${s.id} · taken` : `${s.id} · ${s.kind}${s.xl ? ' · extra legroom' : ''} · ${s.price ? `${fmtNum(s.price.points)} pts` : 'free'}`}
                  aria-label={`Seat ${s.id}, ${s.kind}${s.xl ? ', extra legroom' : ''}, ${taken ? 'taken' : s.price ? `${fmtNum(s.price.points)} points` : 'free'}${mine ? ', selected' : ''}`}
                  aria-pressed={mine}
                  className={cn(
                    seatBase,
                    mine
                      ? cn('bg-burgundy text-white shadow-cta', who === activeKey && 'ring-2 ring-pink ring-offset-2')
                      : taken
                        ? 'cursor-not-allowed bg-[#E9ECF1] text-ink-3/60'
                        : s.xl && s.price
                          ? 'bg-blush-strong text-burgundy ring-1 ring-inset ring-burgundy/30 hover:ring-2 hover:ring-burgundy'
                          : s.price
                            ? 'bg-lavender text-burgundy ring-1 ring-inset ring-lavender-strong hover:ring-2 hover:ring-burgundy'
                            : 'bg-white ring-1 ring-inset ring-line-strong hover:ring-2 hover:ring-burgundy',
                  )}
                >
                  {mine ? initialsOf(who!) : taken ? <X className="size-3.5" strokeWidth={2.5} /> : null}
                </button>
              );
            })}
            <span className="w-6 text-center t-micro font-semibold text-ink-3">{r.number}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeatLegend({ leg, vertical }: { leg: Leg; vertical?: boolean }) {
  const all = leg.rows.flatMap((r) => r.seats).filter(Boolean) as Seat[];
  const paid = all.filter((s) => s.price && !s.xl).map((s) => s.price!.points);
  const xl = all.filter((s) => s.price && s.xl).map((s) => s.price!.points);
  const item = (cls: string, label: string, inner?: ReactNode) => (
    <span className="flex items-center gap-2 t-caption text-ink-2">
      <span className={cn('grid size-5 place-items-center rounded-t-[7px] rounded-b-[4px]', cls)}>{inner}</span>
      {label}
    </span>
  );
  return (
    <div className={cn('flex gap-x-5 gap-y-2.5', vertical ? 'flex-col' : 'flex-wrap')}>
      {item('bg-white ring-1 ring-inset ring-line-strong', 'Free')}
      {paid.length > 0 && item('bg-lavender ring-1 ring-inset ring-lavender-strong', `From ${fmtNum(Math.min(...paid))} pts`)}
      {xl.length > 0 && item('bg-blush-strong ring-1 ring-inset ring-burgundy/30', `Extra legroom · ${fmtNum(Math.min(...xl))} pts`)}
      {item('bg-[#E9ECF1] text-ink-3/60', 'Taken', <X className="size-3" strokeWidth={2.5} />)}
      {item('bg-burgundy', 'Your pick')}
    </div>
  );
}
