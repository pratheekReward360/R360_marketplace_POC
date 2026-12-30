'use client';

import Image, { type ImageProps } from 'next/image';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Brand logos at one visual size (design-review fix #11): every mark sits in the same box.
 * Square app-icon tiles (/EdgeRewards3.0/assets/logos/*.svg) fill the box; wordmarks get padding on white.
 */
// One piece of art per brand, wherever it appears: app-icon tile if we have one, else the square brand mark.
const TILES = new Set(['bpcl', 'mokobara', 'absolute-barbecues', 'marks-and-spencer', 'celio', 'spykar', 'myg', 'kalyan-jewellers', 'natures-basket', 'barista', 'joyalukkas', 'puma', 'amazon-prime', 'tata-power', 'flipkart', 'myntra', 'dominos', 'ajio', 'amazon', 'croma', 'air-france', 'air-india', 'air-india-express', 'airtel', 'akasa-air', 'apple', 'apple-music', 'apple-tv', 'audible', 'bigbasket', 'bookmyshow', 'crunchyroll', 'etihad', 'hilton', 'icloud', 'indigo', 'jio', 'marriott', 'netflix', 'samsung', 'singapore-airlines', 'spotify', 'starbucks', 'swiggy', 'uber', 'youtube', 'youtube-music', 'zomato']);
const SQUARE = new Set(['absolute-barbecues', 'ajio', 'amazon', 'apple', 'barbeque-nation', 'barista', 'bigbasket', 'bookmyshow', 'bpcl', 'celio', 'croma', 'dominos', 'flipkart', 'himalaya', 'kalyan-jewellers', 'marks-and-spencer', 'mokobara', 'myg', 'myntra', 'natures-basket', 'puma', 'samsung', 'spykar', 'starbucks', 'swiggy', 'uber', 'zomato']);
const ALIAS: Record<string, string> = { 'barbeque_nation': 'barbeque-nation', 'singapore-airlines': 'singapore-airlines', 'amazon_prime': 'amazon-prime' };
export function brandArt(src: string) {
  const stem = (src.split('/').pop() ?? '').replace(/\.(png|jpe?g|svg|webp)$/, '').replace(/-thumb$/, '');
  const id = ALIAS[stem] ?? stem.replace(/_/g, '-');
  if (TILES.has(id)) return `/EdgeRewards3.0/assets/logos/${id}.svg`;
  if (SQUARE.has(id)) return `/EdgeRewards3.0/assets/brands/vouchers/${id}.png`;
  return src;
}

export function BrandLogo({ src: rawSrc, name, size = 48, className, rounded = 'md' }: { src: string; name: string; size?: number; className?: string; rounded?: 'md' | 'full' }) {
  const src = brandArt(rawSrc);
  const [loaded, setLoaded] = useState(false);
  const tile = src.includes('/logos/');
  const square = src.includes('/brands/vouchers/');
  return (
    <span
      className={cn('relative inline-block shrink-0 overflow-hidden transition-colors duration-300', loaded ? 'bg-white' : 'bg-lavender/70', rounded === 'full' ? 'rounded-full' : 'rounded-[22%]', className)}
      style={{ width: size, height: size }}
    >
      <Image src={src} alt={name} fill sizes={`${size * 2}px`} onLoad={() => setLoaded(true)} className={cn('transition-opacity duration-300', loaded ? 'opacity-100' : 'opacity-0', tile ? 'object-cover' : square ? 'object-contain p-[4%]' : 'object-contain p-[14%]')} />
      {/* The keyline sits above the art, so white-ground logos still get a visible edge on white cards */}
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset', tile ? 'ring-black/[.09]' : 'ring-line')} />
    </span>
  );
}

/**
 * next/image that degrades gracefully: if the file fails, a quiet glyph sits on whatever field is behind it
 * (never the browser's broken-image icon or alt text). Use it for every product or photo inside a designed frame.
 */
export function SafeImage({ className, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span role="img" aria-label={alt} className="absolute inset-0 grid place-items-center text-ink-3/50">
        <ImageOff className="size-[22%] max-h-10 max-w-10" strokeWidth={1.5} />
      </span>
    );
  return <Image {...props} alt={alt} className={className} onError={() => setFailed(true)} />;
}

/**
 * Product images: cut-outs on one soft field, no box-in-a-box (design-review fix #12).
 * The field runs to the card edges; the product sits at ~72% of the frame.
 */
export function ProductImage({ src, alt, className, sizes = '(min-width:1024px) 25vw, 50vw', priority }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean }) {
  return (
    <div className={cn('relative aspect-square w-full bg-[radial-gradient(120%_90%_at_50%_30%,#ffffff_0%,#F6F2F8_70%)]', className)}>
      <SafeImage src={src} alt={alt} fill sizes={sizes} loading={priority ? 'eager' : undefined} className="object-contain p-[14%] mix-blend-multiply" />
    </div>
  );
}

/** Photo with a consistent warm grade so mixed sources feel like one set. */
export function Photo({ src, alt, className, sizes = '(min-width:1024px) 33vw, 100vw', priority, grade = true }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean; grade?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden bg-[#E9E4EA]', className)}>
      <SafeImage src={src} alt={alt} fill sizes={sizes} loading={priority ? 'eager' : undefined} className="object-cover" />
      {grade && <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(151_20_77/.0)_40%,rgb(74_10_38/.10))] mix-blend-multiply" />}
    </div>
  );
}
