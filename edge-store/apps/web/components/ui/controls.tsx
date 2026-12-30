'use client';

import { motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { Checkbox as RCheckbox, Slider as RSlider, Switch as RSwitch } from 'radix-ui';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { RadioList } from './filter-row';

/* ---------------- Chip ---------------- */
export function Chip({ selected, onClick, children, icon, className, count }: { selected?: boolean; onClick?: () => void; children: ReactNode; icon?: ReactNode; className?: string; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        // 40px chip on phone, 36px on web; the ::before extends the hit box to 44px+ without changing the look
        'relative inline-flex h-10 shrink-0 lg:h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition active:scale-[.97] before:absolute before:inset-x-0 before:-inset-y-1 before:content-[\'\']',
        selected ? 'bg-burgundy text-white shadow-cta' : 'bg-white text-ink-2 ring-1 ring-inset ring-line hover:ring-line-strong',
        className,
      )}
    >
      {icon}
      {children}
      {count !== undefined && <span className={cn('ml-0.5 rounded-full px-1.5 text-[12px]', selected ? 'bg-white/20' : 'bg-ink/[.06] text-ink-2')}>{count}</span>}
    </button>
  );
}

/** Horizontal chip row that scrolls on phone. The selected chip is kept in view (strip only, never the page). */
export function ChipRow({ children, className }: { children: ReactNode; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);
  useEffect(() => {
    const el = row.current;
    const chip = el?.querySelector('[aria-pressed="true"]');
    if (!el || !chip || chip === last.current || el.scrollWidth <= el.clientWidth) return;
    const r = chip.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    // Only move when the chip is clipped or under the 16px edge fades.
    if (r.left < box.left + 16 || r.right > box.right - 16) {
      el.scrollTo({ left: Math.max(0, el.scrollLeft + (r.left - box.left) - (el.clientWidth - r.width) / 2), behavior: last.current ? 'smooth' : 'auto' });
    }
    last.current = chip;
  });
  return (
    <div ref={row} className={cn('no-scrollbar -mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0', className)}>
      {children}
    </div>
  );
}

/* ---------------- Segmented ---------------- */
export function Segmented<T extends string>({ options, value, onChange, className, size = 'md' }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string; size?: 'sm' | 'md' }) {
  const id = useId();
  return (
    <div role="tablist" className={cn('inline-flex rounded-full bg-canvas p-1 ring-1 ring-inset ring-line', className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={on}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn('relative flex-1 whitespace-nowrap rounded-full px-4 font-bold transition-colors max-[359px]:px-2 before:absolute before:inset-x-0 before:-inset-y-1 before:content-[\'\']', size === 'sm' ? 'h-9 text-[13px] lg:h-8' : 'h-10 text-[14px] lg:h-9', on ? 'text-burgundy' : 'text-ink-3 hover:text-ink-2')}
          >
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-white shadow-card ring-1 ring-line" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Underline tabs ---------------- */
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: ReactNode; icon?: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // Keep the selected tab in view on phone (deep links like ?tab=transfers land on a far-right tab).
  // Scroll the strip only — never the page.
  useEffect(() => {
    const el = list.current;
    const tab = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !tab || el.scrollWidth <= el.clientWidth) return;
    const left = el.scrollLeft + (tab.getBoundingClientRect().left - el.getBoundingClientRect().left) - (el.clientWidth - tab.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: first.current ? 'auto' : 'smooth' });
    first.current = false;
  }, [value, tabs.length]); // tabs built from loaded data appear after the first render
  return (
    <div ref={list} role="tablist" className={cn('no-scrollbar flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line max-lg:-mx-4 max-lg:px-4 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]', className)}>
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value} role="tab" aria-selected={on} type="button" onClick={() => onChange(t.value)} className={cn('relative max-lg:tap flex h-12 shrink-0 items-center gap-2 whitespace-nowrap text-[15px] font-bold transition-colors', on ? 'text-burgundy' : 'text-ink-3 hover:text-ink-2')}>
            {t.icon}
            {t.label}
            {t.count !== undefined && <span className="rounded-full bg-ink/[.06] px-1.5 text-[12px] text-ink-2">{t.count}</span>}
            {on && <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-burgundy" />}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Switch (one toggle, burgundy) ---------------- */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <RSwitch.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-label={label}
      className="relative max-lg:tap inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-line-strong transition-colors data-[state=checked]:bg-burgundy disabled:opacity-50"
    >
      <RSwitch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white shadow-md transition-transform duration-200 data-[state=checked]:translate-x-[22px]" />
    </RSwitch.Root>
  );
}

/* ---------------- Checkbox ---------------- */
export function Checkbox({ checked, onChange, label, sub }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1.5">
      <RCheckbox.Root
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] bg-white ring-1 ring-inset ring-line-strong transition data-[state=checked]:bg-burgundy data-[state=checked]:ring-burgundy"
      >
        <RCheckbox.Indicator>
          <svg viewBox="0 0 16 16" className="size-3.5 text-white">
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </RCheckbox.Indicator>
      </RCheckbox.Root>
      <span className="min-w-0">
        <span className="block t-body-s font-semibold text-ink">{label}</span>
        {sub && <span className="block t-micro text-ink-3">{sub}</span>}
      </span>
    </label>
  );
}

/* ---------------- Radio cards ---------------- */
/** Built on RadioList: one Tab stop, arrow keys choose (with `browse` they only move, for sheets that close on a pick). */
export function RadioCards<T extends string>({ label, browse, value, onChange, options, className, cols = 1 }: { /** Spoken name of the group. */ label: string; browse?: boolean; value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; sub?: ReactNode; aside?: ReactNode; badge?: ReactNode }[]; className?: string; cols?: 1 | 2 | 3 }) {
  return (
    <RadioList aria-label={label} browse={browse} className={cn('grid min-w-0 gap-3 [&>*]:min-w-0', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => (browse || o.value !== value) && onChange(o.value)}
          className="group flex w-full min-w-0 items-start gap-3 rounded-lg bg-white p-4 text-left ring-1 ring-inset ring-line transition hover:ring-line-strong aria-checked:bg-blush aria-checked:ring-2 aria-checked:ring-burgundy"
        >
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-inset ring-line-strong group-aria-checked:ring-burgundy">
            {o.value === value && <span className="size-2.5 rounded-full bg-burgundy" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 t-body font-bold text-ink">
              {o.label}
              {o.badge}
            </span>
            {o.sub && <span className="mt-0.5 block t-body-s text-ink-2">{o.sub}</span>}
          </span>
          {o.aside && <span className="shrink-0 text-right">{o.aside}</span>}
        </button>
      ))}
    </RadioList>
  );
}

/* ---------------- Slider ---------------- */
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, className, limit }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; className?: string; /** Highest reachable value; the rest of the track shows as out of reach */ limit?: number }) {
  const cap = limit === undefined ? max : Math.max(min, Math.min(max, limit));
  const capPct = ((cap - min) / Math.max(1, max - min)) * 100;
  return (
    <RSlider.Root value={[Math.min(value, cap)]} onValueChange={([v]) => onChange(Math.min(v!, cap))} min={min} max={max} step={step} className={cn('relative flex h-7 w-full touch-none select-none items-center', className)}>
      <RSlider.Track className="relative h-2 grow overflow-hidden rounded-full bg-blush-strong">
        {capPct < 100 && (
          <span
            aria-hidden
            className="absolute inset-y-0 right-0 bg-[repeating-linear-gradient(135deg,var(--color-line)_0_4px,transparent_4px_8px)] bg-canvas"
            style={{ left: `${capPct}%` }}
          />
        )}
        <RSlider.Range className="absolute h-full rounded-full bg-gradient-to-r from-burgundy to-pink" />
      </RSlider.Track>
      <RSlider.Thumb aria-label={label} className="relative tap block size-6 rounded-full bg-white shadow-[0_2px_8px_rgb(74_10_38/.35)] ring-2 ring-burgundy transition-transform hover:scale-110 focus-visible:scale-110" />
    </RSlider.Root>
  );
}

/* ---------------- Quantity ---------------- */
export function QtyStepper({ value, onChange, min = 0, max = 9, size = 'md', label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; size?: 'sm' | 'md'; /** What is counted, for screen readers: "Masala dosa" */ label?: string }) {
  const btn = cn('relative tap grid place-items-center rounded-full bg-blush text-burgundy transition active:scale-90 disabled:opacity-35', size === 'sm' ? 'size-9' : 'size-11');
  return (
    <div className="inline-flex items-center gap-3">
      <button type="button" aria-label={label ? `Decrease, ${label}` : 'Decrease'} className={btn} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus className="size-4" />
      </button>
      <span className="t-num w-5 text-center text-[17px] font-bold" aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label={label ? `Increase, ${label}` : 'Increase'} className={btn} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
