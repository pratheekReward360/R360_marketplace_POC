import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Heart, Plus } from 'lucide-react';
import { ViewTransition, type ReactNode } from 'react';
import { fmtNum, nb } from '@edge/core';
import { cn } from '@/lib/cn';
import { Badge, BrandLogo, Coin, SafeImage, brandArt } from '@/components/ui';

/**
 * Shared commerce cards. Every journey uses these so the whole app looks like one product.
 * Shared-element morphs: ProductCard image ↔ product page image use the name `product-<id>`.
 */

/** Campaign card: live text on the left, photo in its own column on the right (they never overlap). */
export function PromoCard({ eyebrow, title, body, image, href, cta, terms, className, tone = 'white' }: { eyebrow: string; title: string; body: string; image: string; href: string; cta: string; terms?: boolean; className?: string; tone?: 'white' | 'blush' | 'lavender' }) {
  const bg = { white: 'bg-white', blush: 'bg-blush', lavender: 'bg-lavender' }[tone];
  const fade = { white: 'from-white', blush: 'from-blush', lavender: 'from-lavender' }[tone];
  return (
    <Link href={href} className={cn('group grid min-h-[212px] grid-cols-[1fr_40%] overflow-hidden rounded-lg border border-line shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised lg:min-h-[236px] lg:grid-cols-[1fr_42%]', bg, className)}>
      <div className="flex min-w-0 flex-col p-5 lg:p-7">
        <p className="t-eyebrow text-burgundy">{eyebrow}</p>
        <h3 className="mt-2 text-[17px] font-bold leading-snug text-ink text-balance lg:text-[22px]">{title}</h3>
        <p className="mt-2 line-clamp-4 t-body-s text-ink-2 lg:line-clamp-3">{body}</p>
        <span className="mt-auto pt-4">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[15px] font-bold text-burgundy">
            {cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
          {terms && <span className="mt-1 block t-micro text-ink-3">*T&amp;C apply</span>}
        </span>
      </div>
      <div className="relative overflow-hidden">
        <SafeImage src={image} alt="" fill sizes="(min-width:1024px) 400px, 100vw" className="object-cover transition duration-500 group-hover:scale-[1.03]" />
        <div className={cn('absolute inset-y-0 left-0 w-6 bg-gradient-to-r to-transparent', fade)} />
      </div>
    </Link>
  );
}

/**
 * The one product card (Home rails, Reward Store grids and rails, wishlist, cart suggestions).
 *  - One frame rule: the product sits on the soft field, full-bleed. `imageFit="contain"` for cut-outs (floats at ~72%),
 *    `"cover"` for photos (fills the frame; multiply drops a white backdrop into the field).
 *  - Image carries the badge (top-left), the wishlist heart (top-right) and, on phone, the add button (bottom-right),
 *    so the price row never competes with a button. On web the add button sits in the price row.
 *  - Price line: points, then one quiet line — "or Points + Pay", "Need N more" (over your balance) or "Out of stock".
 *  - `morph` names the image `product-<id>` for the shared-element morph — give it to one card per product per page.
 */
export function ProductCard({
  id,
  brand,
  name,
  image,
  points,
  href,
  badge,
  className,
  onAdd,
  imageFit = 'contain',
  imageAlt,
  morph = true,
  saved,
  onToggleSave,
  balance,
  stock = 'in_stock',
  requiresChoice,
  adding,
  sizes = '(min-width:1024px) 22vw, 46vw',
  footer,
  note,
}: {
  id: string;
  brand: string;
  name: string;
  image: string;
  points: number;
  href: string;
  badge?: { label: string; tone?: string } | null;
  className?: string;
  onAdd?: () => void;
  imageFit?: 'cover' | 'contain';
  imageAlt?: string;
  morph?: boolean;
  saved?: boolean;
  onToggleSave?: () => void;
  /** Live points balance: shows "Need N more" when the price is over it. */
  balance?: number;
  stock?: 'in_stock' | 'low' | 'out_of_stock';
  /** A size must be picked first: the add button opens the product instead. */
  requiresChoice?: boolean;
  adding?: boolean;
  sizes?: string;
  /** Extra row under the price (e.g. wishlist actions). */
  footer?: ReactNode;
  /** Quiet line under the price (default "or Points + Pay") — e.g. "No card needed" in a fits-your-balance rail. */
  note?: string;
}) {
  const out = stock === 'out_of_stock';
  const need = balance !== undefined && !out && points > balance ? points - balance : 0;
  const media = (
    <div className="relative aspect-square w-full overflow-hidden bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]">
      <SafeImage src={image} alt={imageAlt || name} fill sizes={sizes} className={cn('mix-blend-multiply transition duration-500 group-hover:scale-[1.03]', imageFit === 'contain' ? 'object-contain p-[14%]' : 'object-cover', out && 'opacity-55')} />
    </div>
  );
  const addLabel = requiresChoice ? `Choose a size for ${name}` : `Add ${name} to cart`;
  const addCls = 'grid size-11 place-items-center rounded-full bg-blush text-burgundy transition hover:bg-burgundy hover:text-white active:scale-90 disabled:opacity-50';
  const addButton = (extra: string) =>
    requiresChoice ? (
      <Link href={href} transitionTypes={['nav-forward']} aria-label={addLabel} title="Choose a size" className={cn(addCls, extra)}>
        <Plus className="size-5" strokeWidth={2.4} />
      </Link>
    ) : (
      <button type="button" onClick={onAdd} disabled={adding} aria-label={addLabel} title="Add to cart" className={cn(addCls, extra)}>
        <Plus className="size-5" strokeWidth={2.4} />
      </button>
    );
  const canAdd = !!onAdd && !out;
  return (
    <div className={cn('group relative flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised [&:has(>a:active)]:translate-y-0 [&:has(>a:active)]:scale-[.98]', className)}>
      <Link href={href} prefetch={morph ? true : undefined} transitionTypes={['nav-forward']} className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pink">
        {morph ? (
          <ViewTransition name={`product-${id}`} share="morph" default="none">
            {media}
          </ViewTransition>
        ) : (
          media
        )}
        <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-3 lg:px-4 lg:pb-4">
          <p className="truncate t-eyebrow text-ink-3">{brand}</p>
          <p className="mt-1 line-clamp-2 min-h-[40px] t-body-s font-semibold text-ink">{nb(name)}</p>
          <div className={cn('mt-auto pt-3', canAdd && 'lg:pr-12')}>
            <p className="flex items-center gap-1.5 whitespace-nowrap text-[17px] font-bold leading-6 text-ink">
              <Coin size={18} />
              <span className="inline-flex items-baseline gap-1">
                <span className="t-num">{fmtNum(points)}</span>
                <span className="text-[12px] font-semibold text-ink-3">pts</span>
              </span>
            </p>
            <p className={cn('t-micro', out ? 'font-semibold text-ink-3' : need ? 'font-semibold text-ink-2' : 'text-ink-3')}>{out ? 'Out of stock' : need ? `Need ${fmtNum(need)} more` : (note ?? 'or Points + Pay')}</p>
          </div>
        </div>
      </Link>
      {footer}
      {/* Controls over the image (same square as the media) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
        {(badge || out) && <span className="absolute left-2.5 top-2.5">{out ? <Badge tone="neutral">Out of stock</Badge> : <Badge tone={badge!.tone === 'new' ? 'new' : 'brand'}>{badge!.label}</Badge>}</span>}
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={!!saved}
            aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
            className="pointer-events-auto absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-white/90 text-ink-2 shadow-card backdrop-blur transition hover:text-burgundy active:scale-90"
          >
            <Heart className={cn('size-[19px] transition', saved && 'fill-burgundy text-burgundy')} strokeWidth={2} />
          </button>
        )}
        {canAdd && <span className="pointer-events-auto absolute bottom-2 right-2 lg:hidden">{addButton('shadow-card')}</span>}
      </div>
      {canAdd && <span className="absolute bottom-3.5 right-3 max-lg:hidden lg:bottom-4">{addButton('')}</span>}
    </div>
  );
}

export function VoucherCard({ brand, logo, fromPoints, mode, href, className }: { brand: string; logo: string; fromPoints: number; mode: 'online' | 'instore' | 'both'; href: string; className?: string }) {
  const modeLabel = { online: 'Online', instore: 'In\u2011store', both: 'Online + in\u2011store' }[mode];
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised', className)}>
      <div className="relative grid aspect-[16/10] place-items-center bg-[radial-gradient(120%_90%_at_50%_20%,#fff,#F6F2F8)]">
        <div className="relative h-[58%] w-[70%]">
          <Image src={logo} alt={brand} fill sizes="200px" className="object-contain" />
        </div>
      </div>
      <div className="flex flex-1 flex-col border-t border-line px-4 py-3">
        <p className="line-clamp-2 t-body font-bold leading-snug text-ink">{nb(brand)}</p>
        <p className="truncate whitespace-nowrap t-caption text-ink-3">{modeLabel}</p>
        <p className="mt-2 flex items-center gap-1.5 t-body-s font-bold text-ink">
          <Coin size={16} /> {fmtNum(fromPoints)} <span className="font-semibold text-ink-3">onwards</span>
        </p>
      </div>
    </Link>
  );
}

export function DestinationCard({ city, sub, tag, image, fromPoints, href, className }: { city: string; sub: string; tag: string; image: string; fromPoints: number; href: string; className?: string }) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('group relative block aspect-[4/5] overflow-hidden rounded-lg shadow-card lg:aspect-[3/3.4]', className)}>
      <SafeImage src={image} alt={city} fill sizes="(min-width:1024px) 300px, 125vw" className="object-cover transition duration-700 group-hover:scale-[1.04]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(74_10_38/0)_35%,rgb(74_10_38/.88))]" />
      <span className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-1 text-[12px] font-bold text-burgundy backdrop-blur">{tag}</span>
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <p className="text-[26px] font-black italic leading-none">{city}</p>
        <p className="mt-1 t-body-s text-white/85">{sub}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[13px] font-bold text-ink">
          <Coin size={16} /> from {fmtNum(fromPoints)} pts
        </p>
      </div>
    </Link>
  );
}

/** Brand bubble: one logo size in a white circle, offer under the name (never wider than the bubble). */
export function BrandBubble({ name, logo, offer, href, className }: { name: string; logo: string; offer: string; href: string; className?: string }) {
  return (
    <Link href={href} className={cn('group flex w-[92px] shrink-0 flex-col items-center text-center lg:w-[120px]', className)}>
      <span className="grid size-[76px] place-items-center rounded-full bg-white shadow-card ring-1 ring-line transition group-hover:shadow-raised group-hover:ring-blush-strong lg:size-[96px]">
        {brandArt(logo).includes('/logos/') ? (
          // app-icon tiles become the whole disc (no square inside a circle)
          <BrandLogo src={logo} name={name} size={68} rounded="full" className="lg:!size-[86px]" />
        ) : (
          <BrandLogo src={logo} name={name} size={44} className="ring-0 lg:!size-[54px]" />
        )}
      </span>
      <span className="mt-2 truncate text-[14px] font-semibold text-ink">{name}</span>
      <span className="mt-0.5 text-[12px] font-bold text-pink">{offer}</span>
    </Link>
  );
}

/** Category tile: product cut-out on the soft field, label below — the same anatomy as the Store's categories. */
export function CategoryTile({ title, image, href, className, fit }: { title: string; image: string; href: string; className?: string; /** cover for photos, contain for cut-outs (auto: photos from Unsplash cover) */ fit?: 'cover' | 'contain' }) {
  const f = fit ?? (image.startsWith('/EdgeRewards3.0/assets/photos/') ? 'cover' : 'contain');
  return (
    <Link href={href} className={cn('group flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised', className)}>
      <div className="relative aspect-[4/3] overflow-hidden bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]">
        <SafeImage src={image} alt="" fill sizes="(min-width:1024px) 200px, 45vw" className={cn('transition duration-500 group-hover:scale-[1.05]', f === 'cover' ? 'object-cover' : 'object-contain p-[12%] mix-blend-multiply')} />
      </div>
      <span className="border-t border-line px-3 py-3 text-center t-body-s font-bold text-ink">{title}</span>
    </Link>
  );
}
