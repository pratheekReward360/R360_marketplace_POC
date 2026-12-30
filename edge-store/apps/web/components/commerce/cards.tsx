import Link from 'next/link';
import { Heart, Plus } from 'lucide-react';
import { ViewTransition, type ReactNode } from 'react';
import { nb } from '@edge/core';
import { cn } from '@/lib/cn';
import { Badge, SafeImage } from '@/components/ui';
import { SplitPrice } from './price';

/**
 * Shared commerce cards. Every journey uses these so the whole app looks like one product.
 * Shared-element morphs: ProductCard image ↔ product page image use the name `product-<id>`.
 */

/**
 * The one product card (Home rails, Reward Store grids and rails, wishlist, cart suggestions).
 *  - One frame rule: the product sits on the soft field, full-bleed. `imageFit="contain"` for cut-outs (floats at ~72%),
 *    `"cover"` for photos (fills the frame; multiply drops a white backdrop into the field).
 *  - Image carries only the badge (top-left) and a small wishlist heart (top-right), so nothing covers the product.
 *    The add button sits in the price row on phone and web.
 *  - Price: always points + cash for this member (`SplitPrice`), with the full price under it.
 *  - `morph` names the image `product-<id>` for the shared-element morph — give it to one card per product per page.
 */
export function ProductCard({
  id,
  brand,
  name,
  shortName = name,
  fact,
  image,
  points,
  usualPoints,
  href,
  badge,
  className,
  onAdd,
  imageFit = 'contain',
  imageAlt,
  morph = true,
  saved,
  onToggleSave,
  stock = 'in_stock',
  requiresChoice,
  adding,
  sizes = '(min-width:1024px) 22vw, 46vw',
  footer,
  priority,
}: {
  id: string;
  brand: string;
  name: string;
  /** Shown on the card in place of the full name, which screen readers still hear */
  shortName?: string;
  /** One line of facts under the name. Null keeps the line empty so prices stay level; leave it out to have no line. */
  fact?: string | null;
  image: string;
  points: number;
  usualPoints?: number | null;
  href: string;
  badge?: { label: string; tone?: string } | null;
  className?: string;
  onAdd?: () => void;
  imageFit?: 'cover' | 'contain';
  imageAlt?: string;
  morph?: boolean;
  saved?: boolean;
  onToggleSave?: () => void;
  stock?: 'in_stock' | 'low' | 'out_of_stock';
  /** A size must be picked first: the add button opens the product instead. */
  requiresChoice?: boolean;
  adding?: boolean;
  sizes?: string;
  /** The picture is in view when the page opens: fetch it first. */
  priority?: boolean;
  /** Extra row under the price (e.g. wishlist actions). */
  footer?: ReactNode;
}) {
  const out = stock === 'out_of_stock';
  const media = (
    <div className="relative aspect-square w-full overflow-hidden bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]">
      <SafeImage src={image} alt={imageAlt || name} fill sizes={sizes} quality={85} loading={priority ? 'eager' : undefined} fetchPriority={priority ? 'high' : undefined} className={cn('mix-blend-multiply transition duration-500 group-hover:scale-[1.03]', imageFit === 'contain' ? 'object-contain p-[14%]' : 'object-cover', out && 'opacity-55')} />
    </div>
  );
  const addLabel = requiresChoice ? `Choose a size for ${name}` : `Add ${name} to cart`;
  // 44px target everywhere; on phone the disc inside is 36px so the price keeps its line
  const addCls = 'group/add grid size-11 place-items-center rounded-full text-burgundy outline-none transition active:scale-90 disabled:opacity-50';
  const disc = <span className="grid size-9 place-items-center rounded-full bg-blush transition group-hover/add:bg-burgundy group-hover/add:text-white group-focus-visible/add:ring-2 group-focus-visible/add:ring-pink lg:size-11"><Plus className="size-[18px] lg:size-5" /></span>;
  const addButton = (extra: string) =>
    requiresChoice ? (
      <Link href={href} transitionTypes={['nav-forward']} aria-label={addLabel} title="Choose a size" className={cn(addCls, extra)}>
        {disc}
      </Link>
    ) : (
      <button type="button" onClick={onAdd} disabled={adding} aria-label={addLabel} title="Add to cart" className={cn(addCls, extra)}>
        {disc}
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
          <p className="truncate t-eyebrow text-ink-3 max-lg:tracking-[0.04em]">{brand}</p>
          <div className={cn('mt-1', fact === undefined ? 'min-h-10' : 'min-h-[60px]')}>
            <p className="line-clamp-2 t-body-s font-semibold text-ink">{nb(shortName)}</p>
            {fact && <p className="mt-1 truncate t-micro text-ink-2">{fact}</p>}
          </div>
          <div className={cn('mt-auto pt-3', canAdd && 'pr-8 lg:pr-12')}>
            <SplitPrice points={points} usual={usualPoints} className={cn(out && 'opacity-60')} />
          </div>
        </div>
      </Link>
      {footer}
      {/* Controls over the image (same square as the media) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
        {(badge || out) && <span className="absolute left-2.5 top-2.5 max-[359px]:left-1.5 max-[359px]:[&>*]:px-1.5">{out ? <Badge tone="neutral">Out of stock</Badge> : <Badge tone={badge!.tone === 'new' ? 'new' : 'brand'}>{badge!.label.replace(/ pts$/, '')}{/ pts$/.test(badge!.label) && <span className="max-[359px]:sr-only">&nbsp;pts</span>}</Badge>}</span>}
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={!!saved}
            aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
            className="group/heart pointer-events-auto absolute right-0.5 top-0.5 grid size-11 place-items-center text-ink-2 transition hover:text-burgundy active:scale-90"
          >
            {/* 32px disc in a 44px target: easy to tap, and the photo stays clear */}
            <span className="grid size-8 place-items-center rounded-full bg-white ring-1 ring-inset ring-line transition group-hover/heart:ring-line-strong">
              <Heart className={cn('size-4 transition', saved && 'fill-burgundy text-burgundy')} />
            </span>
          </button>
        )}
      </div>
      {canAdd && <span className="absolute bottom-2 right-1 lg:bottom-4 lg:right-3">{addButton('')}</span>}
    </div>
  );
}
