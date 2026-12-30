'use client';

import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Coins,
  CreditCard,
  Eye,
  Gift,
  Hotel,
  MessageSquareText,
  Plane,
  PlaneTakeoff,
  ReceiptIndianRupee as Receipt,
  Repeat,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { aha } from '@edge/api';
import { cn } from '@/lib/cn';

/** AHA!'s icon names (contract `icon` fields) → one outline icon set. */
const ICONS: Record<string, LucideIcon> = {
  plane: Plane,
  'plane-takeoff': PlaneTakeoff,
  hotel: Hotel,
  gift: Gift,
  bell: Bell,
  card: CreditCard,
  transfer: ArrowLeftRight,
  sparkles: Sparkles,
  repeat: Repeat,
  clock: Clock,
  calendar: CalendarDays,
  message: MessageSquareText,
  coins: Coins,
  receipt: Receipt,
  check: Check,
  settings: Settings,
  eye: Eye,
  search: Search,
  bag: ShoppingBag,
  tag: Tag,
  ticket: Ticket,
};

export function AhaIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const C = (name && ICONS[name]) || Sparkles;
  return <C className={className ?? 'size-5'} strokeWidth={2} aria-hidden />;
}

/** Icon in a soft brand tile (same spec as the kit's IconTile, with AHA!'s icon names). */
export function AhaIconTile({ name, className, size = 44 }: { name: string | null | undefined; className?: string; size?: number }) {
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy', className)} style={{ width: size, height: size }}>
      <AhaIcon name={name} className="size-[20px]" />
    </span>
  );
}

export const topicIcon: Record<aha.Topic, string> = {
  travel: 'plane',
  points: 'sparkles',
  transfer: 'transfer',
  bills: 'card',
  gifts: 'gift',
  subscriptions: 'repeat',
  trips: 'plane-takeoff',
  general: 'message',
};

/**
 * The AHA! orb at small sizes. Below 32px the word "AHA!" is unreadable, so the small orb carries a
 * sparkle (design-review note) — same gradient as the kit's AhaOrb.
 */
export function MiniOrb({ size = 30, className, glow }: { size?: number; className?: string; glow?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full text-white', glow && 'shadow-[0_6px_18px_-4px_rgb(200_15_85/.55)]', className)}
      style={{ width: size, height: size, background: 'radial-gradient(circle at 30% 25%, #ff4f8f 0%, #c80f55 45%, #6e0f38 100%)' }}
    >
      <Sparkles style={{ width: size * 0.48, height: size * 0.48 }} strokeWidth={2.2} />
    </span>
  );
}

/** Minimal rich text for AHA! replies: paragraphs, "- " bullet lists and **bold**. */
export function RichText({ text, caret, className }: { text: string; caret?: boolean; className?: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className={cn('space-y-2.5', className)}>
      {blocks.map((b, i) => {
        const last = i === blocks.length - 1;
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*[-•]\s+/.test(l)) && lines.length > 0 && b.trim()) {
          return (
            <ul key={i} className="space-y-1.5">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-burgundy" />
                  <span className="min-w-0">
                    {inline(l.replace(/^\s*[-•]\s+/, ''))}
                    {caret && last && j === lines.length - 1 && <Caret />}
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {inline(b)}
            {caret && last && <Caret />}
          </p>
        );
      })}
    </div>
  );
}

function inline(s: string): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <strong key={i} className="font-bold text-ink">{nb(x.slice(2, -2))}</strong> : <Fragment key={i}>{nb(x)}</Fragment>));
}

/* ───────────── Line breaking: never split names, dates, times or hyphenated words ───────────── */

const NBSP = '\u00a0';
const NAMES = [
  'Travel EDGE',
  'EDGE REWARD Points',
  'EDGE REWARDS',
  'EDGE Miles',
  'Grab Deals',
  'AHA! is watching',
  'Air India',
  'Singapore Airlines',
  'KrisFlyer miles',
  'Amazon Prime',
  'YouTube Premium',
  'Barbeque Nation',
  'Cliffside Resort',
  'Seaview Villa',
  'Palm Grove',
  'Ozran Beach',
  'Candolim Beach',
  'Benaulim Beach',
  'Burgundy card',
  'Atlas card',
  'New Delhi',
];
const GLUE = [
  /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/g, // 24 Oct
  /\b\d{1,2}(?::\d{2})? (?:am|pm)\b/g, // 9:00 am, 10 pm
  /\b(?:6E|AI|QP|IX|SQ|UK) \d{2,4}\b/g, // 6E 5102
  /[\d,]+ (?:pts|points|nights?|days?|miles|min|hours?)\b/g, // 48,250 pts
  /₹[\d,]+ (?:a month|a year)/g,
];

/** Copy with non-breaking spaces in brand names, dates, times, flight numbers and amounts. */
export function nbText(s: string) {
  let t = s;
  for (const n of NAMES) if (t.includes(n)) t = t.split(n).join(n.replace(/ /g, NBSP));
  for (const r of GLUE) t = t.replace(r, (m) => m.replace(/ /g, NBSP));
  return t;
}

/** nbText + hyphenated words ("sea-view", "check-in") kept on one line. */
export function nb(s: string | null | undefined): ReactNode {
  if (!s) return s;
  const parts = nbText(s).split(/([\p{L}\d]+(?:-[\p{L}\d]+)+)/u);
  if (parts.length === 1) return parts[0];
  return parts.map((x, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {x}
      </span>
    ) : (
      <Fragment key={i}>{x}</Fragment>
    ),
  );
}

export function Caret() {
  return <span aria-hidden className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse rounded-full bg-burgundy" />;
}

/** Three bouncing dots: AHA! is thinking. */
export function TypingDots({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} role="status" aria-label="AHA! is thinking">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-2 animate-bounce rounded-full bg-burgundy/70" style={{ animationDelay: `${i * 140}ms`, animationDuration: '1s' }} />
      ))}
    </span>
  );
}

export const CARD_LABEL: Record<aha.Card['type'], string> = {
  plan: 'Your plan',
  options: 'Options',
  comparison: 'Compare',
  receipt: 'Done',
  status: 'Trip status',
};
