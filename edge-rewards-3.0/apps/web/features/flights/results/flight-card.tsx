'use client';

import Link from 'next/link';
import { Plane } from 'lucide-react';
import { ViewTransition } from 'react';
import type { flights } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { Badge, BrandLogo, Coin, Skeleton } from '@/components/ui';
import { SELECTED, clock, dur, stopsLabel } from '../lib';

export type Unit = 'pts' | 'inr';

const TAG_LABEL = { best_value: 'Best value', cheapest: 'Cheapest', fastest: 'Fastest' } as const;

/** Departure → arrival with the duration line. The plane points the way you fly. */
export function Times({ offer, size = 'md' }: { offer: flights.FlightOffer; size?: 'md' | 'lg' }) {
  const first = offer.legs[0]!;
  const last = offer.legs[offer.legs.length - 1]!;
  const big = size === 'lg' ? 'text-[26px] lg:text-[30px]' : 'text-[22px] lg:text-[24px]';
  return (
    <div className="grid min-w-0 grid-cols-[auto_1fr_auto] items-center gap-3 lg:gap-4">
      <div>
        <p className={cn('t-num font-bold leading-none text-ink', big)}>{clock(first.departAt)}</p>
        <p className="mt-1 t-body-s font-semibold text-ink-2">{first.from.code}</p>
      </div>
      <div className="min-w-0 text-center">
        <p className="whitespace-nowrap t-caption font-semibold text-ink-2">{dur(offer.durationMin)}</p>
        <div className="relative my-1 flex items-center" aria-hidden>
          <span className="size-1.5 rounded-full bg-line-strong" />
          <span className="h-px flex-1 bg-line-strong" />
          {offer.layovers.map((l) => (
            <span key={l.code} className="contents">
              <span className="size-2 rounded-full bg-white ring-2 ring-burgundy" />
              <span className="h-px flex-1 bg-line-strong" />
            </span>
          ))}
          <Plane className="size-4 rotate-45 fill-burgundy text-burgundy" />
        </div>
        <p className={cn('truncate t-caption', offer.stops ? 'text-ink-2' : 'text-ink-3')}>
          {stopsLabel(offer.stops)}
          {offer.layovers.length > 0 && ` · ${offer.layovers.map((l) => l.code).join(', ')}`}
        </p>
      </div>
      <div className="text-right">
        <p className={cn('t-num font-bold leading-none text-ink', big)}>
          {clock(last.arriveAt)}
          {offer.dayShift > 0 && <sup className="ml-0.5 text-[12px] font-bold text-burgundy">+{offer.dayShift}</sup>}
        </p>
        <p className="mt-1 t-body-s font-semibold text-ink-2">{last.to.code}</p>
      </div>
    </div>
  );
}

export function PriceBlock({ points, unit, sub, className, size = 'md' }: { points: number; unit: Unit; sub?: string; className?: string; size?: 'md' | 'lg' }) {
  const inr = Math.round(points * 0.2);
  return (
    <div className={cn('text-right', className)}>
      {unit === 'pts' ? (
        <p className={cn('inline-flex items-center justify-end gap-1.5 font-bold text-ink', size === 'lg' ? 'text-[24px]' : 'text-[20px]')}>
          <Coin size={size === 'lg' ? 22 : 18} />
          <span className="t-num">{fmtNum(points)}</span>
          <span className="text-[13px] font-semibold text-ink-3">pts</span>
        </p>
      ) : (
        <p className={cn('t-num font-bold text-ink', size === 'lg' ? 'text-[24px]' : 'text-[20px]')}>{fmtINR(inr)}</p>
      )}
      <p className="t-micro text-ink-3">{sub ?? (unit === 'pts' ? `Worth ${fmtINR(inr)}` : `or ${fmtNum(points)} pts`)}</p>
    </div>
  );
}

/**
 * One flight in the results. The whole card is the tap target (a link or a select button);
 * "Flight details" sits above it. Cards keep the same height whatever the tags.
 */
export function FlightCard({
  offer,
  unit,
  href,
  onSelect,
  selected,
  onDetails,
  morph = true,
}: {
  offer: flights.FlightOffer;
  unit: Unit;
  href?: string;
  onSelect?: () => void;
  selected?: boolean;
  onDetails: () => void;
  morph?: boolean;
}) {
  const soldOut = offer.soldOut;
  const tag = (['best_value', 'cheapest', 'fastest'] as const).find((t) => offer.tags.includes(t));
  const label = `${offer.airline.name} ${offer.legs.map((l) => l.flightNo).join(', ')}, ${clock(offer.departAt)} to ${clock(offer.arriveAt)}, ${fmtNum(offer.price.points)} points`;
  const body = (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border bg-surface shadow-card transition duration-200',
        soldOut ? 'border-line' : 'hover:-translate-y-0.5 hover:shadow-raised',
        selected ? `border-transparent ${SELECTED}` : 'border-line hover:border-line-strong',
      )}
    >
      {!soldOut && href && <Link href={href} transitionTypes={['nav-forward']} aria-label={label} className="absolute inset-0 z-[1] rounded-lg" />}
      {!soldOut && onSelect && <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={`Select ${label}`} className="absolute inset-0 z-[1] rounded-lg" />}
      <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 pb-3 pt-4 lg:grid-cols-[160px_minmax(0,1fr)_auto] lg:gap-x-5 xl:grid-cols-[190px_minmax(0,1fr)_180px] xl:gap-x-8 lg:px-5 lg:py-4', soldOut && 'opacity-55')}>
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo src={offer.airline.logo} name={offer.airline.name} size={40} />
          <div className="min-w-0">
            <p className="truncate t-body-s font-bold text-ink">{offer.airline.name}</p>
            <p className="truncate t-caption text-ink-3">{offer.legs.map((l) => l.flightNo).join(' · ')}</p>
          </div>
        </div>
        <div className="col-span-2 lg:order-none lg:col-span-1 max-lg:order-last">
          <Times offer={offer} />
        </div>
        {soldOut ? (
          <div className="text-right">
            <Badge tone="neutral">Sold out</Badge>
          </div>
        ) : (
          <PriceBlock points={offer.price.points} unit={unit} />
        )}
      </div>
      <div className="flex min-h-11 items-center gap-2 border-t border-line px-4 lg:px-5">
        <div className={cn('flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden', soldOut && 'opacity-55')}>
          {/* One tag per card — the strongest one; the rest live in the sort tabs. */}
          {tag && <Badge tone={tag === 'best_value' ? 'solid' : 'brand'}>{TAG_LABEL[tag]}</Badge>}
          {!soldOut && offer.seatsLeft !== null && offer.seatsLeft > 0 && <span className="truncate t-caption font-semibold text-warning">{offer.seatsLeft === 1 ? 'Last seat' : `${offer.seatsLeft} seats left`}</span>}
          {!tag && (offer.seatsLeft === null || soldOut) && <span className="truncate t-caption text-ink-3">{soldOut ? 'Fully booked on this date' : `${offer.baggage.cabin} cabin · ${offer.baggage.checkin} check-in`}</span>}
        </div>
        <button type="button" onClick={onDetails} className="relative z-[2] -mr-3 inline-flex min-h-11 shrink-0 items-center rounded-md px-3 t-caption font-bold text-burgundy hover:bg-blush">
          Flight details
        </button>
      </div>
    </div>
  );
  if (!morph) return body;
  return (
    <ViewTransition name={`flight-${offer.id}`} share="morph" default="none">
      {body}
    </ViewTransition>
  );
}

export function FlightCardSkeleton() {
  return (
    <div className="rounded-lg border border-line bg-white shadow-card">
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 pb-3 pt-4 lg:grid-cols-[190px_1fr_180px] lg:gap-8 lg:px-5 lg:py-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-[22%]" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3 w-14" />
          </div>
        </div>
        <div className="col-span-2 flex items-center gap-4 lg:col-span-1 max-lg:order-last">
          <Skeleton className="h-7 w-14" />
          <Skeleton className="h-px flex-1" />
          <Skeleton className="h-7 w-14" />
        </div>
        <div className="flex flex-col items-end gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <div className="flex h-11 items-center border-t border-line px-4 lg:px-5">
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
    </div>
  );
}
