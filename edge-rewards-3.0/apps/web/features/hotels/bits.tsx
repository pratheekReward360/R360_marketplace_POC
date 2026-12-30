'use client';

import { Check, Heart, Share2, Star } from 'lucide-react';
import { useState, ViewTransition, type ReactNode } from 'react';
import { hotels } from '@edge/api';
import { useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Coin, IconButton, toast } from '@/components/ui';
import { fmtNum } from '@edge/core';

/** Directional page slides (nav-forward / nav-back / nav-up), as in the Next.js view-transitions guide. */
export function PageTransition({ children }: { children: ReactNode }) {
  const map = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', 'nav-up': 'nav-up', default: 'none' };
  return (
    <ViewTransition enter={map} exit={map} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}

/** Hotel class (1–5 stars), small and quiet so it never competes with the guest rating. */
export function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-px text-ink-3', className)} aria-label={`${n}-star hotel`} role="img">
      {Array.from({ length: n }, (_, i) => (
        <Star key={i} className="size-3 fill-current" strokeWidth={0} aria-hidden />
      ))}
    </span>
  );
}

/** "✓ Free cancellation" — inclusions in plain ink, not green chips (design review). */
export function Included({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 t-caption text-ink-2', className)}>
      <Check className="size-3.5 shrink-0 text-burgundy" strokeWidth={2.6} aria-hidden />
      {children}
    </span>
  );
}

/** Saved state with an optimistic toggle (heart on cards, detail header and the phone app bar). */
export function useSave(id: string, saved: boolean) {
  const [on, setOn] = useState(saved);
  const [prev, setPrev] = useState(saved);
  if (prev !== saved) {
    setPrev(saved);
    setOn(saved);
  }
  const save = useApiMutation(hotels.save, {
    invalidates: [hotels.search, hotels.getHotel],
    onError: () => {
      setOn((v) => !v);
      toast.error('Could not update your saved stays');
    },
  });
  const toggle = () => {
    const next = !on;
    setOn(next);
    save.mutate({ params: { id }, body: { saved: next } });
    toast(next ? 'Saved to your stays' : 'Removed from saved');
  };
  return { on, toggle };
}

export function SaveButton({ id, saved, name, variant = 'glass', className }: { id: string; saved: boolean; name: string; variant?: 'glass' | 'outline'; className?: string }) {
  const { on, toggle } = useSave(id, saved);
  return (
    <IconButton
      label={on ? `Remove ${name} from saved` : `Save ${name}`}
      variant={variant}
      aria-pressed={on}
      className={cn('size-10', className)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }}
    >
      <HeartIcon on={on} />
    </IconButton>
  );
}

export function HeartIcon({ on }: { on: boolean }) {
  return <Heart className={cn('size-5 transition', on ? 'fill-burgundy text-burgundy' : 'text-ink')} />;
}

export async function shareLink(title: string) {
  const url = window.location.href;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
    }
  } catch {
    /* share sheet dismissed */
  }
}

export function ShareButton({ title, variant = 'outline' }: { title: string; variant?: 'glass' | 'outline' }) {
  return (
    <IconButton label="Share" variant={variant} className="size-10" onClick={() => shareLink(title)}>
      <Share2 className="size-5 text-ink" />
    </IconButton>
  );
}

/** Small uppercase label above a group inside a card. */
export function GroupLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('t-eyebrow text-ink-3', className)}>{children}</p>;
}

/** Coin + number + unit, with the unit on the number's baseline (the kit pattern for hand-built totals). */
export function Amount({ points, size = 'stat', unit = 'pts', className }: { points: number; size?: 'stat-l' | 'stat' | 'stat-s' | 'body'; unit?: string; className?: string }) {
  const num = { 'stat-l': 't-stat-l', stat: 't-stat', 'stat-s': 't-stat-s', body: 't-num t-body font-bold' }[size];
  const coin = { 'stat-l': 26, stat: 20, 'stat-s': 17, body: 15 }[size];
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', className)}>
      <Coin size={coin} />
      <span className="inline-flex items-baseline gap-1">
        <span className={cn(num, 'text-ink')}>{fmtNum(points)}</span>
        <span className={cn('font-semibold text-ink-3', size === 'stat-l' ? 't-body-s' : 't-caption')}>{unit}</span>
      </span>
    </span>
  );
}
