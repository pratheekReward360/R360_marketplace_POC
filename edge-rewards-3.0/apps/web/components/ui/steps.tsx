import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Flow progress (e.g. Flights: Fare → Travellers → Seats → Add-ons → Pay). */
export function Stepper({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <div className={className}>
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2" aria-current={on ? 'step' : undefined}>
            <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold', done ? 'bg-burgundy text-white' : on ? 'bg-white text-burgundy ring-2 ring-burgundy' : 'bg-white text-ink-3 ring-1 ring-line-strong')}>
              {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn('hidden truncate text-[14px] font-semibold sm:block', on ? 'text-ink' : 'text-ink-3')}>{s}</span>
            {i < steps.length - 1 && <span className={cn('h-0.5 min-w-3 flex-1 rounded-full', done ? 'bg-burgundy' : 'bg-line')} />}
          </li>
        );
      })}
    </ol>
    <p className="mt-2 t-caption text-ink-3 sm:hidden">
      Step {Math.min(current + 1, steps.length)} of {steps.length} · <span className="font-bold text-ink">{steps[Math.min(current, steps.length - 1)]}</span>
    </p>
    </div>
  );
}

/** Status tracker (orders, transfers, deal tracking). */
export function Timeline({ items, className }: { items: { title: ReactNode; sub?: ReactNode; state: 'done' | 'current' | 'todo' }[]; className?: string }) {
  return (
    <ol className={cn('relative', className)}>
      {items.map((it, i) => (
        <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && <span className={cn('absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5', it.state === 'done' ? 'bg-burgundy' : 'bg-line')} />}
          <span
            className={cn(
              'relative z-10 grid size-7 shrink-0 place-items-center rounded-full',
              it.state === 'done' && 'bg-burgundy text-white',
              it.state === 'current' && 'bg-white ring-2 ring-burgundy',
              it.state === 'todo' && 'bg-white ring-1 ring-line-strong',
            )}
          >
            {it.state === 'done' ? <Check className="size-4" strokeWidth={3} /> : it.state === 'current' ? <span className="size-2.5 animate-pulse rounded-full bg-burgundy" /> : null}
          </span>
          <div className="pt-0.5">
            <div className={cn('t-body font-bold', it.state === 'todo' ? 'text-ink-3' : 'text-ink')}>{it.title}</div>
            {it.sub && <div className="t-body-s text-ink-2">{it.sub}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Rating({ value, count, className }: { value: number; count?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 t-body-s', className)}>
      <span className="inline-flex h-6 items-center gap-1 rounded-md bg-burgundy px-1.5 text-[13px] font-bold text-white">
        {value.toFixed(1)}
        <svg viewBox="0 0 24 24" className="size-3 fill-current" aria-hidden>
          <path d="M12 2.8l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3.1-5.4 3.1 1.2-6L3.3 9.1l6.1-.7z" />
        </svg>
      </span>
      {count !== undefined && <span className="text-ink-3">{count.toLocaleString('en-IN')} reviews</span>}
    </span>
  );
}
