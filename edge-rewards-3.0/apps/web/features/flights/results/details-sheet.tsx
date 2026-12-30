'use client';

import { Armchair, Briefcase, Clock3, Luggage, RefreshCcw, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { flights } from '@edge/api';
import { BrandLogo, Sheet } from '@/components/ui';
import { clock, dayLabel, dur, stopsLabel } from '../lib';

/** Legs, layovers, baggage and the fare rules for one flight. */
export function FlightDetailsSheet({ offer, open, onOpenChange, footer, rules }: { offer: flights.FlightOffer | null; open: boolean; onOpenChange: (v: boolean) => void; footer?: ReactNode; rules?: { title: string; body: string }[] }) {
  return (
    <Sheet
      open={open && !!offer}
      onOpenChange={onOpenChange}
      size="md"
      title={offer ? `${offer.legs[0]!.from.city} to ${offer.legs[offer.legs.length - 1]!.to.city}` : 'Flight details'}
      description={offer ? `${dayLabel(offer.departAt)} · ${dur(offer.durationMin)} · ${stopsLabel(offer.stops)}` : undefined}
      footer={footer}
    >
      {offer && <FlightDetails offer={offer} rules={rules} />}
    </Sheet>
  );
}

export function FlightDetails({ offer, rules }: { offer: flights.FlightOffer; rules?: { title: string; body: string }[] }) {
  return (
    <div>
      <ol className="relative">
        {offer.legs.map((l, i) => (
          <li key={l.flightNo + i}>
            {i > 0 && (
              <div className="my-3 flex items-center gap-2.5 rounded-md bg-lavender px-3.5 py-2.5 t-body-s text-ink">
                <Clock3 className="size-4 shrink-0 text-burgundy" />
                <span>
                  <b>{dur(offer.layovers[i - 1]!.durationMin)}</b> layover in {offer.layovers[i - 1]!.city}
                  {l.from.terminal && offer.legs[i - 1]!.to.terminal && l.from.terminal !== offer.legs[i - 1]!.to.terminal ? ` · change from ${offer.legs[i - 1]!.to.terminal} to ${l.from.terminal}` : ''}
                </span>
              </div>
            )}
            <div className="grid grid-cols-[56px_20px_1fr] gap-x-3">
              <p className="pt-0.5 text-right t-num t-body font-bold text-ink">{clock(l.departAt)}</p>
              <span className="relative flex justify-center pt-2">
                <span className="z-10 size-2.5 rounded-full bg-burgundy" />
                <span className="absolute bottom-0 top-3 w-0.5 bg-line-strong" />
              </span>
              <div className="pb-4">
                <p className="t-body font-bold text-ink">
                  {l.from.city} <span className="font-semibold text-ink-3">{l.from.code}</span>
                </p>
                <p className="t-caption text-ink-3">
                  {l.from.airport}
                  {l.from.terminal ? ` · Terminal ${l.from.terminal}` : ''}
                </p>
                <div className="mt-3 flex items-center gap-2.5 rounded-md bg-white py-1 t-body-s text-ink-2">
                  <BrandLogo src={l.airline.logo} name={l.airline.name} size={28} />
                  <span className="min-w-0">
                    <span className="font-bold text-ink">{l.airline.name}</span> · {l.flightNo}
                    <span className="block t-caption text-ink-3">
                      {l.aircraft} · {dur(l.durationMin)}
                    </span>
                  </span>
                </div>
              </div>
              <p className="text-right t-num t-body font-bold text-ink">{clock(l.arriveAt)}</p>
              <span className="flex justify-center pt-1.5">
                <span className="size-2.5 rounded-full bg-white ring-2 ring-burgundy" />
              </span>
              <div>
                <p className="t-body font-bold text-ink">
                  {l.to.city} <span className="font-semibold text-ink-3">{l.to.code}</span>
                </p>
                <p className="t-caption text-ink-3">
                  {l.to.airport}
                  {l.to.terminal ? ` · Terminal ${l.to.terminal}` : ''}
                  {l.arriveAt.slice(0, 10) !== l.departAt.slice(0, 10) ? ` · arrives ${dayLabel(l.arriveAt)}` : ''}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <h4 className="mb-1 mt-6 t-eyebrow text-ink-3">Baggage</h4>
      <ul className="divide-y divide-line">
        <Row icon={<Briefcase />} title={`Cabin bag · ${offer.baggage.cabin}`} sub="One piece, 115 cm in total" />
        <Row icon={<Luggage />} title={`Check-in · ${offer.baggage.checkin}`} sub={offer.baggage.checkin === '15 kg' ? 'Per traveller · 25 kg on Flexi Plus' : offer.baggage.checkin === '30 kg' ? 'Per traveller · 35 kg on Flexi Plus' : 'Per traveller'} />
      </ul>

      <h4 className="mb-1 mt-6 t-eyebrow text-ink-3">Fare rules</h4>
      {rules ? (
        <ul className="divide-y divide-line">
          {rules.map((r) => (
            <li key={r.title} className="py-3">
              <p className="t-body-s font-bold text-ink">{r.title}</p>
              <p className="mt-0.5 t-body-s text-ink-2">{r.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-line">
          <Row icon={<XCircle />} title="Cancellation · ₹1,500 per traveller" sub="Up to 4 hours before departure. The rest comes back the way you paid." />
          <Row icon={<RefreshCcw />} title="Date change · free on Flexi" sub="Saver: ₹2,250 (11,250 pts) per traveller, plus any fare difference." />
          <Row icon={<Armchair />} title="Seats · free on Flexi" sub="Saver: from 1,250 pts. You pick seats after travellers." />
        </ul>
      )}
    </div>
  );
}

function Row({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 text-burgundy [&_svg]:size-5">{icon}</span>
      <span className="min-w-0">
        <span className="block t-body-s font-bold text-ink">{title}</span>
        <span className="block t-caption text-ink-3">{sub}</span>
      </span>
    </li>
  );
}
