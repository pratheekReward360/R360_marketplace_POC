import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** The one card style: white, 16px radius, hairline border, soft shadow. */
export function Card({ className, interactive, ...rest }: ComponentProps<'div'> & { interactive?: boolean }) {
  return (
    <div
      data-card=""
      className={cn(
        'rounded-lg border border-line bg-surface shadow-card',
        interactive && 'transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised',
        className,
      )}
      {...rest}
    />
  );
}

/** A whole card that is a link. */
export function CardLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        'block rounded-lg border border-line bg-surface shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised active:scale-[.99]',
        className,
      )}
      {...rest}
    />
  );
}

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral' | 'new' | 'solid';

const tones: Record<Tone, string> = {
  brand: 'bg-lavender text-burgundy',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-white text-ink-2 ring-1 ring-inset ring-line',
  new: 'bg-lavender text-burgundy',
  solid: 'bg-burgundy text-white',
};

/** One tag style. Colour means something: success = done, warning = expiring. */
export function Badge({ tone = 'brand', className, children, icon }: { tone?: Tone; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold leading-none tracking-[0.01em]', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-line', className)} />;
}

/** Label + value rows (receipts, summaries). */
export function KV({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2', strong && 'mt-1.5 border-t border-line pt-3', className)}>
      <span className={cn('max-w-[60%] shrink-0', strong ? 't-body font-bold text-ink' : 't-body-s text-ink-3')}>{label}</span>
      <span className={cn('t-num text-right text-ink', strong ? 't-stat-s' : 't-body-s font-semibold')}>{value}</span>
    </div>
  );
}
