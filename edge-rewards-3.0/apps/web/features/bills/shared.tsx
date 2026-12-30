'use client';

import Link from 'next/link';
import { ArrowRight, CircleCheck, GraduationCap, Cylinder, Repeat, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { bills } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { BrandLogo, Coin, Icon, Skeleton } from '@/components/ui';

/** Icons the kit map doesn't carry yet (LPG, education) — same 2px outline set. */
const EXTRA = { lpg: Cylinder, education: GraduationCap } as const;

export function Glyph({ name, className = 'size-5' }: { name: string; className?: string }) {
  const X = EXTRA[name as keyof typeof EXTRA];
  if (X) return <X className={className} strokeWidth={2} aria-hidden />;
  return <Icon name={name} className={className} />;
}

/**
 * The one icon tile for billers without official art: same box, 22% radius and hairline keyline as the BrandLogo
 * app tiles it sits next to, so a list of logos and icons reads as one system.
 */
export function BillIcon({ name, size = 44, className }: { name: string; size?: 44 | 36 | 32; className?: string }) {
  const box = size === 44 ? 'size-11' : size === 36 ? 'size-9' : 'size-8';
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-[22%] bg-blush text-burgundy ring-1 ring-inset ring-black/[.06]', box, className)}>
      <Glyph name={name} className={size === 44 ? 'size-5' : 'size-4'} />
    </span>
  );
}

/** Real logo tile when we have one, otherwise the outline icon tile. One size per list. */
export function BillerMark({ logo, icon, name, size = 44, className }: { logo: string | null; icon: string; name: string; size?: 44 | 36 | 32; className?: string }) {
  if (logo) return <BrandLogo src={logo} name={name} size={size} className={className} />;
  return <BillIcon name={icon} size={size} className={className} />;
}

export const CATEGORY_TITLE: Record<bills.BillCategoryId, { lead: string; accent: string }> = {
  electricity: { lead: 'Pay your ', accent: 'electricity bill' },
  mobile: { lead: 'Pay your ', accent: 'postpaid bill' },
  broadband: { lead: 'Pay your ', accent: 'broadband bill' },
  dth: { lead: 'Recharge your ', accent: 'DTH' },
  gas: { lead: 'Pay your ', accent: 'piped gas bill' },
  water: { lead: 'Pay your ', accent: 'water bill' },
  fastag: { lead: 'Recharge your ', accent: 'FASTag' },
  insurance: { lead: 'Pay your ', accent: 'insurance premium' },
  'credit-card': { lead: 'Pay a ', accent: 'credit card bill' },
  lpg: { lead: 'Book your ', accent: 'LPG cylinder' },
  education: { lead: 'Pay ', accent: 'education fees' },
  municipal: { lead: 'Pay your ', accent: 'property tax' },
};

export function dueText(days: number) {
  if (days < 0) return `Overdue by ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

type Tone = 'ink' | 'brand' | 'success' | 'warning' | 'danger' | 'muted';
const TONE: Record<Tone, string> = {
  ink: 'text-ink-2',
  brand: 'font-bold text-burgundy',
  success: 'font-semibold text-success',
  warning: 'font-bold text-warning',
  danger: 'font-bold text-danger',
  muted: 'text-ink-3',
};

/** One status line per biller — text only, colour carries meaning (critique: one chip style). */
export function statusOf(a: bills.BillAccount): { text: string; tone: Tone; icon?: ReactNode } {
  switch (a.status) {
    case 'overdue':
      return { text: dueText(a.bill!.dueInDays), tone: 'danger', icon: <TriangleAlert className="size-3.5" /> };
    case 'due': {
      const d = a.bill!.dueInDays;
      return d <= 3 ? { text: dueText(d), tone: 'brand' } : { text: `Due ${fmtDayMonth(a.bill!.dueOn)}`, tone: 'ink' };
    }
    case 'autopay':
      return { text: `Autopay ${fmtDayMonth(a.autopay?.nextRunOn ?? a.bill!.dueOn)}`, tone: 'ink', icon: <Repeat className="size-3.5" /> };
    case 'low':
      return { text: 'Low balance', tone: 'warning', icon: <TriangleAlert className="size-3.5" /> };
    case 'paid':
      return a.mode === 'recharge' && a.balanceInr !== null
        ? { text: 'Prepaid', tone: 'ink' }
        : { text: a.lastPayment ? `Paid ${fmtDayMonth(a.lastPayment.paidAt)}` : 'Paid', tone: 'success', icon: <CircleCheck className="size-3.5" /> };
    default:
      return { text: 'No bill due', tone: 'muted' };
  }
}

export function StatusText({ account, className, size = 'caption' }: { account: bills.BillAccount; className?: string; size?: 'caption' | 'body-s' }) {
  const s = statusOf(account);
  return (
    <span className={cn('inline-flex items-center gap-1', size === 'caption' ? 't-caption' : 't-body-s', TONE[s.tone], className)}>
      {s.icon}
      {s.text}
    </span>
  );
}

/** Amount shown on a biller row: the bill, the prepaid balance, or the last payment. */
export function rowAmount(a: bills.BillAccount) {
  if (a.bill) return a.bill.amountInr;
  if (a.mode === 'recharge' && a.balanceInr !== null) return a.balanceInr;
  return a.lastPayment?.amountInr ?? 0;
}

export function billerTitle(a: bills.BillAccount) {
  return a.billerName;
}
export function billerSub(a: bills.BillAccount) {
  // Cards: "Visa •••• 4521" (the row title already says it's a card).
  if (a.category === 'credit-card') return `${a.nickname ?? 'Card'} ${consumerShort(a.consumer)}`;
  return [a.nickname, a.consumer].filter(Boolean).join(' · ');
}
/** "Consumer no. •••• 4822" → "•••• 4822" (the short form for narrow rows). */
export const consumerShort = (consumer: string) => (consumer.includes('•') ? `•••• ${consumer.split('•').pop()!.trim()}` : consumer);

/** Phone sub in two parts: the nickname may truncate, the last digits never do. */
export function billerSubParts(a: bills.BillAccount): { lead: string; tail: string; sep: string } {
  if (a.category === 'credit-card') return { lead: a.nickname ?? 'Card', tail: consumerShort(a.consumer), sep: ' ' };
  return { lead: a.nickname ?? a.categoryName, tail: consumerShort(a.consumer), sep: ' · ' };
}

/** Phone: nickname + the last 4 only, so the part that tells two billers apart never gets cut. */
export function billerSubShort(a: bills.BillAccount) {
  if (a.category === 'credit-card') return billerSub(a);
  const tail = consumerShort(a.consumer);
  return [a.nickname ?? a.categoryName, tail].join(' · ');
}

export const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** How a payment was paid, short: "🪙 11,700 pts", "🪙 Points + card", "Card •••• 4521". Full card name stays on the receipt. */
export function PaidWith({ r }: { r: bills.BillReceipt }) {
  if (r.paid.inr === 0)
    return (
      <span className="inline-flex items-center gap-1">
        <Coin size={14} /> <span className="t-num">{fmtNum(r.paid.points)}</span> pts
      </span>
    );
  if (r.paid.points > 0)
    return (
      <span className="inline-flex items-center gap-1">
        <Coin size={14} /> Points + card
      </span>
    );
  return <span>Card •••• {r.paid.cardLast4}</span>;
}

/** "All payments →" — on the type scale (t-body-s), one style for section links in these journeys. */
export function MoreLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('tap-target group inline-flex shrink-0 items-center gap-1 whitespace-nowrap t-body-s font-bold text-burgundy', className)}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function BbpsNote({ className }: { className?: string }) {
  return (
    <p className={cn('flex items-start gap-2 t-caption text-ink-3', className)}>
      <ShieldCheck className="mt-px size-4 shrink-0 text-burgundy" aria-hidden />
      <span>Paid through Bharat BillPay (NPCI). The biller gets it instantly, and every payment has a BBPS reference.</span>
    </p>
  );
}

/** Small bar chart: last few bills, the latest one in burgundy. */
export function MiniBars({ data, className, highlightLast = true }: { data: { label: string; value: number }[]; className?: string; highlightLast?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={cn('flex h-[148px] items-end gap-2 border-b border-line pb-0 sm:gap-4', className)}>
      {data.map((d, i) => {
        const last = highlightLast && i === data.length - 1;
        return (
          <div key={`${d.label}-${i}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className={cn('mb-1.5 t-num t-micro font-bold', last ? 'text-burgundy' : 'text-ink-2')}>{fmtINR(d.value)}</span>
            <motion.span
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(6, (d.value / max) * 96)}px` }}
              transition={{ type: 'spring', stiffness: 220, damping: 26, delay: i * 0.04 }}
              className={cn('w-full max-w-10 rounded-t-md', last ? 'bg-burgundy' : 'bg-blush-strong')}
            />
          </div>
        );
      })}
    </div>
  );
}
export function MiniBarLabels({ data }: { data: { label: string }[] }) {
  return (
    <div className="mt-2 flex gap-2 sm:gap-4">
      {data.map((d, i) => (
        <span key={`${d.label}-${i}`} className="min-w-0 flex-1 text-center t-micro text-ink-3">
          {d.label}
        </span>
      ))}
    </div>
  );
}

export function RowsSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('divide-y divide-line rounded-lg border border-line bg-white', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-[72px] items-center gap-3.5 px-4 lg:px-5">
          <Skeleton className="size-11 rounded-[14px]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Two-column web layout with a sticky right rail. */
export function TwoCol({ main, rail, className }: { main: ReactNode; rail: ReactNode; className?: string }) {
  return (
    <div className={cn('lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8', className)}>
      <div className="min-w-0 space-y-6 lg:space-y-8">{main}</div>
      <aside className="mt-6 space-y-5 lg:sticky lg:top-[136px] lg:mt-0">{rail}</aside>
    </div>
  );
}

export function CardTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 px-4 pb-3 pt-4 lg:px-5 lg:pt-5', className)}>
      <h2 className="t-h4 text-ink">{children}</h2>
      {action}
    </div>
  );
}
