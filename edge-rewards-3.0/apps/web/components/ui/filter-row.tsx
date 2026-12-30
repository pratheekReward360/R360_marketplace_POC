'use client';

import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The one filter row for every filter sheet and rail (flights, stays, store…):
 * indicator · optional 28px lead (icon, glyph or logo) · title and sub · right-aligned trailing column (count or price).
 * `single` = choose one (round indicator), `multi` = choose any (square check).
 * An option with nothing behind it (`empty`) is dimmed and can't be picked, unless it is already on.
 *
 *   <FilterGroup title="Stops" aside="From, pts">
 *     <FilterRow mode="multi" selected={on} onToggle={…} lead={<StopsGlyph />} sub="12 flights" trailing="18,400">Non-stop</FilterRow>
 *   </FilterGroup>
 */
export function FilterRow({
  mode = 'multi',
  selected,
  onToggle,
  children,
  sub,
  lead,
  trailing,
  empty,
  trailingLabel,
}: {
  mode?: 'single' | 'multi';
  selected: boolean;
  onToggle: () => void;
  children: ReactNode;
  sub?: ReactNode;
  lead?: ReactNode;
  /** Right-aligned column: a count ("12") or a price ("18,400"). Numbers line up down the list. */
  trailing?: ReactNode;
  /** Nothing matches this option. */
  empty?: boolean;
  /** Spoken label for the trailing value, e.g. "12 stays". */
  trailingLabel?: string;
}) {
  const off = !!empty && !selected;
  return (
    <button
      type="button"
      role={mode === 'single' ? 'radio' : 'checkbox'}
      aria-checked={selected}
      onClick={onToggle}
      disabled={off}
      className={cn('group/row flex w-full items-center gap-3 text-left transition-colors disabled:cursor-default', sub ? 'min-h-14 py-2' : 'min-h-12 py-1.5')}
    >
      <span
        aria-hidden
        className={cn(
          'grid size-5 shrink-0 place-items-center transition',
          mode === 'single' ? 'rounded-full' : 'rounded-[6px]',
          selected ? (mode === 'single' ? 'ring-2 ring-inset ring-burgundy' : 'bg-burgundy') : off ? 'bg-canvas ring-1 ring-inset ring-line' : 'bg-white ring-1 ring-inset ring-line-strong group-hover/row:ring-ink-3',
        )}
      >
        {selected && (mode === 'single' ? <span className="size-2.5 rounded-full bg-burgundy" /> : <Check className="size-3.5 text-white" strokeWidth={3} />)}
      </span>
      {lead && <span className={cn('grid w-7 shrink-0 place-items-center text-ink-3', off && 'opacity-40')}>{lead}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate t-body-s transition-colors', selected ? 'font-bold text-ink' : off ? 'font-semibold text-ink-3' : 'font-semibold text-ink group-hover/row:text-burgundy')}>{children}</span>
        {sub && <span className="block truncate t-micro text-ink-3">{sub}</span>}
      </span>
      {trailing !== undefined && (
        <span className={cn('t-num shrink-0 text-right t-body-s', off ? 'text-ink-3' : 'text-ink-2')} aria-label={trailingLabel}>
          {trailing}
        </span>
      )}
    </button>
  );
}

/** A titled list of FilterRows with one hairline between rows. `aside` labels the trailing column ("From, pts"). */
export function FilterGroup({ title, aside, children, className, role = 'group', action }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; role?: 'group' | 'radiogroup'; /** e.g. "Show all 14" under the list */ action?: ReactNode }) {
  return (
    <section className={className}>
      <div className="flex items-end justify-between gap-3 pb-1">
        <p className="t-eyebrow text-ink-3">{title}</p>
        {aside && <p className="t-micro font-semibold text-ink-3">{aside}</p>}
      </div>
      <div role={role} aria-label={title} className="divide-y divide-line border-y border-line">
        {children}
      </div>
      {action}
    </section>
  );
}
