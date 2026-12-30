'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Clock, Gift, Heart, Laptop, Plane, Shirt, ShoppingBasket, Smartphone, Sparkles, Store, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { useEffect, useState, ViewTransition, type ReactNode } from 'react';
import { deals } from '@edge/api';
import { nb as coreNb } from '@edge/core';
import { useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ArrowLink, Badge, BrandLogo, Skeleton, toast } from '@/components/ui';

export type DealCardData = deals.DealCard;

export const CATEGORY_ICON: Record<deals.DealCategoryId, LucideIcon> = {
  fashion: Shirt,
  electronics: Laptop,
  beauty: Sparkles,
  mobiles: Smartphone,
  travel: Plane,
  gifting: Gift,
  food: UtensilsCrossed,
  grocery: ShoppingBasket,
};

export const CATEGORY_TITLE: Record<deals.DealCategoryId, string> = {
  fashion: 'Fashion',
  electronics: 'Electronics',
  beauty: 'Beauty & wellness',
  mobiles: 'Mobiles',
  travel: 'Travel',
  gifting: 'Gifting',
  food: 'Food & dining',
  grocery: 'Grocery',
};

export const isCategory = (c: string): c is deals.DealCategoryId => c in CATEGORY_TITLE;

/** "5X EDGE REWARD Points" stays one unit when the line wraps. */
export const nb = (s: string) =>
  coreNb(s)
    .replace(/EDGE REWARD Points/g, 'EDGE\u00a0REWARD\u00a0Points')
    .replace(/EDGE REWARDS/g, 'EDGE\u00a0REWARDS')
    .replace(/EDGE Miles/g, 'EDGE\u00a0Miles')
    .replace(/5X /g, '5X\u00a0');

/** Short hero line for cards: "Flat 7% cashback" → "7% cashback", "5X EDGE REWARD Points" → "5X points". */
export const cardHero = (accent: string) => accent.replace(/^Flat /, '').replace('EDGE REWARD Points', 'points').replace('instant discount', 'off');
/** Short second line for cards: "or 5X EDGE REWARD Points" → "or 5X points". */
export const cardRest = (rest: string) => rest.trim().replace('EDGE REWARD Points', 'points');

/* ---------------- logos ---------------- */

type LogoSize = 'xs' | 'sm' | 'md' | 'lg';
const SQUARE: Record<LogoSize, [number, string]> = { xs: [36, ''], sm: [48, ''], md: [44, 'lg:!size-[52px]'], lg: [72, 'lg:!size-[88px]'] };

/**
 * One logo footprint for every deal: a rounded square through the shared <BrandLogo>, which maps each brand
 * to its one piece of art (app-icon tile or square brand mark), so a deal shows the same logo as everywhere else.
 * `framed` adds the white keyline used where the logo overlaps a photo.
 */
export function DealLogo({ src, name, size = 'md', framed, className }: { src: string; name: string; size?: LogoSize; framed?: boolean; className?: string }) {
  const [px, lg] = SQUARE[size];
  const inner = <BrandLogo src={src} name={name} size={px} className={lg} />;
  if (!framed) return className ? <span className={cn('inline-flex', className)}>{inner}</span> : inner;
  return <span className={cn('inline-flex w-fit rounded-[26%] bg-white p-[3px] shadow-card', className)}>{inner}</span>;
}

/** Wallet data only after mount: other parts of the page may already have it cached, which would break hydration. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

/* ---------------- time ---------------- */

/** "Now" in the browser only (null during prerender), refreshed every `ms`. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function fmtLeft(msLeft: number, long = false) {
  if (msLeft <= 0) return 'Ended';
  const d = Math.floor(msLeft / 86_400_000);
  const h = Math.floor((msLeft % 86_400_000) / 3_600_000);
  const m = Math.floor((msLeft % 3_600_000) / 60_000);
  const s = Math.floor((msLeft % 60_000) / 1000);
  if (long) return d >= 1 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  if (d >= 1) return `${d}d ${pad(h)}h`;
  if (h >= 1) return `${h}h ${pad(m)}m`;
  return m >= 1 ? `${m}m` : 'Under 1m';
}

/** Live countdown. Under 24 hours it turns amber (expiring). */
export function Countdown({ endsAt, variant = 'badge', long, prefix = 'Ends in ', urgentMs = 86_400_000, className }: { endsAt: string; variant?: 'badge' | 'text' | 'plain'; long?: boolean; prefix?: string; urgentMs?: number; className?: string }) {
  const now = useNow(long ? 1000 : 30_000);
  if (now === null) return <span className={cn('inline-block', variant === 'badge' ? 'h-6 w-24' : 'h-4 w-12', className)} aria-hidden />;
  const left = new Date(endsAt).getTime() - now;
  const urgent = left > 0 && left < urgentMs;
  const label = left <= 0 ? 'Ended' : `${prefix}${fmtLeft(left, long)}`;
  if (variant === 'plain') return <span className={cn('t-num', urgent && 'text-warning', className)}>{left <= 0 ? 'Ended' : fmtLeft(left, long)}</span>;
  if (variant === 'text')
    return (
      <span className={cn('inline-flex shrink-0 items-center gap-1 t-micro font-bold', urgent ? 'text-warning' : 'text-ink-3', className)}>
        <Clock className="size-3.5" aria-hidden />
        <span className="t-num">{left <= 0 ? 'Ended' : fmtLeft(left, long)}</span>
      </span>
    );
  return (
    <Badge tone={urgent ? 'warning' : 'neutral'} icon={<Clock className="size-3.5" aria-hidden />} className={className}>
      <span className="t-num">{label}</span>
    </Badge>
  );
}

/* ---------------- save ---------------- */

const SAVE_INVALIDATES = [deals.getHome, deals.listDeals, deals.getDeal, deals.listSaved];

export function useSaveDeal(id: string, brand: string, saved: boolean) {
  const router = useRouter();
  const [on, setOn] = useState(saved);
  useEffect(() => setOn(saved), [saved]);
  const add = useApiMutation(deals.save, { invalidates: SAVE_INVALIDATES });
  const del = useApiMutation(deals.unsave, { invalidates: SAVE_INVALIDATES });
  const toggle = () => {
    const next = !on;
    setOn(next);
    navigator.vibrate?.(8);
    if (next)
      add.mutate(
        { params: { id } },
        {
          onSuccess: () => toast.success(`${brand} saved`, { description: 'We will remind you a day before it ends.', action: { label: 'View', onClick: () => router.push('/deals/saved') } }),
          onError: (e) => (setOn(!next), toast.error(e.message)),
        },
      );
    else
      del.mutate(
        { params: { id } },
        {
          onSuccess: () => toast(`Removed ${brand} from saved`, { action: { label: 'Undo', onClick: () => (setOn(true), add.mutate({ params: { id } })) } }),
          onError: (e) => (setOn(!next), toast.error(e.message)),
        },
      );
  };
  return { on, toggle };
}

export function SaveButton({ id, brand, saved, variant = 'glass', className }: { id: string; brand: string; saved: boolean; variant?: 'glass' | 'plain' | 'labelled'; className?: string }) {
  const { on, toggle } = useSaveDeal(id, brand, saved);
  const heart = <Heart className={cn('size-5 transition-transform duration-200', on ? 'scale-110 fill-burgundy text-burgundy' : variant === 'labelled' ? 'text-burgundy' : 'text-ink-2')} strokeWidth={2} aria-hidden />;
  if (variant === 'labelled')
    return (
      <button type="button" onClick={toggle} aria-pressed={on} className={cn('inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-[15px] font-bold text-burgundy transition hover:bg-blush active:scale-[.97]', className)}>
        {heart}
        {on ? 'Saved' : 'Save deal'}
      </button>
    );
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? `Remove ${brand} from saved deals` : `Save ${brand} deal`}
      title={on ? 'Saved' : 'Save deal'}
      className={cn(
        'grid shrink-0 place-items-center rounded-full transition active:scale-90',
        variant === 'glass' ? 'size-11 bg-white/92 shadow-card backdrop-blur hover:bg-white' : 'size-11 hover:bg-ink/5',
        className,
      )}
    >
      {heart}
    </button>
  );
}

/* ---------------- cards ---------------- */

/** Deal card: photo band, logo overlapping it, the offer as the hero line, live countdown. */
export function DealTile({ deal, className, sizes = '(min-width:1024px) 400px, 50vw', urgentMs }: { deal: DealCardData; className?: string; sizes?: string; urgentMs?: number }) {
  return (
    <div className={cn('group relative h-full', className)}>
      <Link
        href={deal.href}
        transitionTypes={['nav-forward']}
        className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised active:scale-[.99]"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-[#E9E4EA] lg:aspect-[16/9]">
          <ViewTransition name={`deal-${deal.id}`} share="morph" default="none">
            <Image src={deal.image} alt="" fill sizes={sizes} className="object-cover transition duration-700 group-hover:scale-[1.04]" />
          </ViewTransition>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(27_27_34/0)_50%,rgb(27_27_34/.3))]" />
          {deal.badge && (
            <Badge tone="brand" className="absolute left-2.5 top-2.5 max-w-[calc(100%-64px)] truncate lg:left-3 lg:top-3">
              {deal.badge.label}
            </Badge>
          )}
        </div>
        <div className="relative flex flex-1 flex-col px-3.5 pb-3.5 lg:px-5 lg:pb-5">
          <DealLogo src={deal.brand.logo} name={deal.brand.name} framed className="-mt-6 mb-2 lg:-mt-7" />
          <p className="truncate t-caption font-bold text-ink-2">{deal.brand.name}</p>
          <p className="mt-0.5 truncate t-h4 title-accent lg:t-h3">{cardHero(deal.headline.accent)}</p>
          <p className="mt-0.5 line-clamp-2 min-h-9 t-caption text-ink-2 lg:min-h-10 lg:t-body-s">{nb(cardRest(deal.headline.rest))}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-3">
            <Countdown endsAt={deal.endsAt} variant="text" urgentMs={urgentMs} />
            {deal.mode === 'instore' && (
              <span className="inline-flex shrink-0 items-center gap-1 t-micro font-bold text-ink-3">
                <Store className="size-3.5" aria-hidden /> In store
              </span>
            )}
          </div>
        </div>
      </Link>
      <SaveButton id={deal.id} brand={deal.brand.name} saved={deal.saved} className="absolute right-2 top-2 lg:right-3 lg:top-3" />
    </div>
  );
}

export function DealTileSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-white', className)}>
      <Skeleton className="aspect-[16/10] w-full rounded-none lg:aspect-[16/9]" />
      <div className="px-3.5 pb-3.5 lg:px-5 lg:pb-5">
        <Skeleton className="-mt-6 size-[50px] rounded-[26%] ring-4 ring-white lg:-mt-7 lg:size-[58px]" />
        <Skeleton className="mt-2 h-3 w-1/3" />
        <Skeleton className="mt-2.5 h-5 w-2/3" />
        <Skeleton className="mt-2 h-3 w-1/2" />
        <Skeleton className="mt-5 h-3 w-1/4" />
      </div>
    </div>
  );
}

/** Grid used by the home "Top deals", category pages and saved deals: 2 columns on phone, 3 on web. */
export function DealGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-5', className)}>{children}</div>;
}

export function SubHeader({ title, sub, action, className, children }: { title: ReactNode; sub?: ReactNode; action?: { href: string; label: string }; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4 lg:mb-5', className)}>
      <div className="min-w-0">
        <h2 className="t-h3 text-ink">{title}</h2>
        {sub && <p className="mt-0.5 t-body-s text-ink-2">{sub}</p>}
      </div>
      {children}
      {action && (
        <ArrowLink href={action.href} className="-my-3 min-h-11 text-[14px]">
          {action.label}
        </ArrowLink>
      )}
    </div>
  );
}

/**
 * Numbered steps ("How it works"): 3-up on web, a vertical list on phone.
 * `current` is the next thing to do (filled); earlier steps show a tick.
 */
export function NumberedSteps({ steps, current = 0, vertical, className }: { steps: { title: ReactNode; body: ReactNode }[]; current?: number; vertical?: boolean; className?: string }) {
  const row = !vertical;
  return (
    <ol className={cn('grid gap-5 lg:gap-6', row && steps.length === 3 && 'lg:grid-cols-3', row && steps.length === 4 && 'lg:grid-cols-4', className)}>
      {steps.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <li key={i} className={cn('relative flex gap-3.5', row && 'lg:flex-col lg:gap-3')}>
            {i < steps.length - 1 && (
              <>
                <span aria-hidden className={cn('absolute left-[15px] top-9 h-[calc(100%-16px)] w-0.5', row && 'lg:hidden', done ? 'bg-burgundy' : 'bg-line')} />
                {row && <span aria-hidden className={cn('absolute left-11 right-1 top-[15px] hidden h-0.5 lg:block', done ? 'bg-burgundy' : 'bg-line')} />}
              </>
            )}
            <span
              className={cn(
                'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-bold',
                done || on ? 'bg-burgundy text-white' : 'bg-white text-burgundy ring-2 ring-inset ring-blush-strong',
              )}
            >
              {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <div className={cn('min-w-0 pt-1', row && 'lg:pt-0')}>
              <p className="t-body font-bold text-ink">{s.title}</p>
              <p className="mt-0.5 t-body-s text-ink-2">{s.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
