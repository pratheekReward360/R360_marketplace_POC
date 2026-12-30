'use client';

import Image from 'next/image';
import { CalendarDays, Check, Clock, MapPin, Navigation, Phone, Plane, Ticket, Users, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { CSSProperties, ReactNode } from 'react';
import type { Trip } from '@edge/api';
import { cn } from '@/lib/cn';
import { BrandLogo, Button, Card } from '@/components/ui';
import { airlineOf, clock, dayLabel, dur } from '../flights/lib';
import { mapsLink, minusMinutes, seatOn, type ExperienceDetails, type FlightDetails, type HotelDetails } from './lib';

/** Clips half-moon notches into the bottom (top part) or top (bottom part) corners of a ticket. */
const notch = (edge: 'top' | 'bottom', r = 13): CSSProperties => {
  const y = edge === 'bottom' ? '100%' : '0';
  const g = (x: string) => `radial-gradient(circle at ${x} ${y}, transparent ${r}px, #000 ${r + 0.5}px)`;
  return {
    WebkitMaskImage: `${g('0')}, ${g('100%')}`,
    maskImage: `${g('0')}, ${g('100%')}`,
    WebkitMaskSize: '51% 100%',
    maskSize: '51% 100%',
    WebkitMaskPosition: 'left, right',
    maskPosition: 'left, right',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  };
};

function Barcode({ value, className }: { value: string; className?: string }) {
  let seed = 0;
  for (const c of value) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 64; i++) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const w = 1 + ((seed >>> 16) % 3);
    const gap = 1 + ((seed >>> 8) % 2);
    bars.push({ x, w });
    x += w + gap;
  }
  return (
    <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" className={className} aria-label={`Barcode ${value}`} role="img">
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={40} fill="#1B1B22" />
      ))}
    </svg>
  );
}

/** Boarding-pass style e-ticket for one flight. Corners clip cleanly; notches cut through to the page. */
export function BoardingPass({ trip, d, index, label, cancelled, past }: { trip: Trip; d: FlightDetails; index: number; label?: string; cancelled?: boolean; past?: boolean }) {
  const leg = d.legs[index]!;
  const al = airlineOf(leg.flightNo);
  const people = d.travellers.filter((t) => t.type !== 'infant');
  const seats = people.map((t) => seatOn(t.seat, index, d.legs.length)).filter(Boolean) as string[];
  const adults = d.travellers.filter((t) => t.type === 'adult').length;
  const kids = d.travellers.length - adults;
  const fields: [string, ReactNode][] = [
    ['Date', dayLabel(leg.departAt)],
    ['Boarding', minusMinutes(leg.departAt, 40)],
    ['Travellers', `${adults} ${adults === 1 ? 'adult' : 'adults'}${kids ? ` + ${kids}` : ''}`],
    ['Seats', seats.length ? seats.join(', ') : 'At check-in'],
  ];
  return (
    <div className={cn('relative', past ? 'opacity-95 drop-shadow-[0_6px_14px_rgb(16_24_40/.08)] grayscale-[35%]' : cancelled ? 'drop-shadow-[0_6px_14px_rgb(16_24_40/.08)]' : 'drop-shadow-[0_12px_22px_rgb(74_10_38/.16)]')}>
      <div className={cn('rounded-t-[20px] bg-[linear-gradient(135deg,#B0185A_0%,#97144D_45%,#6E0F38_100%)] px-5 pb-6 pt-5 text-white lg:px-7 lg:pb-7 lg:pt-6', cancelled && 'opacity-90 grayscale-[75%]')} style={notch('bottom')}>
        <div className="flex items-center gap-3">
          <BrandLogo src={al.logo} name={al.name} size={40} className="ring-2 ring-white/30" />
          <div className="min-w-0 flex-1">
            <p className="truncate t-body-s font-bold">
              {al.name} · {leg.flightNo}
            </p>
            <p className="truncate t-micro text-white/75">
              {label ? `${label} · ` : ''}
              <span className="max-sm:hidden">{leg.aircraft} · </span>
              {d.fare}
            </p>
          </div>
          <div className="text-right">
            <p className="t-micro font-semibold uppercase tracking-[0.12em] text-white/70">PNR</p>
            <p className="font-mono text-[18px] font-bold tracking-[0.12em]">{d.pnr}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-end gap-3 lg:mt-6">
          <div>
            <p className="text-[42px] font-black leading-none tracking-tight lg:text-[52px]">{leg.from.code}</p>
            <p className="mt-1.5 t-body-s text-white/85">
              {leg.from.city} · <b className="t-num">{clock(leg.departAt)}</b>
            </p>
          </div>
          <div className="mb-7 flex items-center gap-1.5 px-1" aria-hidden>
            <span className="h-0 flex-1 border-t-2 border-dashed border-white/40" />
            <Plane className="size-5 rotate-45 fill-white text-white" />
            <span className="h-0 flex-1 border-t-2 border-dashed border-white/40" />
          </div>
          <div className="text-right">
            <p className="text-[42px] font-black leading-none tracking-tight lg:text-[52px]">{leg.to.code}</p>
            <p className="mt-1.5 t-body-s text-white/85">
              {leg.to.city} · <b className="t-num">{clock(leg.arriveAt)}</b>
            </p>
          </div>
        </div>
        <p className="mt-3 text-center t-micro text-white/70">
          {dur(leg.durationMin)} · {leg.from.terminal ? `Terminal ${leg.from.terminal.replace(/^T/, '')}` : leg.from.airport}
        </p>
      </div>
      <div className="relative rounded-b-[20px] bg-surface px-5 pb-5 pt-5 lg:px-7 lg:pb-6" style={notch('top')}>
        <span className="absolute inset-x-6 top-0 border-t-2 border-dashed border-line" aria-hidden />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4">
          {fields.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="t-micro font-semibold uppercase tracking-[0.1em] text-ink-3">{k}</dt>
              <dd className="mt-0.5 truncate t-num text-[17px] font-bold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {cancelled ? (
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
            <p className="flex min-w-0 items-center gap-2 t-body-s font-semibold text-ink-2">
              <XCircle className="size-4 shrink-0 text-danger" /> Refund on its way
            </p>
            <span className="shrink-0 -rotate-6 rounded-md px-2 py-0.5 text-[12px] font-black uppercase tracking-[0.14em] text-danger ring-2 ring-inset ring-danger">Cancelled</span>
          </div>
        ) : past ? (
          <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 t-body-s font-semibold text-ink-2">
            <Check className="size-4 text-ink-3" strokeWidth={3} /> Flown · {dayLabel(leg.departAt)}
          </p>
        ) : (
          <Barcode value={`${d.pnr}${leg.flightNo}${trip.ref}`} className="mt-5 h-14 w-full" />
        )}
      </div>
    </div>
  );
}

/* ---------------- Hotel voucher ---------------- */

export function HotelVoucher({ trip, d }: { trip: Trip; d: HotelDetails }) {
  return (
    <Card className="overflow-hidden">
      <div className="relative h-44 lg:h-56">
        <Image src={trip.image} alt="" fill sizes="(min-width:1024px) 760px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(74_10_38/.08)_0%,rgb(74_10_38/.55)_42%,rgb(74_10_38/.9)_100%)] lg:bg-[linear-gradient(180deg,rgb(74_10_38/0)_30%,rgb(74_10_38/.85))]" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="t-eyebrow text-white/80">Hotel voucher</p>
          <p className="mt-1 text-[24px] font-black italic leading-tight lg:text-[28px]">{d.name}</p>
          <p className="line-clamp-2 t-body-s text-white/85">{d.address}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 lg:grid-cols-4 lg:p-6">
        <Field k="Check-in" v={dayLabel(d.checkIn)} sub={`From ${d.checkInTime}`} />
        <Field k="Check-out" v={dayLabel(d.checkOut)} sub={`By ${d.checkOutTime}`} />
        <Field k="Stay" v={`${d.nights} ${d.nights === 1 ? 'night' : 'nights'}`} sub={`${d.rooms.length} ${d.rooms.length === 1 ? 'room' : 'rooms'}`} />
        <Field k="Confirmation" v={<span className="whitespace-nowrap font-mono tracking-wider">{d.confirmation}</span>} sub={`Lead guest ${d.leadGuest.replace(/^(Mr|Mrs|Ms|Miss|Mstr|Dr)\.? /, '')}`} />
      </dl>
      <div className="divide-y divide-line border-t border-line">
        {d.rooms.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-4 px-5 py-3 lg:px-6">
            <div className="min-w-0">
              <p className="truncate t-body-s font-bold text-ink">{r.name}</p>
              <p className="t-caption text-ink-3">{r.board}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 t-caption text-ink-2">
              <Users className="size-4 text-burgundy" /> {r.guests}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line p-4 lg:px-6">
        <Button variant="secondary" size="md" href={mapsLink(`${d.name} ${d.address}`)} target="_blank" rel="noopener noreferrer" leading={<MapPin className="size-4" />}>
          Directions
        </Button>
        <Button variant="secondary" size="md" href={`tel:${d.phone.replace(/\s/g, '')}`} leading={<Phone className="size-4" />}>
          Call hotel
        </Button>
      </div>
    </Card>
  );
}

/* ---------------- Experience voucher ---------------- */

export function ExperienceVoucher({ trip, d }: { trip: Trip; d: ExperienceDetails }) {
  const tickets = d.tickets.reduce((n, t) => n + t.qty, 0);
  return (
    <Card className="overflow-hidden">
      <div className="relative h-44 lg:h-56">
        <Image src={trip.image} alt="" fill sizes="(min-width:1024px) 760px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(74_10_38/.08)_0%,rgb(74_10_38/.55)_42%,rgb(74_10_38/.9)_100%)] lg:bg-[linear-gradient(180deg,rgb(74_10_38/0)_30%,rgb(74_10_38/.85))]" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="t-eyebrow text-white/80">Experience voucher</p>
          <p className="mt-1 text-[24px] font-black italic leading-tight lg:text-[28px]">{d.name}</p>
        </div>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_auto] lg:p-6">
        <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-4">
          <Field k="Date" v={dayLabel(d.date)} icon={<CalendarDays />} />
          <Field k="Slot" v={d.slot} icon={<Clock />} />
          <Field k="Tickets" v={`${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}`} sub={d.tickets.map((t) => `${t.qty} × ${t.label}`).join(', ')} icon={<Ticket />} />
          <div className="col-span-2 flex items-start justify-between gap-3 border-t border-line pt-4">
            <Field k="Meet at" v={d.meetingPoint.split(' · ')[0]} sub={d.meetingPoint.split(' · ').slice(1).join(' · ') || undefined} icon={<MapPin />} />
            <a href={mapsLink(d.meetingPoint)} target="_blank" rel="noopener noreferrer" className="-mr-2 -mt-1 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2 t-body-s font-bold text-burgundy hover:bg-blush">
              <Navigation className="size-4" /> Directions
            </a>
          </div>
        </dl>
        <div className="flex flex-col items-center gap-3 border-t border-line pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <QRCodeSVG value={`EDGE:${trip.ref}:${d.voucherCode}`} size={128} fgColor="#1B1B22" />
          <div className="text-center">
            <p className="t-micro font-semibold uppercase tracking-[0.1em] text-ink-3">Voucher code</p>
            <p className="whitespace-nowrap font-mono text-[16px] font-bold tracking-[0.08em] text-ink lg:text-[18px]">{d.voucherCode}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

function Field({ k, v, sub, icon, className }: { k: string; v: ReactNode; sub?: string; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="flex items-center gap-1.5 t-micro font-semibold uppercase tracking-[0.1em] text-ink-3 [&_svg]:size-3.5">
        {icon}
        {k}
      </dt>
      <dd className="mt-0.5 t-body font-bold text-ink">{v}</dd>
      {sub && <dd className="t-caption text-ink-3">{sub}</dd>}
    </div>
  );
}
