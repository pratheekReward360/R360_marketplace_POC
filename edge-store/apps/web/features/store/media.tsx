'use client';

import Image from 'next/image';
import { Package } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Store product frame (design-review fix: one framing rule, no box-in-box).
 * Every product sits on the same soft field and runs to the edges of its frame:
 *  - cut-outs (`contain`) float at ~72% of the frame,
 *  - photos (`cover`) fill the frame; multiply drops their white backdrop into the field.
 */

export const FIELD = 'bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]';

export function StoreImage({
  src,
  alt,
  fit = 'cover',
  className,
  sizes = '(min-width:1024px) 25vw, 50vw',
  priority,
  inset = 'md',
}: {
  src: string;
  alt: string;
  fit?: 'cover' | 'contain';
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** padding for cut-outs */
  inset?: 'sm' | 'md';
}) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className={cn('relative aspect-square w-full overflow-hidden', FIELD, className)}>
      {broken === src ? (
        <ImageFallback />
      ) : (
      <Image
        src={src}
        alt={alt}
        onError={() => setBroken(src)}
        fill
        sizes={sizes}
        quality={85}
        loading={priority ? 'eager' : undefined}
        fetchPriority={priority ? 'high' : undefined}
        draggable={false}
        className={cn('mix-blend-multiply', fit === 'contain' ? cn('object-contain', inset === 'sm' ? 'p-[10%]' : 'p-[14%]') : 'object-cover')}
      />
      )}
    </div>
  );
}

/** Small square thumbnail for cart lines, orders and summaries. */
export function Thumb({ src, alt, fit = 'cover', size = 88, className }: { src: string; alt: string; fit?: 'cover' | 'contain'; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className={cn('relative shrink-0 overflow-hidden rounded-md ring-1 ring-inset ring-line', FIELD, className)} style={{ width: size, height: size }}>
      {broken === src ? <ImageFallback /> : <Image src={src} alt={alt} onError={() => setBroken(src)} fill sizes={`${size}px`} quality={85} className={cn('mix-blend-multiply', fit === 'contain' ? 'object-contain p-[10%]' : 'object-cover')} />}
    </div>
  );
}

/** A photo that failed to load: a quiet product glyph on the same field (no broken-image icon, no alt text). */
function ImageFallback() {
  return (
    <span className="absolute inset-0 grid place-items-center text-line-strong" aria-hidden>
      <Package className="size-[28%] max-h-16 max-w-16" strokeWidth={2} />
    </span>
  );
}
