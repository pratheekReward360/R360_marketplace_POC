'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import type { subscriptions } from '@edge/api';
import { fmtDate, fmtDayMonth, fmtINR } from '@edge/core';
import { cn } from '@/lib/cn';
import { BrandLogo, Coin, Skeleton } from '@/components/ui';

type Sub = subscriptions.Subscription;

export const CYCLE: Record<Sub['plan']['cycle'], string> = { monthly: 'a month', quarterly: 'every 3 months', yearly: 'a year' };

export function statusLine(s: Sub): { text: string; tone: 'ink' | 'brand' | 'muted' | 'danger' } {
  if (s.status === 'paused') return { text: s.pause ? `Paused till ${fmtDayMonth(s.pause.until)}` : 'Paused', tone: 'muted' };
  if (s.status === 'cancelled') return { text: s.cancel ? `Cancelled · access till ${fmtDayMonth(s.cancel.effectiveOn)}` : 'Cancelled', tone: 'danger' };
  const d = s.renewsInDays ?? 0;
  return { text: d === 0 ? 'Renews today' : d === 1 ? 'Renews tomorrow' : d <= 7 ? `Renews in ${d} days` : `Renews ${d > 300 ? fmtDate(s.renewsOn!) : fmtDayMonth(s.renewsOn!)}`, tone: d <= 7 ? 'brand' : 'ink' };
}

const TONE = { ink: 'text-ink-2', brand: 'font-semibold text-burgundy', muted: 'text-ink-3', danger: 'font-semibold text-danger' } as const;

/** One subscription row card: logo · name + plan · status — price on the right, always "a month" in grey. */
export function SubCard({ s, className, variant = 'card' }: { s: Sub; className?: string; variant?: 'card' | 'row' }) {
  const st = statusLine(s);
  return (
    <Link
      href={s.href}
      transitionTypes={['nav-forward']}
      className={cn(
        'flex min-h-[76px] items-center gap-3.5 bg-white px-4 py-3 transition',
        variant === 'card' ? 'rounded-lg border border-line shadow-card hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised active:scale-[.99]' : 'hover:bg-canvas/60 lg:px-5',
        className,
      )}
    >
      <BrandLogo src={s.logo} name={s.name} size={44} className={cn(s.status !== 'active' && 'opacity-60 grayscale-[40%]')} />
      <span className="min-w-0 flex-1">
        <span className="block truncate t-body font-bold text-ink">{s.name}</span>
        <span className="block truncate t-body-s text-ink-2">{s.plan.name !== s.name ? s.plan.name : `${s.card.name.replace('Axis Bank ', '').replace(' Credit Card', '')} •••• ${s.card.last4}`}</span>
        <span className={cn('flex items-center gap-1 truncate t-caption', TONE[st.tone])}>
          {st.text}
          {s.status === 'active' && s.payWithPoints && (
            <>
              <span className="text-ink-3">·</span>
              <Coin size={13} />
              <span className="font-semibold text-burgundy">with points</span>
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block t-num t-body font-bold', s.status === 'active' ? 'text-ink' : 'text-ink-3')}>{fmtINR(s.plan.priceInr)}</span>
        <span className="block t-caption text-ink-3">{CYCLE[s.plan.cycle]}</span>
      </span>
    </Link>
  );
}

/** "All plans →" on the type scale (t-body-s). */
export function MoreLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('tap-target group inline-flex shrink-0 items-center gap-1 whitespace-nowrap t-body-s font-bold text-burgundy', className)}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function SubsTwoCol({ main, rail, className }: { main: ReactNode; rail: ReactNode; className?: string }) {
  return (
    <div className={cn('lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8', className)}>
      <div className="min-w-0 space-y-6 lg:space-y-8">{main}</div>
      <aside className="mt-6 space-y-5 lg:sticky lg:top-[136px] lg:mt-0">{rail}</aside>
    </div>
  );
}

export function CardHead({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 px-4 pb-3 pt-4 lg:px-5 lg:pt-5', className)}>
      <h2 className="t-h4 text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function SubCardSkeleton() {
  return (
    <div className="flex min-h-[76px] items-center gap-3.5 rounded-lg border border-line bg-white px-4 py-3">
      <Skeleton className="size-11 rounded-[10px]" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <Skeleton className="h-4 w-12" />
    </div>
  );
}

/** Big date block for renewals (day number + month caps). */
export function DateBlock({ iso, className }: { iso: string; className?: string }) {
  const d = new Date(iso + 'T00:00:00');
  return (
    <span className={cn('flex w-11 shrink-0 flex-col items-center rounded-md bg-canvas py-1', className)}>
      <span className="t-num t-h4 !leading-none text-ink">{d.getDate()}</span>
      <span className="mt-0.5 t-micro font-bold uppercase !leading-none text-ink-3">{d.toLocaleString('en-IN', { month: 'short' })}</span>
    </span>
  );
}
