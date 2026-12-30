'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { useRef, useState, ViewTransition } from 'react';
import type { hotels } from '@edge/api';
import { fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { Badge, Button, Rating } from '@/components/ui';
import { Amount, Included, SaveButton, Stars } from './bits';
import { AmenityIcon } from './icons';
import { nightsLabel } from './lib';

const AMENITY_SHORT: Partial<Record<string, string>> = { pool: 'Pool', spa: 'Spa', beach: 'Beach', gym: 'Gym', 'kids-club': 'Kids club', 'airport-shuttle': 'Airport shuttle', 'pet-friendly': 'Pets OK', butler: 'Butler', restaurant: 'Restaurant', bar: 'Bar', wifi: 'Free Wi\u2011Fi' };

type Card = hotels.HotelCard;

/** Swipeable photos (scroll-snap) with dots; arrows on hover on web. Each photo links to the stay. */
export function PhotoStrip({ images, href, name, sizes, priority, rounded }: { images: Card['images']; href: string; name: string; sizes: string; priority?: boolean; rounded?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const go = (e: React.MouseEvent, d: number) => {
    e.preventDefault();
    e.stopPropagation();
    const el = ref.current;
    if (!el) return;
    const next = Math.max(0, Math.min(images.length - 1, i + d));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  };
  return (
    <div className={cn('group/photo relative h-full w-full overflow-hidden bg-[#E9E4EA]', rounded)}>
      <div
        ref={ref}
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {images.map((im, k) => (
          <Link key={im.src + k} href={href} transitionTypes={['nav-forward']} tabIndex={-1} aria-hidden className="relative block h-full w-full shrink-0 snap-center">
            <Image src={im.src} alt={k === 0 ? name : ''} fill sizes={sizes} loading={(priority && k === 0) ? 'eager' : undefined} className="object-cover" />
          </Link>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/35 to-transparent" />
      {images.length > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-1">
            {images.map((_, k) => (
              <span key={k} className={cn('h-1.5 rounded-full bg-white/60 transition-all', k === i ? 'w-3.5 bg-white' : 'w-1.5')} />
            ))}
          </div>
          <button type="button" aria-label="Previous photo" onClick={(e) => go(e, -1)} className={cn('tap-target absolute left-2 top-1/2 hidden size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-card opacity-0 transition group-hover/photo:opacity-100 lg:grid', i === 0 && 'invisible')}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Next photo" onClick={(e) => go(e, 1)} className={cn('tap-target absolute right-2 top-1/2 hidden size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-card opacity-0 transition group-hover/photo:opacity-100 lg:grid', i === images.length - 1 && 'invisible')}>
            <ChevronRight className="size-4" />
          </button>
        </>
      )}
    </div>
  );
}

/** Price per night + total. Phone: one row (price left, badge right). Web: right-aligned column. */
export function PriceBlock({ h, balance }: { h: Card; balance: number | null }) {
  const fits = balance !== null && balance >= h.total.points;
  return (
    <div className="flex flex-col items-end text-right">
      <div className="flex flex-col items-end">
        <Amount points={h.nightly.points} unit="pts / night" />
        <p className="mt-1 whitespace-nowrap t-caption text-ink-3">
          <span className="t-num">{fmtNum(h.total.points)}</span> pts for {nightsLabel(h.nights)}
        </p>
      </div>
      {balance !== null && (
        <Badge tone="brand" className="mt-2">
          {fits ? 'Pay with points' : 'Points + Pay'}
        </Badge>
      )}
    </div>
  );
}

export function HotelCard({
  h,
  balance,
  active,
  onHover,
  onModify,
  priority,
  className,
}: {
  h: Card;
  balance: number | null;
  active?: boolean;
  onHover?: (on: boolean) => void;
  onModify?: () => void;
  priority?: boolean;
  className?: string;
}) {
  return (
    <article
      id={`hotel-card-${h.id}`}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:border-line-strong hover:shadow-raised lg:flex-row',
        active && 'border-burgundy ring-2 ring-burgundy',
        className,
      )}
    >
      <div className="relative z-10 aspect-[16/10] w-full shrink-0 sm:aspect-[16/8] lg:aspect-auto lg:min-h-[252px] lg:w-[340px]">
        <ViewTransition name={`hotel-${h.id}`} share="morph" default="none">
          <div className="absolute inset-0">
            <PhotoStrip images={h.images} href={h.href} name={`${h.name}, ${h.area}`} sizes="(min-width:1024px) 440px, 100vw" priority={priority} />
          </div>
        </ViewTransition>
        {h.badge && !h.soldOut && <Badge className="pointer-events-none absolute left-3 top-3 shadow-card">{h.badge.label}</Badge>}
        {h.soldOut && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/55">
            <span className="rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-ink">Sold out for your dates</span>
          </div>
        )}
        <SaveButton id={h.id} saved={h.saved} name={h.name} className="absolute right-3 top-3" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4 lg:px-6 lg:py-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="t-h4 text-ink">
              <Link href={h.href} transitionTypes={['nav-forward']} className="line-clamp-1 outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                {h.name}, {h.area}
              </Link>
            </h3>
            <p className="mt-1 flex items-center gap-2 t-body-s text-ink-2">
              <Stars n={h.stars} />
              <span className="flex min-w-0 items-center gap-1 truncate">
                <MapPin className="size-3.5 shrink-0 text-ink-3" aria-hidden />
                <span className="truncate">{h.distance}</span>
              </span>
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Rating value={h.rating.score} />
          <span className="t-body-s font-bold text-ink">{h.rating.label}</span>
          <span className="t-body-s text-ink-3">· {h.rating.count.toLocaleString('en-IN')} reviews</span>
        </div>
        {/* Phone: two lines, so a highlight is never cut mid-phrase; web has the width for one. */}
        <p className="mt-2.5 line-clamp-2 t-body-s text-ink-2 lg:line-clamp-1">{h.highlights.join(' · ')}</p>
        <ul className="mt-3 hidden flex-wrap gap-x-4 gap-y-1.5 lg:mb-5 lg:flex" aria-label="Amenities">
          {Object.keys(AMENITY_SHORT).filter((a) => (h.amenities as string[]).includes(a)).slice(0, 4).map((a) => (
            <li key={a} className="flex items-center gap-1.5 t-caption text-ink-2">
              <AmenityIcon id={a} className="size-4 text-ink-3" />
              {AMENITY_SHORT[a]}
            </li>
          ))}
        </ul>

        {/* Footer: the plan on the left, the price on the right, on one row — anchored to the bottom of the card so the
            price never floats. Web adds a rule above (there's room); phone keeps it open. */}
        <div className="mt-4 flex flex-1 items-end justify-between gap-3 lg:mt-auto lg:flex-none lg:gap-4 lg:border-t lg:border-line lg:pt-4">
          <div className="flex min-w-0 flex-1 flex-col gap-y-1 pb-0.5">
            {h.soldOut ? (
              <span className="t-caption text-ink-3">No rooms left on these dates.</span>
            ) : (
              <>
                {h.freeCancellation && <Included>Free cancellation</Included>}
                {h.breakfastIncluded && <Included>Breakfast included</Included>}
                {!h.freeCancellation && !h.breakfastIncluded && (
                  <>
                    <span className="t-caption text-ink-2">Room only</span>
                    <span className="t-caption text-ink-3">Non{'\u2011'}refundable</span>
                  </>
                )}
                {h.roomsLeft !== null && <span className="t-caption font-semibold text-warning">Only {h.roomsLeft} left at this price</span>}
              </>
            )}
          </div>
          {h.soldOut ? (
            <Button variant="secondary" className="relative z-10 shrink-0" onClick={onModify}>
              Try other dates
            </Button>
          ) : (
            <div className="shrink-0">
              <PriceBlock h={h} balance={balance} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** Compact card for the map views (web list beside the map, phone carousel over the map). */
export function MapCard({ h, active, onSelect, className, priority }: { h: Card; active?: boolean; onSelect?: () => void; className?: string; priority?: boolean }) {
  return (
    <article
      id={`map-card-${h.id}`}
      onMouseEnter={onSelect}
      className={cn('relative flex gap-3 rounded-lg border border-line bg-white p-2.5 shadow-card transition duration-200 hover:shadow-raised', active && 'border-transparent bg-blush/50 ring-2 ring-inset ring-burgundy', className)}
    >
      <ViewTransition name={`hotel-${h.id}`} share="morph" default="none">
        <div className="relative size-[104px] max-xs:size-[84px] shrink-0 overflow-hidden rounded-md bg-[#E9E4EA]">
          <Image src={h.images[0]!.src} alt="" fill sizes="160px" loading={priority ? 'eager' : undefined} className={cn('object-cover', h.soldOut && 'grayscale')} />
        </div>
      </ViewTransition>
      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <h3 className="t-body font-bold leading-snug text-ink">
          <Link href={h.href} transitionTypes={['nav-forward']} className="line-clamp-1 after:absolute after:inset-0 after:content-['']">
            {h.name}
          </Link>
        </h3>
        <p className="flex items-center gap-1.5 truncate t-caption text-ink-2">
          <Stars n={h.stars} /> {h.area}
        </p>
        <div className="mt-1 flex items-center gap-1.5">
          <Rating value={h.rating.score} />
          <span className="t-caption text-ink-3">{h.rating.label}</span>
        </div>
        <div className="mt-auto pt-1.5">
          {h.soldOut ? (
            <span className="t-caption font-semibold text-ink-3">Sold out for your dates</span>
          ) : (
            <Amount points={h.nightly.points} size="body" unit="pts / night" />
          )}
        </div>
      </div>
    </article>
  );
}
