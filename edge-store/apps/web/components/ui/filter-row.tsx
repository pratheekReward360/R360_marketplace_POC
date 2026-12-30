'use client';

import { Check } from 'lucide-react';
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The one filter row for every filter sheet and rail (store, brands…):
 * indicator · optional 28px lead (icon, glyph or logo) · title and sub · right-aligned trailing column (count or price).
 * `single` = choose one (round indicator), `multi` = choose any (square check).
 * An option with nothing behind it (`empty`) is dimmed and can't be picked, unless it is already on.
 *
 *   <FilterGroup title="Stops" aside="From, pts">
 *     <FilterRow mode="multi" selected={on} onToggle={…} sub="12 products">In stock</FilterRow>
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

/** One Tab stop for a list of radios: the focused one, else the chosen one, else the first that can be picked. */
function setTabStop(list: HTMLElement) {
  const radios = [...list.querySelectorAll<HTMLButtonElement>('[role=radio]')];
  const live = radios.filter((r) => !r.disabled);
  const stop = live.find((r) => r === document.activeElement) ?? live.find((r) => r.getAttribute('aria-checked') === 'true') ?? live[0];
  for (const r of radios) r.tabIndex = r === stop ? 0 : -1;
}

/**
 * A radio group for `single` FilterRows: Tab goes in and out, the arrow keys move and choose.
 * With `browse`, arrows only move and Space or Enter chooses: for sheets that close once something is picked.
 */
export function RadioList({ browse, children, ...rest }: { browse?: boolean } & Omit<ComponentProps<'div'>, 'role' | 'ref' | 'onKeyDown' | 'onFocus' | 'onBlur'>) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (list.current) setTabStop(list.current);
  });
  return (
    <div
      {...rest}
      ref={list}
      role="radiogroup"
      onFocus={(e) => setTabStop(e.currentTarget)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setTabStop(e.currentTarget)}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        const live = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]:not(:disabled)')];
        const at = live.findIndex((r) => r === document.activeElement);
        if (at < 0) return;
        e.preventDefault();
        const next = live[(at + step + live.length) % live.length]!;
        next.focus();
        if (!browse && next.getAttribute('aria-checked') !== 'true') next.click();
      }}
    >
      {children}
    </div>
  );
}

/** A titled list of FilterRows with one hairline between rows. `aside` labels the trailing column ("From, pts"). */
export function FilterGroup({ title, aside, children, className, role = 'group', action }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; role?: 'group' | 'radiogroup'; /** e.g. "Show all 14" under the list */ action?: ReactNode }) {
  const rows = 'divide-y divide-line border-y border-line';
  return (
    <section className={className}>
      <div className="flex items-end justify-between gap-3 pb-1">
        <p className="t-eyebrow text-ink-3">{title}</p>
        {aside && <p className="t-micro font-semibold text-ink-3">{aside}</p>}
      </div>
      {role === 'radiogroup' ? (
        <RadioList aria-label={title} className={rows}>
          {children}
        </RadioList>
      ) : (
        <div role="group" aria-label={title} className={rows}>
          {children}
        </div>
      )}
      {action}
    </section>
  );
}
