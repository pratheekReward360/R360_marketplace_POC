'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BedDouble, CalendarDays, Check, Eye, Ruler, Users } from 'lucide-react';
import type { hotels } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { Badge, Button, Card } from '@/components/ui';
import { Amount, Included } from './bits';
import { fmtShort, fmtStayDay, guestsLabel, nightsLabel } from './lib';

type Hotel = hotels.Hotel;
type Room = hotels.Room;
type Rate = hotels.Rate;

export function findRate(h: Hotel, rateId: string | null) {
  for (const room of h.rooms) for (const rate of room.rates) if (rate.id === rateId) return { room, rate };
  return null;
}

/** The selected rate if it's still bookable, else the cheapest bookable one. */
export function pickRate(h: Hotel, rateId: string | null) {
  const chosen = findRate(h, rateId);
  if (chosen && !chosen.rate.soldOut && chosen.room.fits) return chosen;
  return findRate(h, h.bestRateId);
}

export function RoomList({ hotel, selected, onSelect, onEditStay }: { hotel: Hotel; selected: string | null; onSelect: (room: Room, rate: Rate) => void; onEditStay?: () => void }) {
  return (
    <div className="grid gap-4">
      {hotel.rooms.map((room, i) => (
        <RoomCard key={room.id} room={room} stay={hotel.stay} selected={selected} onSelect={onSelect} onEditStay={onEditStay} priority={i === 0} />
      ))}
    </div>
  );
}

function RoomCard({ room, stay, selected, onSelect, onEditStay, priority }: { room: Room; stay: Hotel['stay']; selected: string | null; onSelect: (room: Room, rate: Rate) => void; onEditStay?: () => void; priority?: boolean }) {
  const allSold = room.rates.every((r) => r.soldOut);
  return (
    <Card className="overflow-hidden" id={`room-${room.id}`}>
      <div className="flex gap-4 p-4 lg:gap-5 lg:p-5">
        <div className="relative size-[88px] shrink-0 overflow-hidden rounded-md bg-[#E9E4EA] lg:h-[128px] lg:w-[176px]">
          <Image src={room.image.src} alt={room.name} fill loading={priority ? 'eager' : undefined} sizes="(min-width:1024px) 192px, 132px" className={cn('object-cover', allSold && 'grayscale')} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="t-h4 text-ink">{room.name}</h3>
            {room.badge && <Badge tone="solid">{room.badge.label}</Badge>}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 t-body-s text-ink-2">
            <li className="flex items-center gap-1.5">
              <Ruler className="size-4 text-ink-3" aria-hidden /> {room.sizeSqm} m²
            </li>
            <li className="flex items-center gap-1.5">
              <BedDouble className="size-4 text-ink-3" aria-hidden /> {room.beds}
            </li>
            {room.view && (
              <li className="flex items-center gap-1.5">
                <Eye className="size-4 text-ink-3" aria-hidden /> {room.view}
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <Users className="size-4 text-ink-3" aria-hidden /> Sleeps {room.sleeps}
            </li>
          </ul>
          <p className="mt-2 hidden flex-wrap gap-x-4 gap-y-1 lg:flex">
            {room.features.slice(0, 3).map((f) => (
              <Included key={f}>{f}</Included>
            ))}
          </p>
        </div>
      </div>
      <p className="-mt-1 flex flex-wrap gap-x-4 gap-y-1 px-4 pb-3 lg:hidden">
        {room.features.slice(0, 2).map((f) => (
          <Included key={f}>{f}</Included>
        ))}
      </p>
      {!room.fits && (
        <p className="mx-4 mb-3 rounded-md bg-warning-soft px-3 py-2 t-body-s text-warning lg:mx-5">
          Sleeps {room.sleeps} per room. For {stay.guests} guests, add a room or pick a bigger one.
        </p>
      )}
      {allSold ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-4 py-3.5 lg:px-5">
          <p className="t-body-s text-ink-2">
            <span className="font-bold text-ink">Sold out for your dates.</span> Weeknights often have this room.
          </p>
          {onEditStay && (
            <Button variant="ghost" className="-mx-3 lg:mx-0" onClick={onEditStay}>
              Try other dates
            </Button>
          )}
        </div>
      ) : (
        // One divided list inside the room card; prices in one right-hand column, each step up shown against the
        // room's lowest rate (the stay total lives in the booking bar, not on every row).
        <div role="radiogroup" aria-label={`Rates for ${room.name}`} className="divide-y divide-line border-t border-line">
          {room.rates.map((rate) => (
            <RateRow
              key={rate.id}
              rate={rate}
              base={lowest(room)}
              selected={selected === rate.id}
              disabled={rate.soldOut || !room.fits}
              onSelect={() => onSelect(room, rate)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

/** The room's lowest bookable nightly price — every other rate shows what it adds to it. */
const lowest = (room: Room) => Math.min(...room.rates.filter((r) => !r.soldOut).map((r) => r.nightly.points));

/** One rate: board and cancellation (wraps to two lines if it must), the details under it, the price on the right. */
function RateRow({ rate, base, selected, disabled, onSelect }: { rate: Rate; base: number; selected: boolean; disabled: boolean; onSelect: () => void }) {
  const step = rate.nightly.points - base;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex w-full items-start gap-3 px-4 py-3.5 text-left transition lg:gap-4 lg:px-5',
        // Selected: a soft fill and a burgundy bar on the left edge.
        selected ? 'bg-blush/50 shadow-[inset_3px_0_0_0_var(--color-burgundy)]' : 'hover:bg-canvas/70',
        disabled && 'cursor-not-allowed',
      )}
    >
      <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-inset', selected ? 'ring-burgundy' : 'ring-line-strong', disabled && 'opacity-40')}>
        {selected && <span className="size-2.5 rounded-full bg-burgundy" />}
      </span>
      <span className={cn('min-w-0 flex-1', disabled && 'opacity-55')}>
        {/* The board is the title; whether you can cancel is its own line, so neither ever breaks mid-phrase. */}
        <span className="block t-body font-bold text-ink">{rate.boardLabel}</span>
        {rate.cancellation.free ? (
          <span className="mt-0.5 flex items-start gap-1.5 t-body-s text-ink-2">
            <Check className="mt-[3px] size-3.5 shrink-0 text-burgundy" strokeWidth={2.6} />
            {rate.cancellation.until ? `Cancel free until ${fmtShort(rate.cancellation.until)}` : 'Free cancellation'}
          </span>
        ) : (
          <span className="mt-0.5 block t-body-s text-ink-3">Non{'\u2011'}refundable</span>
        )}
        {rate.perks.length > 0 && <span className="mt-0.5 block t-caption text-ink-3">{rate.perks.join(' · ')}</span>}
        {!rate.soldOut && rate.left !== null && <span className="mt-0.5 block t-caption font-semibold text-warning">Only {rate.left} left at this price</span>}
      </span>
      <span className={cn('flex w-[84px] shrink-0 flex-col items-end text-right lg:w-[120px]', disabled && 'opacity-55')}>
        {rate.soldOut ? (
          <Badge tone="neutral">Sold out</Badge>
        ) : step > 0 ? (
          <>
            <span className="t-num t-body font-bold text-ink">+{fmtNum(step)}</span>
            <span className="t-caption text-ink-3">pts a night</span>
          </>
        ) : (
          <>
            <Amount points={rate.nightly.points} size="body" unit="" />
            <span className="t-caption text-ink-3">pts a night</span>
          </>
        )}
      </span>
    </button>
  );
}

/* ---------------- Booking summary (web rail) and phone bar ---------------- */

export function BookingPanel({
  hotel,
  pick,
  balance,
  onEditStay,
  reserveHref,
  onChangeRoom,
}: {
  hotel: Hotel;
  pick: { room: Room; rate: Rate } | null;
  balance: number | null;
  onEditStay: () => void;
  reserveHref: string | null;
  onChangeRoom?: () => void;
}) {
  const s = hotel.stay;
  const total = pick?.rate.total;
  const cover = total && balance !== null ? Math.min(1, balance / total.points) : null;
  return (
    <Card className="p-5">
      <button type="button" onClick={onEditStay} className="group block w-full border-b border-line pb-4 text-left" aria-label="Change dates, rooms or guests">
        <span className="flex items-center justify-between gap-3">
          <span className="t-eyebrow text-ink-3">Your stay</span>
          <span className="t-body-s font-bold text-burgundy group-hover:underline">Change</span>
        </span>
        <span className="mt-2.5 grid grid-cols-2 divide-x divide-line">
          <StayCell label="Check-in" value={fmtStayDay(s.checkIn)} className="pr-4" />
          <StayCell label="Check-out" value={fmtStayDay(s.checkOut)} className="pl-4" />
        </span>
        <span className="mt-3 block border-t border-line pt-3">
          <StayCell label="Rooms and guests" value={guestsLabel(s.rooms, s.guests)} />
        </span>
      </button>

      {pick ? (
        <>
          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate t-body font-bold text-ink">{pick.room.name}</p>
              <p className="t-caption text-ink-2">{pick.rate.boardLabel}</p>
              <p className={cn('mt-0.5 flex items-center gap-1 t-caption', pick.rate.cancellation.free ? 'text-ink-2' : 'text-ink-3')}>
                {pick.rate.cancellation.free && <Check className="size-3.5 text-burgundy" strokeWidth={2.6} />}
                {pick.rate.cancellation.label}
              </p>
            </div>
            {onChangeRoom && (
              <button type="button" onClick={onChangeRoom} className="tap-target shrink-0 t-body-s font-bold text-burgundy hover:underline">
                Change room
              </button>
            )}
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <p className="t-caption text-ink-3">Total for {nightsLabel(s.nights)}</p>
            <Amount points={total!.points} size="stat-l" className="mt-1" />
            <p className="mt-1.5 t-caption text-ink-3">
              Worth {fmtINR(total!.inr)} · <span className="t-num">{fmtNum(pick.rate.nightly.points)}</span> pts a night
            </p>
            {cover !== null && (
              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-3 t-caption">
                  <span className="text-ink-2">{cover >= 1 ? 'Your points cover the whole stay' : `Your ${fmtNum(balance!)} pts cover ${Math.floor(cover * 100)}%`}</span>
                  {cover < 1 && <span className="shrink-0 text-ink-3">rest by card</span>}
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-blush-strong">
                  <div className="h-full rounded-full bg-burgundy" style={{ width: `${Math.max(4, Math.round(cover * 100))}%` }} />
                </div>
              </div>
            )}
          </div>
          <Button href={reserveHref ?? '#'} transitionTypes={['nav-forward']} size="lg" full className="mt-5">
            Reserve
          </Button>
          <p className="mt-2.5 text-center t-caption text-ink-3">Taxes included · zero convenience fee</p>
        </>
      ) : (
        <div className="mt-5 text-center">
          <p className="t-body font-bold text-ink">No rooms left for these dates</p>
          <p className="mt-1 t-body-s text-ink-2">Try other dates — weeknights often have rooms.</p>
          <Button variant="secondary" full className="mt-4" leading={<CalendarDays className="size-4" />} onClick={onEditStay}>
            Change dates
          </Button>
        </div>
      )}
    </Card>
  );
}

function StayCell({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <span className={cn('block min-w-0', className)}>
      <span className="block t-micro font-semibold text-ink-3">{label}</span>
      <span className="block truncate t-body-s font-bold text-ink">{value}</span>
    </span>
  );
}

export function PhoneBookBar({ pick, nights, reserveHref, onChangeRoom, onEditStay }: { pick: { room: Room; rate: Rate } | null; nights: number; reserveHref: string | null; onChangeRoom: () => void; onEditStay: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
      {pick ? (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <Amount points={pick.rate.total.points} size="stat-s" unit={`pts · ${nightsLabel(nights)}`} />
            <button type="button" onClick={onChangeRoom} className="block max-w-full truncate t-caption text-ink-2 underline decoration-line-strong underline-offset-2">
              {pick.rate.boardLabel} · {pick.room.name.replace(/ Room$/, '')}
            </button>
          </div>
          <Button size="lg" href={reserveHref ?? '#'} transitionTypes={['nav-forward']}>
            Reserve
          </Button>
        </div>
      ) : (
        <Button size="lg" full variant="secondary" onClick={onEditStay} leading={<CalendarDays className="size-4" />}>
          Sold out — change dates
        </Button>
      )}
    </div>
  );
}

export function RoomsHeaderLink({ href }: { href: string }) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className="tap-target t-body-s font-bold text-burgundy hover:underline">
      See all rooms
    </Link>
  );
}
