'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BedDouble, Check, ChevronDown, Info, MessageSquareText } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { use, useState, ViewTransition } from 'react';
import { ApiError, hotels, isApiError } from '@edge/api';
import { useApi, useApiMutation } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, EmptyState, ErrorState, KV, PageHeader, Skeleton, TextArea } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout, type Checkout } from '@/components/commerce/checkout';
import { PageTransition, Stars } from './bits';
import { EMPTY_GUEST, LeadGuestCard, toLeadGuest, useTravellers, type GuestState } from './lead-guest';
import { defaultStay, detailParsers, fmtStayDay, guestsLabel, nightsLabel, stayHref } from './lib';

type Quote = hotels.StayQuote;

const REQUESTS = ['Early check-in', 'Late check-out', 'High floor', 'Quiet room', 'Twin beds', 'Celebrating something'];

export function HotelBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [p] = useQueryStates(detailParsers);
  const defaults = useClientValue(defaultStay);
  const checkIn = p.in ?? defaults?.in ?? null;
  const checkOut = p.out ?? defaults?.out ?? null;
  const rooms = Math.max(1, p.rooms);
  const guests = Math.max(rooms, p.guests);
  const ready = !!checkIn && !!checkOut && !!p.room && !!p.rate;
  const { data: q, error, refetch } = useApi(hotels.quote, { params: { id }, query: { in: checkIn ?? '', out: checkOut ?? '', rooms, guests, roomId: p.room ?? '', rateId: p.rate ?? '' } }, { enabled: ready });
  const { data: travellers } = useTravellers();
  const [guest, setGuest] = useState<GuestState>(EMPTY_GUEST);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [requests, setRequests] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const draft = useApiMutation(hotels.createBooking);
  const desktop = useIsDesktop();
  const backHref = stayHref(`/travel/hotels/${id}`, { in: checkIn, out: checkOut, rooms, guests, room: p.room, rate: p.rate });

  const checkout = useCheckout({
    kind: 'hotel',
    title: q ? `${q.hotel.name}, ${q.hotel.area} · ${nightsLabel(q.stay.nights)}` : 'Hotel stay',
    totalPoints: q?.total.points ?? 0,
    prepare: async () => {
      if (!q) throw new ApiError(409, 'not_ready', 'Still loading your stay. Try again in a moment.');
      const lead = toLeadGuest(guest, travellers);
      if (!lead) {
        setGuestError('Add the lead guest’s first and last name');
        document.getElementById('lead-guest')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        throw new ApiError(422, 'guest_required', 'Add the lead guest’s name to continue');
      }
      const d = await draft.mutateAsync({
        body: { hotelId: id, roomId: q.room.id, rateId: q.rate.id, checkIn: q.stay.checkIn, checkOut: q.stay.checkOut, rooms: q.stay.rooms, guests: q.stay.guests, leadGuest: lead, requests, note: note.trim() || undefined },
      });
      return d.id;
    },
  });

  const header = (sub?: React.ReactNode) => <PageHeader back={{ href: backHref, label: q ? q.hotel.name : 'Hotel' }} eyebrow="Travel EDGE" lead="Confirm your " accent="stay" phoneTitle="Confirm your stay" sub={sub} />;

  if (!ready && defaults !== null && (!p.room || !p.rate)) {
    return (
      <PageTransition>
        {header()}
        <div className="container-edge">
          <EmptyState icon={<BedDouble />} title="Pick a room first" body="Choose a room and rate on the hotel page, then come back to book." action={<Button href={backHref}>Choose a room</Button>} />
        </div>
      </PageTransition>
    );
  }

  if (error && !q) {
    const sold = isApiError(error) && (error.code === 'sold_out' || error.code === 'too_many_guests' || error.code === 'not_found');
    return (
      <PageTransition>
        {header()}
        <div className="container-edge">
          {sold ? (
            <EmptyState
              icon={<BedDouble />}
              title={isApiError(error) && error.code === 'sold_out' ? 'This room just sold out' : 'This room doesn’t work for your stay'}
              body={isApiError(error) && error.code === 'sold_out' ? 'Someone booked the last one for these dates. Other rooms at this hotel are still open.' : (error as ApiError).message}
              action={<Button href={`${backHref}#rooms`}>Pick another room</Button>}
            />
          ) : (
            <ErrorState error={error} onRetry={() => refetch()} />
          )}
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      {header(q ? `${fmtStayDay(q.stay.checkIn)} – ${fmtStayDay(q.stay.checkOut)} · ${guestsLabel(q.stay.rooms, q.stay.guests)}` : <Skeleton className="h-5 w-72" />)}
      <div className="container-edge pb-36 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
          <div className="min-w-0 space-y-4 lg:space-y-5">
            {q ? <StayCard q={q} changeHref={`${backHref}#rooms`} /> : <Skeleton className="h-[300px] w-full rounded-lg" />}
            <LeadGuestCard
              value={guest}
              onChange={(g) => {
                setGuest(g);
                if (guestError && toLeadGuest(g, travellers)) setGuestError(null);
              }}
              error={guestError}
            />
            <Card className="p-5 lg:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
                  <MessageSquareText className="size-5" />
                </span>
                <div>
                  <h2 className="t-h4 text-ink">Special requests</h2>
                  <p className="t-body-s text-ink-2">Optional. AHA! passes them to the hotel; they confirm based on availability.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {REQUESTS.map((r) => {
                  const on = requests.includes(r);
                  return (
                    <Chip key={r} selected={on} onClick={() => setRequests((x) => (on ? x.filter((y) => y !== r) : [...x, r]))} icon={on ? <Check className="size-4" /> : undefined}>
                      {r}
                    </Chip>
                  );
                })}
              </div>
              <TextArea className="mt-4" label="Anything else?" placeholder="e.g. arriving late, about 11 PM" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} hint={`${note.length}/300`} />
            </Card>
            {!desktop && <div className="lg:hidden">{q ? <PayCard q={q} checkout={checkout} /> : <Skeleton className="h-[360px] w-full rounded-lg" />}</div>}
          </div>

          <aside className="max-lg:hidden">
            <div className="sticky top-[136px]">{desktop && (q ? <PayCard q={q} checkout={checkout} /> : <Skeleton className="h-[520px] w-full rounded-lg" />)}</div>
          </aside>
        </div>
      </div>
      {q && <CheckoutBar checkout={checkout} verb="Slide to book" />}
    </PageTransition>
  );
}

function StayCard({ q, changeHref }: { q: Quote; changeHref: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-4 p-4 lg:gap-5 lg:p-5">
        <ViewTransition name={`hotel-${q.hotel.id}`} share="morph" default="none">
          <div className="relative size-[88px] shrink-0 overflow-hidden rounded-md bg-[#E9E4EA] lg:h-[120px] lg:w-[160px]">
            <Image src={q.hotel.image.src} alt={q.hotel.name} fill loading="eager" sizes="(min-width:1024px) 180px, 132px" className="object-cover" />
          </div>
        </ViewTransition>
        <div className="min-w-0 flex-1">
          <p className="t-eyebrow text-ink-3">{q.hotel.city.name}</p>
          <h2 className="mt-1 t-h4 text-ink">
            {q.hotel.name}, {q.hotel.area}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 t-body-s text-ink-2">
            <Stars n={q.hotel.stars} />
            <span>
              {q.hotel.rating.score.toFixed(1)} {q.hotel.rating.label}
            </span>
          </p>
          <p className="mt-1 line-clamp-1 t-caption text-ink-3 max-sm:hidden">{q.hotel.address}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
        <Cell label="Check-in" value={fmtStayDay(q.stay.checkIn)} sub={`from ${q.hotel.checkInTime}`} />
        <Cell label="Check-out" value={fmtStayDay(q.stay.checkOut)} sub={`by ${q.hotel.checkOutTime}`} />
        <Cell label="Stay" value={nightsLabel(q.stay.nights)} sub={guestsLabel(q.stay.rooms, q.stay.guests).replace(' · ', ', ')} />
      </div>
      <div className="border-t border-line px-4 py-4 lg:px-5">
        <div className="flex items-start gap-3">
          <div className="relative size-12 shrink-0 overflow-hidden rounded-md">
            <Image src={q.room.image.src} alt="" fill sizes="72px" className="object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="t-body font-bold text-ink">{q.room.name}</p>
            <p className="t-body-s text-ink-2">
              {q.rate.boardLabel} · {q.room.beds}
            </p>
          </div>
          {/* 44px tap area, without moving the text. */}
          <Link href={changeHref} transitionTypes={['nav-back']} className="-mr-2 -mt-2.5 inline-flex min-h-11 shrink-0 items-center px-2 t-body-s font-bold text-burgundy hover:underline">
            Change
          </Link>
        </div>
        {/* The cancellation terms get the card's full width, never a squeezed column beside the room. */}
        <p className="mt-3 flex items-start gap-2 rounded-md bg-canvas px-3 py-2.5 t-caption text-ink-2">
          {q.cancellation.free ? <Check className="mt-0.5 size-3.5 shrink-0 text-burgundy" strokeWidth={2.6} /> : <Info className="mt-0.5 size-3.5 shrink-0 text-ink-3" />}
          {q.cancellation.body}
        </p>
      </div>
    </Card>
  );
}

function Cell({ label, value, sub, className }: { label: string; value: string; sub: string; className?: string }) {
  return (
    <div className={cn('min-w-0 px-3 py-3 sm:px-4 lg:px-5', className)}>
      <p className="t-micro font-semibold text-ink-3">{label}</p>
      <p className="t-body-s font-bold text-ink sm:t-body">{value}</p>
      <p className="t-micro text-ink-3 sm:t-caption">{sub}</p>
    </div>
  );
}

/** The receipt lines fold into one row so the slide sits well above the fold; tap to see every line. */
export function PriceDetails({ summary, children }: { summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="tap-target flex w-full items-center justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block t-eyebrow text-ink-3">Price details</span>
          <span className="mt-0.5 block t-caption text-ink-2">{summary}</span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="mt-2 divide-y divide-line">{children}</div>}
    </div>
  );
}

/** Receipt first (lines → total), then pay your way and the slide — one card, no box inside it. */
function PayCard({ q, checkout }: { q: Quote; checkout: Checkout }) {
  return (
    <Card className="p-5 lg:p-6">
      <PriceDetails summary={`${nightsLabel(q.stay.nights)} · taxes included · ₹0 convenience fee`}>
        {q.lines.map((l) => (
          <KV key={l.label} label={l.label} value={l.value} />
        ))}
      </PriceDetails>
      <CheckoutPanel
        checkout={checkout}
        bare
        summary={{ label: 'Total', sub: `${nightsLabel(q.stay.nights)} · ${guestsLabel(q.stay.rooms, q.stay.guests)}` }}
        verb="Slide to book"
        className="mt-3 border-t border-line pt-4"
        note="Secured by Axis Bank. OTP for 50,000+ points or any card payment."
      />
    </Card>
  );
}

export function BookSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-10 w-80" />
        <Skeleton className="mt-3 h-5 w-72" />
      </div>
      <div className="container-edge lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
        <div className="space-y-4">
          <Skeleton className="h-[300px] w-full rounded-lg" />
          <Skeleton className="h-[200px] w-full rounded-lg" />
        </div>
        <Skeleton className="h-[520px] w-full rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
