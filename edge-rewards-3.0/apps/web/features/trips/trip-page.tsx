'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, BedDouble, CalendarPlus, CalendarSync, Car, Clock, ExternalLink, Headset, Mail, Plane, RotateCcw, Tag, Ticket, XCircle } from 'lucide-react';
import { ViewTransition, use, useEffect, type ReactNode } from 'react';
import { account, trips, type Trip } from '@edge/api';
import { fmtINR, fmtNum, fmtSplit, nb } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { AhaOrb, AhaTip, Badge, Button, Card, Confetti, EmptyState, ErrorState, KV, ListRow, PageHeader, Points, Skeleton, SuccessTick, toast } from '@/components/ui';
import { airlineOf, clock, dayLabel, localDay, paxQuery, shortDay } from '../flights/lib';
import { PageMotion } from '../flights/page-motion';
import { cityCode, directions, downloadIcs, seatOn, spanLabel, tripDates, tripTone, type FlightDetails } from './lib';
import { BoardingPass, ExperienceVoucher, HotelVoucher } from './pass';

export function TripPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = use(params);
  const sp = useSearchParams();
  const isNew = sp.get('new') === '1';
  const changed = sp.get('changed') === '1';
  const q = useApi(trips.getTrip, { params: { ref } }, { refetchOnMount: 'always', staleTime: 0 });
  useEffect(() => {
    if (changed && q.data) toast.success('Date changed. Your new e-ticket is ready.');
  }, [changed, q.data]);

  if (q.error)
    return (
      <div className="container-edge py-12">
        {q.error.status === 404 ? (
          <EmptyState icon={<Plane />} title="We couldn’t find that trip" body={`There’s no booking with reference ${ref} on your account.`} action={<Button href="/trips">Go to My trips</Button>} />
        ) : (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        )}
      </div>
    );
  if (!q.data) return <TripSkeleton />;
  return <TripView t={q.data} isNew={isNew} changed={changed} />;
}

function heading(t: Trip, isNew: boolean): { lead: string; accent: string; eyebrow: string } {
  const d = t.details;
  if (d.type === 'flight') {
    const to = d.legs[directions(d)[0]!.legs.length - 1]!.to.city;
    return isNew ? { eyebrow: 'Booking confirmed', lead: 'You’re going to ', accent: to } : { eyebrow: 'My trips · Flight', lead: `${d.legs[0]!.from.city} to `, accent: to };
  }
  if (d.type === 'hotel') return isNew ? { eyebrow: 'Stay confirmed', lead: 'You’re staying in ', accent: t.city } : { eyebrow: 'My trips · Stay', lead: 'Your stay in ', accent: t.city };
  return isNew ? { eyebrow: 'Booking confirmed', lead: 'You’re all set in ', accent: t.city } : { eyebrow: 'My trips · Experience', lead: 'Your day in ', accent: t.city };
}

function TripView({ t, isNew, changed }: { t: Trip; isNew: boolean; changed: boolean }) {
  const now = useClientValue(() => Date.now());
  const { data: w } = useWallet();
  const h = heading(t, isNew);
  const d = t.details;
  const cancelled = t.status.code === 'cancelled';
  const past = !!now && Date.parse(t.endAt) < now;
  const dates = tripDates(t);
  const statusTone = tripTone(t.status.code);

  return (
    <PageMotion>
      <PageHeader
        back={{ href: '/trips', label: 'My trips' }}
        eyebrow={h.eyebrow}
        lead={h.lead}
        accent={h.accent}
        phoneTitle={t.title}
        sub={
          <span className="leading-8">
            <Badge tone={statusTone} className="mr-2 align-[3px]">
              {t.status.label}
            </Badge>
            {d.type === 'flight' ? `PNR ${t.ref}` : `Ref ${t.ref}`} · {dates.start === dates.end ? dayLabel(dates.start) : spanLabel(dates.start, dates.end)}
          </span>
        }
      >
        {isNew && <Celebration t={t} balance={w?.points ?? null} />}
      </PageHeader>

      <div className="container-edge pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-5 lg:space-y-6">
            {changed && <AhaTip>Your new flight is confirmed. Seats from the old flight don’t carry over — pick one at web check-in.</AhaTip>}
            {cancelled && (
              <Card className="flex items-start gap-3 border-danger/30 p-4">
                <XCircle className="mt-0.5 size-5 shrink-0 text-danger" />
                <div>
                  <p className="t-body font-bold text-ink">This booking was cancelled</p>
                  <p className="t-body-s text-ink-2">Points came back to your balance at once. Any card refund reaches your card in 5–7 working days.</p>
                </div>
              </Card>
            )}

            <ViewTransition name={`trip-${t.ref}`} share="morph" default="none">
              <div>
                {d.type === 'flight' ? <Passes t={t} d={d} cancelled={cancelled} past={past && !cancelled} /> : d.type === 'hotel' ? <HotelVoucher trip={t} d={d} /> : <ExperienceVoucher trip={t} d={d} />}
              </div>
            </ViewTransition>

            {d.type === 'flight' && !cancelled && !past && now && <CheckIn d={d} now={now} />}
            {isNew && <WhatsNext t={t} className="lg:hidden" />}
            {d.type === 'flight' && <FlightInfo t={t} d={d} />}
            <Payment t={t} />
          </div>

          <aside className="mt-6 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            {isNew && <WhatsNext t={t} className="max-lg:hidden" />}
            <Actions t={t} past={past} />
            {!cancelled && <Alerts t={t} />}
          </aside>
        </div>
      </div>
    </PageMotion>
  );
}

/* ---------------- Celebration ---------------- */

function Celebration({ t, balance }: { t: Trip; balance: number | null }) {
  const { data: me } = useApi(account.me);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const doc = t.type === 'flight' ? 'E-ticket' : 'Voucher';
  const sent = (
    <p className="min-w-0 t-body-s text-ink-2">
      <b className="text-ink">{doc} sent</b> to {me ? `${me.mobile} and ${me.email}` : 'your registered mobile and email'}.
    </p>
  );
  const stat = (label: string, value: ReactNode, sub: string) => (
    <div className="min-w-0">
      <p className="t-eyebrow text-ink-3">{label}</p>
      <div className="mt-1.5">{value}</div>
      <p className="mt-1 t-caption text-ink-3">{sub}</p>
    </div>
  );
  return (
    <Card className="mt-6 p-5 lg:mt-8 lg:p-6">
      <Confetti />
      {/* Phone: tick + where the ticket went, then the two numbers */}
      <div className="flex items-center gap-4 lg:hidden">
        <SuccessTick size={52} />
        {sent}
      </div>
      <div className="grid grid-cols-2 gap-5 max-lg:mt-4 max-lg:border-t max-lg:border-line max-lg:pt-4 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)] lg:items-center lg:gap-8">
        <SuccessTick size={64} className="max-lg:hidden" />
        {stat('Points used', <Points value={t.paid.points} size="lg" />, t.paid.inr > 0 ? `+ ${fmtINR(t.paid.inr)} on card` : 'Nothing on card')}
        {stat('Balance left', balance === null ? <Skeleton className="h-6 w-28" /> : <Points value={balance} size="lg" animate />, 'EDGE REWARD Points')}
        <div className="flex items-start gap-3 border-l border-line pl-8 max-lg:hidden">
          <Mail className="mt-0.5 size-5 shrink-0 text-burgundy" />
          {sent}
        </div>
      </div>
    </Card>
  );
}

function WhatsNext({ t, className }: { t: Trip; className?: string }) {
  const d = t.details;
  const code = d.type === 'flight' ? d.legs[directions(d)[0]!.legs.length - 1]!.to.code : cityCode(t.city);
  const people = d.type === 'flight' ? Math.max(1, d.travellers.filter((x) => x.type !== 'infant').length) : 2;
  const items: { href: string; icon: ReactNode; title: string; sub: string }[] = [];
  if (d.type === 'flight') {
    const groups = directions(d);
    const arrive = localDay(groups[0]!.legs[groups[0]!.legs.length - 1]!.leg.arriveAt);
    const leave = groups[1] ? localDay(groups[1].legs[0]!.leg.departAt) : null;
    const out = leave ?? new Date(new Date(arrive).getTime() + 2 * 86400000).toISOString().slice(0, 10);
    if (code) items.push({ href: `/travel/hotels?city=${code}&in=${arrive}&out=${out}&rooms=1&guests=${people}`, icon: <BedDouble />, title: `Add a stay in ${t.city}`, sub: `${Math.max(1, Math.round((Date.parse(out) - Date.parse(arrive)) / 86400000))} nights from ${dayLabel(arrive)} · zero fee` });
    items.push({ href: '/deals/c/travel', icon: <Car />, title: 'Airport cab', sub: 'Up to 25% off rides with Grab Deals' });
  } else {
    if (code) items.push({ href: `/travel/flights?from=BOM&to=${code}&date=${tripDates(t).start}&${paxQuery({ adults: 2, children: 0, infants: 0 })}`, icon: <Plane />, title: `Fly to ${t.city}`, sub: 'Pay with points, card or both' });
    if (d.type === 'hotel' && code) items.push({ href: `/travel/experiences?city=${code}`, icon: <Ticket />, title: `Things to do in ${t.city}`, sub: 'Tours, tickets and dining' });
    if (d.type === 'experience' && code) items.push({ href: `/travel/hotels?city=${code}&in=${d.date}&out=${tripDates(t).end}&rooms=1&guests=2`, icon: <BedDouble />, title: 'Find a stay nearby', sub: 'Zero convenience fee' });
  }
  items.push({ href: '/deals', icon: <Tag />, title: 'Grab Deals for your trip', sub: 'Cashback or 5X points on shopping' });
  return (
    <Card className={cn('overflow-hidden', className)}>
      <p className="px-4 pb-1 pt-4 lg:px-5">
        <span className="t-h4 text-ink">What’s next</span>
      </p>
      <div className="divide-y divide-line">
        {items.map((it) => (
          <Link key={it.title} href={it.href} transitionTypes={['nav-forward']} className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-canvas/60 lg:px-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy [&_svg]:size-5">{it.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate t-body-s font-bold text-ink">{it.title}</span>
              <span className="block truncate t-caption text-ink-3">{it.sub}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-burgundy transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- Flight bits ---------------- */

function Passes({ t, d, cancelled, past }: { t: Trip; d: FlightDetails; cancelled: boolean; past: boolean }) {
  const groups = directions(d);
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.label || 'one'} className="space-y-4">
          {g.label && (
            <p className="t-eyebrow text-ink-3">
              {g.label} · {dayLabel(g.legs[0]!.leg.departAt)}
            </p>
          )}
          {g.legs.map(({ index }) => (
            <BoardingPass key={index} trip={t} d={d} index={index} label={g.legs.length > 1 ? `Flight ${g.legs.findIndex((x) => x.index === index) + 1} of ${g.legs.length}` : g.label || undefined} cancelled={cancelled} past={past} />
          ))}
        </div>
      ))}
    </div>
  );
}

function CheckIn({ d, now }: { d: FlightDetails; now: number }) {
  const open = now >= Date.parse(d.checkInOpensAt);
  const al = airlineOf(d.legs[0]!.flightNo);
  return (
    <Card className="flex flex-wrap items-center gap-4 p-4 lg:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
        <Clock className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="t-body font-bold text-ink">
          {open ? (
            'Web check\u2011in is open'
          ) : (
            <>
              Web check{'\u2011'}in opens <span className="whitespace-nowrap">{dayLabel(d.checkInOpensAt)},</span> <span className="whitespace-nowrap">{clock(d.checkInOpensAt)}</span>
            </>
          )}
        </p>
        <p className="t-body-s text-ink-2">{open ? `Check in on ${al.name} and download your boarding pass.` : 'AHA! will remind you. Free seats are given at check-in.'}</p>
      </div>
      {open && (
        <Button href={al.checkin} target="_blank" rel="noopener noreferrer" trailing={<ExternalLink className="size-4" />}>
          Check in
        </Button>
      )}
    </Card>
  );
}

function FlightInfo({ t, d }: { t: Trip; d: FlightDetails }) {
  const tiles: [string, string][] = [
    ['Fare', d.fare],
    ['Cabin bag', d.baggage.cabin],
    ['Check-in bag', d.baggage.checkin],
  ];
  return (
    <Card className="overflow-hidden">
      <p className="px-4 pt-4 t-h4 text-ink lg:px-5">Travellers</p>
      <div className="mt-2 divide-y divide-line">
        {d.travellers.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 lg:px-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender text-[14px] font-bold text-burgundy">
              {p.name
                .split(' ')
                .map((x) => x[0])
                .slice(0, 2)
                .join('')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate t-body font-bold text-ink">{p.name}</p>
              <p className="t-caption text-ink-3">{p.type === 'adult' ? 'Adult' : p.type === 'child' ? 'Child' : 'Infant · on lap'}</p>
            </div>
            {p.type !== 'infant' && (
              <div className="flex flex-wrap gap-1.5 max-sm:w-full max-sm:pl-14">
                {d.legs.map((l, i) => (
                  <span key={i} className="whitespace-nowrap rounded-full bg-white px-2.5 py-1 t-caption font-semibold text-ink-2 ring-1 ring-inset ring-line">
                    {l.from.code}–{l.to.code} · {seatOn(p.seat, i, d.legs.length) ?? 'seat at check-in'}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-3 gap-x-4 border-t border-line px-4 py-4 lg:px-5">
        {tiles.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="t-caption text-ink-3">{k}</dt>
            <dd className="mt-0.5 truncate t-body font-bold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-4 py-3 t-caption text-ink-3 lg:px-5">Carry a government photo ID. Reach the airport 2 hours before domestic and 3 hours before international flights. Booked {dayLabel(t.createdAt)}.</p>
    </Card>
  );
}

function Payment({ t }: { t: Trip }) {
  const r = t.status.code === 'cancelled' ? refundOf(t) : null;
  const worth = Math.round(t.paid.points * 0.2) + t.paid.inr;
  return (
    <Card className="p-4 lg:p-5">
      <p className="mb-1 t-h4 text-ink">{r ? 'Payment and refund' : 'Payment'}</p>
      {t.paid.points > 0 && <KV label="EDGE REWARD Points" value={`${fmtNum(t.paid.points)} pts`} />}
      {t.paid.inr > 0 && <KV label="Axis Bank card" value={fmtINR(t.paid.inr)} />}
      <KV label="Convenience fee" value="Free" />
      <KV strong label="You paid" value={fmtSplit(t.paid.points, t.paid.inr)} />
      {t.paid.points > 0 && <p className="text-right t-caption text-ink-3">Worth {fmtINR(worth)}</p>}
      {r && (
        <>
          <KV label="Cancellation fee" value={r.feeInr ? <span className="text-danger">− {fmtINR(r.feeInr)}</span> : 'None'} className="mt-3" />
          <KV strong label="Refunded" value={r.points || r.cardInr ? fmtSplit(r.points, r.cardInr) : 'Nothing'} />
          <p className="text-right t-caption text-ink-3">{r.points && r.cardInr ? 'Points back at once · card in 5–7 working days' : r.cardInr ? 'To your card in 5–7 working days' : r.points ? 'Points came back at once' : ''}</p>
        </>
      )}
    </Card>
  );
}

/* ---------------- Rail ---------------- */

function Actions({ t, past }: { t: Trip; past: boolean }) {
  const cancelled = t.status.code === 'cancelled';
  const d = t.details;
  const again =
    d.type === 'flight'
      ? `/travel/flights?from=${d.legs[0]!.from.code}&to=${d.legs[directions(d)[0]!.legs.length - 1]!.to.code}&${paxQuery({ adults: Math.max(1, d.travellers.filter((x) => x.type === 'adult').length), children: d.travellers.filter((x) => x.type === 'child').length, infants: d.travellers.filter((x) => x.type === 'infant').length })}`
      : d.type === 'hotel'
        ? `/travel/hotels?city=${cityCode(t.city) ?? ''}`
        : `/travel/experiences?city=${cityCode(t.city) ?? ''}`;
  const rows: { key: string; icon: ReactNode; title: string; href?: string; onClick?: () => void; danger?: boolean }[] = [];
  if (!cancelled && !past && t.canChange && t.type === 'flight') rows.push({ key: 'change', icon: <CalendarSync />, title: 'Change date', href: `/trips/${t.ref}/change` });
  if (!cancelled && !past) rows.push({ key: 'cal', icon: <CalendarPlus />, title: 'Add to calendar', onClick: () => downloadIcs(t) });
  rows.push({ key: 'help', icon: <Headset />, title: 'Get help with this booking', href: `/help/contact?ref=${t.ref}` });
  if (!cancelled && !past && t.canCancel) rows.push({ key: 'cancel', icon: <XCircle />, title: 'Cancel booking', href: `/trips/${t.ref}/cancel`, danger: true });
  return (
    <Card className="overflow-hidden">
      <p className="px-4 pb-1 pt-4 t-h4 text-ink lg:px-5">{past || cancelled ? 'Go again' : 'Manage'}</p>
      {(past || cancelled) && (
        <div className="px-4 pb-3 pt-2 lg:px-5">
          <Button full href={again} transitionTypes={['nav-forward']} leading={<RotateCcw className="size-4" />}>
            {d.type === 'flight' ? 'Book this route again' : d.type === 'hotel' ? `Find a stay in ${t.city}` : `Things to do in ${t.city}`}
          </Button>
        </div>
      )}
      <div className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <ListRow
            key={r.key}
            href={r.href}
            onClick={r.onClick}
            chevron
            leading={<span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px] [&_svg]:size-5', r.danger ? 'bg-danger-soft text-danger' : 'bg-blush text-burgundy')}>{r.icon}</span>}
            title={<span className={r.danger ? 'text-danger' : undefined}>{r.title}</span>}
          />
        ))}
      </div>
      {!t.canCancel && !cancelled && !past && <p className="border-t border-line px-4 py-3 t-caption text-ink-3 lg:px-5">This booking can’t be cancelled online. Our travel desk can help.</p>}
    </Card>
  );
}

function Alerts({ t }: { t: Trip }) {
  if (!t.alerts.length) return null;
  return (
    <Card className="p-4 lg:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <AhaOrb size={30} />
        <p className="t-h4 text-ink">AHA! is watching</p>
      </div>
      <ol className="divide-y divide-line">
        {t.alerts.slice(0, 5).map((a, i) => (
          <li key={a.at + i} className="py-3 first:pt-0 last:pb-0">
            <p className="t-body-s text-ink">{keepWords(a.text)}</p>
            <p className="mt-1 t-micro text-ink-3">
              {dayLabel(a.at)}, {clock(a.at)}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Keeps "check-in" and short hyphenated words on one line. */
const keepWords = (s: string) => nb(s).replace(/check-in/gi, (m) => m.replace('-', '\u2011'));

/** What a whole cancellation refunded — the same rule as the cancel quote: ₹1,500 per flight traveller, back the way you paid. */
function refundOf(t: Trip) {
  const n = t.details.type === 'flight' ? t.details.travellers.length : 0;
  const feeInr = t.type === 'flight' ? 1500 * Math.max(1, n) : 0;
  const ptsInr = Math.round(t.paid.points * 0.2);
  const paidInr = ptsInr + t.paid.inr;
  const refundable = Math.max(0, paidInr - feeInr);
  const share = paidInr ? ptsInr / paidInr : 0;
  return { feeInr, points: Math.round((refundable * share) / 0.2 / 10) * 10, cardInr: Math.round(refundable * (1 - share)) };
}

export function TripSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-8">
        <Skeleton className="mb-3 h-3 w-36" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-3 h-5 w-56" />
      </div>
      <div className="container-edge lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <Skeleton className="h-[340px] w-full rounded-[20px]" />
        <Skeleton className="hidden h-[260px] w-full rounded-lg lg:block" />
      </div>
    </div>
  );
}

