'use client';

/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import { orders, type Txn } from '@edge/api';
import { fmtNum, fmtTime } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { BrandLogo, IconTile } from '@/components/ui';

/**
 * Brand marks for points lines. The Txn contract has no image yet, so we match well-known
 * partner names to the real logo files (known gap: add `image` to Txn in the contract).
 */
const BRANDS: [RegExp, string][] = [
  [/indigo/i, '/EdgeRewards3.0/assets/logos/indigo.svg'],
  [/air india express/i, '/EdgeRewards3.0/assets/logos/air-india-express.svg'],
  [/air india|maharaja/i, '/EdgeRewards3.0/assets/logos/air-india.svg'],
  [/akasa/i, '/EdgeRewards3.0/assets/logos/akasa-air.svg'],
  [/krisflyer|singapore/i, '/EdgeRewards3.0/assets/logos/singapore-airlines.svg'],
  [/etihad/i, '/EdgeRewards3.0/assets/logos/etihad.svg'],
  [/air france|flying blue/i, '/EdgeRewards3.0/assets/logos/air-france.svg'],
  [/marriott|bonvoy/i, '/EdgeRewards3.0/assets/logos/marriott.svg'],
  [/hilton/i, '/EdgeRewards3.0/assets/logos/hilton.svg'],
  [/swiggy/i, '/EdgeRewards3.0/assets/logos/swiggy.svg'],
  [/zomato/i, '/EdgeRewards3.0/assets/logos/zomato.svg'],
  [/uber/i, '/EdgeRewards3.0/assets/logos/uber.svg'],
  [/netflix/i, '/EdgeRewards3.0/assets/logos/netflix.svg'],
  [/spotify/i, '/EdgeRewards3.0/assets/logos/spotify.svg'],
  [/youtube/i, '/EdgeRewards3.0/assets/logos/youtube.svg'],
  [/apple tv/i, '/EdgeRewards3.0/assets/logos/apple-tv.svg'],
  [/audible/i, '/EdgeRewards3.0/assets/logos/audible.svg'],
  [/bookmyshow/i, '/EdgeRewards3.0/assets/logos/bookmyshow.svg'],
  [/airtel/i, '/EdgeRewards3.0/assets/logos/airtel.svg'],
  [/\bjio\b/i, '/EdgeRewards3.0/assets/logos/jio.svg'],
  [/samsung/i, '/EdgeRewards3.0/assets/logos/samsung.svg'],
  [/starbucks/i, '/EdgeRewards3.0/assets/logos/starbucks.svg'],
  [/bigbasket/i, '/EdgeRewards3.0/assets/logos/bigbasket.svg'],
  [/myntra/i, '/EdgeRewards3.0/assets/brands/myntra.png'],
  [/ajio/i, '/EdgeRewards3.0/assets/brands/ajio.png'],
  [/amazon/i, '/EdgeRewards3.0/assets/brands/amazon.png'],
  [/flipkart/i, '/EdgeRewards3.0/assets/vouchers/flipkart.png'],
  [/domino/i, '/EdgeRewards3.0/assets/partners/dominos.png'],
  [/bpcl/i, '/EdgeRewards3.0/assets/vouchers/bpcl.png'],
  [/croma/i, '/EdgeRewards3.0/assets/partners/croma.png'],
  [/barbeque/i, '/EdgeRewards3.0/assets/vouchers/barbeque_nation.png'],
  [/milton/i, '/EdgeRewards3.0/assets/products/milton_bottle.png'],
];

export function brandLogoFor(text: string) {
  return BRANDS.find(([re]) => re.test(text))?.[1] ?? null;
}

const CATEGORY_ICON: Record<Txn['category'], string> = {
  travel: 'plane',
  store: 'bag',
  vouchers: 'gift',
  deals: 'tag',
  bills: 'receipt',
  subscriptions: 'tv',
  miles: 'plane',
  card: 'credit-card',
  bonus: 'trophy',
};

export const CATEGORY_LABEL: Record<Txn['category'], string> = {
  travel: 'Travel',
  store: 'Reward Store',
  vouchers: 'Vouchers',
  deals: 'Grab Deals',
  bills: 'Bill Pay',
  subscriptions: 'Subscriptions',
  miles: 'Miles transfer',
  card: 'Card spends',
  bonus: 'Bonus',
};

export const KIND_LABEL: Record<Txn['kind'], string> = {
  earned: 'Earned',
  redeemed: 'Redeemed',
  transferred: 'Transferred',
  expired: 'Expired',
  refunded: 'Refunded',
  bonus: 'Bonus',
};

/** Art of every order by id (shared cache with My orders), so a points line looks like its order. */
export function useOrderArt() {
  const { data } = useApi(orders.listOrders, { query: { limit: 100 } });
  return (id?: string | null) => (id ? (data?.items.find((o) => o.id === id)?.image ?? null) : null);
}

/** Leading visual for a points line: the related order's art, else the partner's real logo, else one icon tile. */
export function TxnLeading({ txn, size = 44, image }: { txn: Pick<Txn, 'title' | 'subtitle' | 'category'>; size?: number; image?: string | null }) {
  if (image) return <Thumb src={image} alt={txn.title} size={size} />;
  const logo = brandLogoFor(`${txn.title} ${txn.category === 'miles' ? txn.subtitle : ''}`);
  if (logo) return <Thumb src={logo} alt={txn.title} size={size} />;
  return <IconTile name={CATEGORY_ICON[txn.category]} tone={txn.category === 'bonus' ? 'lavender' : 'blush'} />;
}

/** "+1,240" / "−1,250" with a real minus sign. */
export function signedPts(n: number) {
  if (n > 0) return `+${fmtNum(n)}`;
  if (n < 0) return `−${fmtNum(-n)}`;
  return '0';
}

/** Miles moved in a transfer line ("5,000 EDGE Miles → …"). */
export function milesOf(subtitle: string) {
  const m = subtitle.match(/([\d,]+)\s*EDGE Miles/i);
  return m ? Number(m[1]!.replace(/,/g, '')) : null;
}

/** Trailing amount: one style for every line (ink, signed, tabular). Green is kept for "Credited" badges. */
export function PointsDelta({ txn, className }: { txn: Pick<Txn, 'points' | 'kind' | 'subtitle'>; className?: string }) {
  const miles = txn.kind === 'transferred' && txn.points === 0 ? milesOf(txn.subtitle) : null;
  return (
    <span className={cn('t-num whitespace-nowrap t-body font-bold text-ink', className)}>
      {miles !== null ? `−${fmtNum(miles)}` : signedPts(txn.points)}
      <span className="ml-1 t-micro font-semibold text-ink-3">{miles !== null ? 'Miles' : 'pts'}</span>
    </span>
  );
}

/** House style for partner copy in points lines: "Grab Deals", "5X points", "Burgundy card"; numbers stay whole. */
export const tidy = (s: string) =>
  s
    .replace(/GRAB DEALS/g, 'Grab Deals')
    .replace(/5X EDGE REWARD Points/g, '5X points')
    .replace(/Burgundy Credit Card/g, 'Burgundy card')
    .replace(/(\d[\d,]*) (EDGE Miles|KrisFlyer miles|miles|pts)/g, '$1\u00a0$2');

/** Keep compound words together in titles ("e-voucher", "top-up") with a non-breaking hyphen. */
export const nbh = (s: string) => s.replace(/(\w)-(\w)/g, '$1\u2011$2');

/** "•••• 2290", "Z••••• 4821" → "•••• 2290": one masking style everywhere. */
export const maskTail = (s: string) => {
  const tail = s.replace(/[^0-9A-Za-z]/g, '').slice(-4);
  return `•••• ${tail}`;
};

/** False during the hydration render, true after (and on client navigations). Data shared with the header
 *  (wallet, notifications) may already be cached when a page hydrates, so gate it to avoid text mismatches. */
const noopSubscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** One row in a points list. */
export function TxnRow({ txn, showDate = true }: { txn: Txn; showDate?: boolean }) {
  const art = useOrderArt();
  const day = new Date(txn.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  // "Lutyens Lodge, New Delhi" → name on line 1, the city leads the sub-line, so the row stays two lines.
  const [name, place] = (() => {
    const i = txn.title.lastIndexOf(', ');
    return i > 0 && txn.title.length - i <= 22 ? [txn.title.slice(0, i), txn.title.slice(i + 2)] : [txn.title, null];
  })();
  return (
    <Link href={`/points/history/${txn.id}`} transitionTypes={['nav-forward']} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70 active:bg-canvas lg:px-5">
      <TxnLeading txn={txn} image={art(txn.ref?.id)} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 t-body font-bold text-ink">{tidy(nbh(name))}</p>
        {/* Two lines, never cut: subtitles carry amounts ("5,000 EDGE Miles → 10,000 KrisFlyer miles"). */}
        <p className="mt-0.5 line-clamp-2 t-body-s text-ink-2">{tidy(place ? `${place} · ${txn.subtitle}` : txn.subtitle)}</p>
      </div>
      <div className="shrink-0 text-right">
        <PointsDelta txn={txn} />
        {showDate && (
          <p className="mt-0.5 t-caption text-ink-3">
            {day}{'\u00a0·\u00a0'}{fmtTime(txn.at)}
          </p>
        )}
      </div>
    </Link>
  );
}

/** Month key + label from an ISO date ("2026-10", "October 2026"). */
export function monthOf(iso: string) {
  const d = new Date(iso);
  return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
}

/** Card header used inside cards: caps eyebrow, then optional action. */
export function CardHead({ eyebrow, action, children, className }: { eyebrow: ReactNode; action?: { href: string; label: string }; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <p className="t-eyebrow text-ink-3">{eyebrow}</p>
        {children}
      </div>
      {action && (
        <Link href={action.href} transitionTypes={['nav-forward']} className="tap-target shrink-0 whitespace-nowrap t-body-s font-bold text-burgundy hover:underline underline-offset-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** Days from today to an ISO date (date-only, local). Call with a client-side `now`. */
export function daysUntil(isoDay: string, now: Date) {
  const [y, m, d] = isoDay.slice(0, 10).split('-').map(Number);
  const target = new Date(y!, m! - 1, d!);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** 3D EDGE world icons for quick actions. */
export function WorldIcon({ src, className }: { src: string; className?: string }) {
  return <img src={src} alt="" aria-hidden className={cn('size-11 object-contain', className)} draggable={false} />;
}

/**
 * One square thumbnail for any asset from the API, at one size: brand art goes through the kit's one-art-per-brand
 * map (`BrandLogo`), product cut-outs sit on the soft field, photos fill the tile.
 */
export function Thumb({ src, alt, size = 44, className, eager }: { src: string; alt: string; size?: number; className?: string; eager?: boolean }) {
  const cutout = src.includes('/products/');
  const photo = /^https?:/.test(src) || src.includes('/photos/') || src.includes('/banners/') || src.includes('/promos/');
  if (!cutout && !photo) return <BrandLogo src={src} name={alt} size={size} className={className} />;
  return (
    <span className={cn('relative inline-block shrink-0 overflow-hidden rounded-[22%] ring-1 ring-inset ring-line', cutout ? 'bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]' : 'bg-canvas', className)} style={{ width: size, height: size }}>
      <Image src={src} alt={alt} fill sizes={`${size * 2}px`} loading={eager ? 'eager' : undefined} className={cutout ? 'object-contain p-[10%] mix-blend-multiply' : 'object-cover'} />
    </span>
  );
}
