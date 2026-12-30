'use client';

import type { ReactNode } from 'react';
import type { store } from '@edge/api';
import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui';
import { ProductCard } from '@/components/commerce/cards';
import { cardName, nbName } from './text';

/**
 * Store data → the one shared ProductCard (components/commerce/cards.tsx).
 * `morph` names the image `product-<id>` — give it to one card per product per page.
 */
export function StoreProductCard({
  p,
  saved,
  onToggleSave,
  onAdd,
  adding,
  morph = true,
  className,
  sizes,
  footer,
  priority,
}: {
  p: store.ProductSummary;
  saved?: boolean;
  onToggleSave?: () => void;
  onAdd?: () => void;
  adding?: boolean;
  morph?: boolean;
  className?: string;
  sizes?: string;
  footer?: ReactNode;
  priority?: boolean;
}) {
  return (
    <ProductCard
      id={p.id}
      brand={p.byline}
      name={nbName(p.name)}
      shortName={cardName(p.name, p.brand)}
      fact={p.fact}
      image={p.image.src}
      imageAlt={p.image.alt}
      imageFit={p.image.fit}
      points={p.price.points}
      usualPoints={p.usualPoints}
      href={p.href}
      badge={p.badge}
      stock={p.stock}
      requiresChoice={p.requiresChoice}
      saved={saved}
      onToggleSave={onToggleSave}
      onAdd={onAdd}
      adding={adding}
      morph={morph}
      className={className}
      sizes={sizes}
      footer={footer}
      priority={priority}
    />
  );
}

export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-white', className)}>
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="space-y-2 px-3.5 pb-4 pt-3 lg:px-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-3/5" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-4 h-4 w-1/2" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    </div>
  );
}
