'use client';

import Image from 'next/image';
import Link from 'next/link';
import { CalendarDays, Check, Info, MapPin, Ticket } from 'lucide-react';
import { use, useState, ViewTransition } from 'react';
import { ApiError, experiences, isApiError } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { Button, Card, EmptyState, ErrorState, KV, PageHeader, Skeleton } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout, type Checkout } from '@/components/commerce/checkout';
import { PageTransition } from '@/features/hotels/bits';
import { EMPTY_GUEST, LeadGuestCard, toLeadGuest, useTravellers, type GuestState } from '@/features/hotels/lead-guest';
import { PriceDetails } from '@/features/hotels/book-page';
import { useSelection, type Selection } from './detail-page';
import { fmtLongDay } from './lib';

type Exp = experiences.Experience;

export function ExperienceBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: e, error, refetch } = useApi(experiences.getExperience, { params: { id } });
  const sel = useSelection(e);
  const { data: travellers } = useTravellers();
  const [guest, setGuest] = useState<GuestState>(EMPTY_GUEST);
  const [guestError, setGuestError] = useState<string | null>(null);
  const draft = useApiMutation(experiences.createBooking);
  const desktop = useIsDesktop();
  const back = { href: e ? sel.href.replace('/book', '') : `/travel/experiences/${id}`, label: e ? e.shortTitle : 'Experience' };

  const checkout = useCheckout({
    kind: 'experience',
    title: e ? `${e.title} · ${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'}` : 'Experience',
    totalPoints: sel.totalPoints,
    prepare: async () => {
      if (!e || !sel.ready) throw new ApiError(422, 'not_ready', 'Pick a date, time and at least one ticket');
      const lead = toLeadGuest(guest, travellers);
      if (!lead) {
        setGuestError('Add the lead guest’s first and last name');
        document.getElementById('lead-guest')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        throw new ApiError(422, 'guest_required', 'Add the lead guest’s name to continue');
      }
      const d = await draft.mutateAsync({
        body: { experienceId: e.id, date: sel.day!.date, slotId: sel.slot!.id, tickets: Object.entries(sel.qty).map(([typeId, qty]) => ({ typeId, qty })), leadGuest: lead },
      });
      return d.id;
    },
  });

  const header = <PageHeader back={back} eyebrow="Travel EDGE" lead="Confirm your " accent="booking" phoneTitle="Confirm your booking" sub={e && sel.ready ? `${fmtLongDay(sel.day!.date)} · ${sel.slot!.label} · ${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'}` : e ? undefined : <Skeleton className="h-5 w-64" />} />;

  if (error && !e)
    return (
      <PageTransition>
        {header}
        <div className="container-edge">{isApiError(error) && error.status === 404 ? <EmptyState icon={<Ticket />} title="We couldn’t find that experience" action={<Button href="/travel/experiences">See experiences</Button>} /> : <ErrorState error={error} onRetry={() => refetch()} />}</div>
      </PageTransition>
    );
  if (!e) return <BookSkeleton />;
  if (!sel.ready)
    return (
      <PageTransition>
        {header}
        <div className="container-edge">
          <EmptyState
            icon={<CalendarDays />}
            title={sel.slot === null ? 'That time isn’t available any more' : 'Add at least one ticket'}
            body="Pick a date, a time and your tickets, then come back to pay."
            action={<Button href={back.href}>Choose a time</Button>}
          />
        </div>
      </PageTransition>
    );

  return (
    <PageTransition>
      {header}
      <div className="container-edge pb-36 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
          <div className="min-w-0 space-y-4 lg:space-y-5">
            <Summary e={e} sel={sel} changeHref={back.href} />
            <LeadGuestCard
              title="Lead guest"
              note="We put this name on the voucher. Bring a photo ID."
              value={guest}
              onChange={(g) => {
                setGuest(g);
                if (guestError && toLeadGuest(g, travellers)) setGuestError(null);
              }}
              error={guestError}
            />
            {!desktop && <PayCard e={e} sel={sel} checkout={checkout} />}
          </div>
          <aside className="max-lg:hidden">{desktop && <div className="sticky top-[136px]"><PayCard e={e} sel={sel} checkout={checkout} /></div>}</aside>
        </div>
      </div>
      <CheckoutBar checkout={checkout} verb="Slide to book" />
    </PageTransition>
  );
}

function Summary({ e, sel, changeHref }: { e: Exp; sel: Selection; changeHref: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-4 p-4 lg:gap-5 lg:p-5">
        <ViewTransition name={`experience-${e.id}`} share="morph" default="none">
          <div className="relative size-[88px] shrink-0 overflow-hidden rounded-md bg-[#E9E4EA] lg:h-[120px] lg:w-[160px]">
            <Image src={e.image.src} alt={e.title} fill loading="eager" sizes="(min-width:1024px) 180px, 132px" className="object-cover" />
          </div>
        </ViewTransition>
        <div className="min-w-0 flex-1">
          <p className="t-eyebrow text-ink-3">
            {e.categoryLabel} · {e.city.name}
          </p>
          <h2 className="mt-1 t-h4 text-ink">{e.title}</h2>
          <p className="mt-1 t-body-s text-ink-2">{e.provider}</p>
        </div>
      </div>
      <ul className="divide-y divide-line border-t border-line">
        <Row icon={<CalendarDays />} label={fmtLongDay(sel.day!.date)} sub={`${sel.slot!.label} · ${e.duration}`} action={<Link href={changeHref} transitionTypes={['nav-back']} className="-mr-2 -mt-2.5 inline-flex min-h-11 shrink-0 items-center px-2 t-body-s font-bold text-burgundy hover:underline">Change</Link>} />
        <Row
          icon={<Ticket />}
          label={e.ticketTypes
            .filter((t) => sel.qty[t.id])
            .map((t) => `${sel.qty[t.id]} × ${t.label}`)
            .join(', ')}
          sub={`${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'} · instant voucher by SMS and email`}
        />
        <Row icon={<MapPin />} label={e.meetingPoint.name} sub={e.meetingPoint.note} />
        <Row icon={e.freeCancellation ? <Check /> : <Info />} label={e.freeCancellation ? 'Free cancellation' : 'Non-refundable'} sub={e.cancellation} muted={!e.freeCancellation} />
      </ul>
    </Card>
  );
}

function Row({ icon, label, sub, action, muted }: { icon: React.ReactNode; label: string; sub: string; action?: React.ReactNode; muted?: boolean }) {
  return (
    <li className="flex items-start gap-3 px-4 py-3.5 lg:px-5">
      <span className={cn('mt-0.5 grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4', muted ? 'bg-lavender text-ink-2' : 'bg-blush text-burgundy')}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block t-body font-bold text-ink">{label}</span>
        <span className="block t-body-s text-ink-2">{sub}</span>
      </span>
      {action}
    </li>
  );
}

function PayCard({ e, sel, checkout }: { e: Exp; sel: Selection; checkout: Checkout }) {
  return (
    <Card className="p-5 lg:p-6">
      <PriceDetails summary={`${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'} · taxes included · ₹0 convenience fee`}>
        {e.ticketTypes
          .filter((t) => sel.qty[t.id])
          .map((t) => (
            <KV key={t.id} label={`${t.label} × ${sel.qty[t.id]}`} value={`${fmtNum(t.price.points * sel.qty[t.id]!)} pts`} />
          ))}
        <KV label="Taxes and fees" value="Included" />
        <KV label="Convenience fee" value="₹0" />
      </PriceDetails>
      <CheckoutPanel
        checkout={checkout}
        bare
        summary={{ label: 'Total', sub: `${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'} · places held 15 minutes` }}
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
          <Skeleton className="h-[320px] w-full rounded-lg" />
          <Skeleton className="h-[200px] w-full rounded-lg" />
        </div>
        <Skeleton className="h-[520px] w-full rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
