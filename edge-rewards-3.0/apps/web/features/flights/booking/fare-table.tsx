'use client';

import { Accordion } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { flights } from '@edge/api';
import { fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';

type Fare = flights.FareOption;

const no = <span className="text-ink-3" aria-label="Not included">—</span>;
const yes = (text?: string) => (
  <span className="inline-flex flex-col items-center">
    <Check className="size-4 text-burgundy" strokeWidth={3} aria-label="Included" />
    {text && <span className="mt-0.5 t-micro font-semibold text-ink-2">{text}</span>}
  </span>
);

/** The facts that differ between fare families, one row each (a value per fare column). */
function rows(fares: Fare[]): { label: string; cell: (f: Fare) => ReactNode }[] {
  const has = (f: Fare, kind: Fare['benefits'][number]['kind']) => f.benefits.find((b) => b.kind === kind)?.included ?? false;
  const all = (fn: (f: Fare) => string) => new Set(fares.map(fn)).size === 1;
  const out: { label: string; cell: (f: Fare) => ReactNode }[] = [];
  if (!all((f) => f.baggage.checkin)) out.push({ label: 'Check-in bag', cell: (f) => <span className="t-num">{f.baggage.checkin}</span> });
  if (!all((f) => f.baggage.cabin)) out.push({ label: 'Cabin bag', cell: (f) => <span className="t-num">{f.baggage.cabin}</span> });
  out.push({ label: 'Date change', cell: (f) => (f.changeFeeInr === 0 ? yes('Free') : <span className="t-num">{fmtNum(f.changeFeeInr * 5)} pts</span>) });
  out.push({ label: 'Seat', cell: (f) => (has(f, 'seat') ? yes(f.id === 'flexi' ? 'Standard' : 'Any') : <span className="text-ink-3">Paid</span>) });
  out.push({ label: 'Meal', cell: (f) => (has(f, 'meal') ? yes() : no) });
  out.push({ label: 'Priority', cell: (f) => (f.benefits.some((b) => b.kind === 'priority' && b.included) ? yes() : no) });
  return out;
}

/**
 * Phone fare picker: one comparison table — fares as columns (tap a column to pick it), the facts that differ as rows.
 * The picked column is tinted and ringed from its header to the last row.
 */
export function FareTable({ fares, value, onChange }: { fares: Fare[]; value: string; onChange: (id: Fare['id']) => void }) {
  const saver = fares.find((f) => f.id === 'saver') ?? fares[0]!;
  const list = rows(fares);
  const shared = fares.every((f) => f.baggage.cabin === fares[0]!.baggage.cabin) ? `${fares[0]!.baggage.cabin} cabin bag on every fare` : null;
  const cols = `minmax(100px,1.25fr) repeat(${fares.length}, minmax(0,1fr))`;
  return (
    <div className="rounded-lg border border-line bg-surface px-2 pb-2 pt-4 shadow-card">
      <div role="radiogroup" aria-label="Fare" className="relative grid" style={{ gridTemplateColumns: cols, gridTemplateRows: `auto repeat(${list.length}, minmax(48px,auto))` }}>
        {/* Selection: one tinted, ringed column from header to the last row */}
        {fares.map((f, i) =>
          f.id === value ? <div key={`hl-${f.id}`} aria-hidden className="pointer-events-none rounded-md bg-blush/50 ring-2 ring-inset ring-burgundy" style={{ gridColumn: i + 2, gridRow: '1 / -1' }} /> : null,
        )}

        {/* Header row: one tile per fare */}
        <div style={{ gridColumn: 1, gridRow: 1 }} className="self-end pb-3 pl-2 pr-1">
          <p className="t-micro font-semibold text-ink-3">Per adult, pts</p>
        </div>
        {fares.map((f, i) => {
          const extra = f.perAdult.points - saver.perAdult.points;
          return (
            <div key={`h-${f.id}`} style={{ gridColumn: i + 2, gridRow: 1 }} className={cn('relative px-1 pb-3 pt-3 text-center', f.soldOut && 'opacity-50')}>
              {f.popular && !f.soldOut && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-burgundy px-2 py-0.5 text-[12px] font-bold leading-4 text-white">Popular</span>}
              <p className="truncate t-body-s font-bold text-ink">{f.name}</p>
              <p className="t-num mt-1 text-[17px] font-bold leading-6 text-ink">{f.soldOut ? 'Sold out' : fmtNum(f.perAdult.points)}</p>
              <p className="t-num t-micro text-ink-3">{f.soldOut ? ' ' : extra > 0 ? `+${fmtNum(extra)}` : 'Lowest'}</p>
            </div>
          );
        })}

        {/* Fact rows */}
        {list.map((r, ri) => (
          <div key={r.label} className="contents">
            <div style={{ gridColumn: 1, gridRow: ri + 2 }} className="flex items-center whitespace-nowrap border-t border-line pl-2 pr-1 py-2 t-body-s text-ink-2">
              {r.label}
            </div>
            {fares.map((f, i) => (
              <div key={f.id} style={{ gridColumn: i + 2, gridRow: ri + 2 }} className={cn('flex items-center justify-center border-t border-line px-1 py-2 text-center t-body-s font-semibold text-ink', f.soldOut && 'opacity-50')}>
                {r.cell(f)}
              </div>
            ))}
          </div>
        ))}

        {/* Tap targets: the whole column picks the fare */}
        {fares.map((f, i) => (
          <button
            key={`b-${f.id}`}
            type="button"
            role="radio"
            aria-checked={f.id === value}
            aria-label={`${f.name}, ${fmtNum(f.perAdult.points)} points per adult${f.soldOut ? ', sold out' : ''}`}
            disabled={f.soldOut}
            onClick={() => onChange(f.id)}
            className="z-10 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pink disabled:cursor-not-allowed"
            style={{ gridColumn: i + 2, gridRow: '1 / -1' }}
          />
        ))}
      </div>
      {shared && <p className="px-2 pt-3 t-caption text-ink-3">{shared}. Cancelling keeps ₹1,500 per traveller on every fare.</p>}
    </div>
  );
}

const ACC_KEYFRAMES = '@keyframes fl-acc-down{from{height:0}to{height:var(--radix-accordion-content-height)}}@keyframes fl-acc-up{from{height:var(--radix-accordion-content-height)}to{height:0}}';

/** Fare rules as a summary list: one key fact per row; tap a row for the full rule. */
export function FareRules({ rules }: { rules: { title: string; summary: string; body: string }[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <style>{ACC_KEYFRAMES}</style>
      <p className="px-4 pb-1 pt-4 t-h4 text-ink lg:px-5">Fare rules</p>
      <Accordion.Root type="single" collapsible className="divide-y divide-line">
        {rules.map((r) => (
          <Accordion.Item key={r.title} value={r.title}>
            <Accordion.Header>
              <Accordion.Trigger className="group flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-canvas/60 lg:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block t-body font-bold text-ink">{r.title}</span>
                  <span className="block truncate t-body-s text-ink-2">{r.summary}</span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[fl-acc-up_200ms_ease-out] data-[state=open]:animate-[fl-acc-down_220ms_ease-out]">
              <p className="px-4 pb-4 t-body-s text-ink-2 lg:px-5">{r.body}</p>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </div>
  );
}
