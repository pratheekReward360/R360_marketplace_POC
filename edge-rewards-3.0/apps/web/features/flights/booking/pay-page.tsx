'use client';

import Link from 'next/link';
import { Armchair, Luggage, Mail, Phone, ShieldCheck, Utensils } from 'lucide-react';
import { use, type ReactNode } from 'react';
import type { flights } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useIsDesktop } from '@/lib/media';
import { AhaTip, Button, Card } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { stepHref } from '../lib';
import { BookingShell, BookingSkeleton, DraftProblem, Flights, BookingSummary, SectionTitle, draftLines, linesTotal, useDraft } from './shell';

export function PayPage({ params }: { params: Promise<{ offer: string }> }) {
  const { offer: offerId } = use(params);
  const draft = useDraft();
  const problem = DraftProblem({ id: draft.id, error: draft.error, draft: draft.data });
  if (problem) return problem;
  if (!draft.data) return <BookingSkeleton step={4} />;
  return <PayView offerId={offerId} d={draft.data} />;
}

function PayView({ offerId, d }: { offerId: string; d: flights.FlightDraft }) {
  const desktop = useIsDesktop();
  const from = d.offer.legs[0]!.from;
  const to = d.offer.legs[d.offer.legs.length - 1]!.to;
  const people = d.pax.adults + d.pax.children + d.pax.infants;
  const ready = d.travellers.length === people;
  const checkout = useCheckout({ kind: 'flight', title: `Flight · ${from.city} → ${to.city}`, totalPoints: d.total.points, prepare: () => d.id });

  const lines = draftLines(d);
  const legKeys = [...d.offer.legs.map((l, i) => ({ key: `out-${i}`, l })), ...(d.returnOffer?.legs ?? []).map((l, i) => ({ key: `ret-${i}`, l }))];
  const summary = <BookingSummary offer={d.offer} ret={d.returnOffer} fareName={d.fare.name} lines={lines} />;

  return (
    <BookingShell
      step={4}
      back={{ href: stepHref(offerId, 'addons', d.id), label: 'Add-ons' }}
      lead="Review and "
      accent="pay"
      sub="Check the details, then pay with points, your Axis card, or both."
      rail={
        <div className="space-y-4">
          {summary}
          {desktop && ready && (
            <Card className="p-5">
              <CheckoutPanel checkout={checkout} bare />
            </Card>
          )}
        </div>
      }
      bar={!desktop && ready ? <CheckoutBar checkout={checkout} /> : undefined}
    >
      <Flights offer={d.offer} ret={d.returnOffer} compact />

      <section>
        <SectionTitle title="Travellers" aside={<EditLink href={stepHref(offerId, 'travellers', d.id)} what="travellers" />} />
        {ready ? (
          <Card className="divide-y divide-line">
            {d.travellers.map((t) => {
              const seats = legKeys.map(({ key, l }) => ({ seat: d.seats.find((s) => s.leg === key && s.travellerKey === t.key)?.seat, l }));
              return (
                <div key={t.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 lg:px-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender text-[14px] font-bold text-burgundy">
                    {t.firstName[0]}
                    {t.lastName[0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate t-body font-bold text-ink">
                      {t.title} {t.firstName} {t.lastName}
                    </p>
                    <p className="t-body-s text-ink-3">{t.type === 'adult' ? 'Adult' : t.type === 'child' ? 'Child' : 'Infant · on lap'}</p>
                  </div>
                  {t.type !== 'infant' && (
                    <div className="flex flex-wrap gap-1.5 max-sm:w-full max-sm:pl-14">
                      {seats.map(({ seat, l }) => (
                        <span key={l.flightNo + l.departAt} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 t-caption font-semibold text-ink-2 ring-1 ring-inset ring-line">
                          <Armchair className="size-3.5 text-burgundy" />
                          {l.from.code}–{l.to.code} · {seat ?? 'at check-in'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
        ) : (
          <Card className="p-5">
            <p className="t-body text-ink">Add every traveller’s name before you pay.</p>
            <Button className="mt-3" href={stepHref(offerId, 'travellers', d.id)}>
              Add travellers
            </Button>
          </Card>
        )}
      </section>

      {(d.meals.length > 0 || d.baggage.length > 0 || d.insurance) && (
        <section>
          <SectionTitle title="Add-ons" aside={<EditLink href={stepHref(offerId, 'addons', d.id)} what="add-ons" />} />
          <Card className="divide-y divide-line">
            {d.meals.map((m) => (
              <Row key={m.leg + m.mealId} icon={<Utensils />} title={`${m.qty} × ${m.name}`} sub={legKeys.find((k) => k.key === m.leg)?.l.flightNo ?? ''} value={m.price.points ? `${fmtNum(m.price.points * m.qty)} pts` : 'Included'} />
            ))}
            {d.baggage.map((b) => (
              <Row key={b.dir} icon={<Luggage />} title={`${b.label} check-in baggage`} sub={b.dir === 'out' ? 'Onward' : 'Return'} value={`${fmtNum(b.price.points)} pts`} />
            ))}
            {d.insurance && <Row icon={<ShieldCheck />} title="Trip Secure insurance" sub={`${d.pax.adults + d.pax.children} travellers`} value={`${fmtNum(lines.find((l) => l.key === 'insurance')?.points ?? 0)} pts`} />}
          </Card>
        </section>
      )}

      <section>
        <SectionTitle title="Contact" aside={<EditLink href={stepHref(offerId, 'travellers', d.id)} what="contact" />} />
        <Card className="flex flex-wrap gap-x-6 gap-y-2 p-4 lg:p-5">
          <span className="flex items-center gap-2 t-body text-ink">
            <Phone className="size-4 text-burgundy" /> {d.contact.mobile}
          </span>
          <span className="flex items-center gap-2 t-body text-ink">
            <Mail className="size-4 text-burgundy" /> {d.contact.email}
          </span>
          {d.gst && <span className="t-body-s text-ink-3">GST {d.gst.number} · {d.gst.company}</span>}
        </Card>
      </section>

      <AhaTip>
        {d.fare.changeFeeInr === 0 ? `With ${d.fare.name}, you can change the date later for free — you only pay any fare difference.` : `Saver date changes cost ${fmtNum(d.fare.changeFeeInr * 5)} pts (₹${fmtNum(d.fare.changeFeeInr)}) per traveller, plus any fare difference. Cancelling keeps ₹${fmtNum(d.fare.cancelFeeInr)} per traveller.`}
      </AhaTip>

      {!desktop && ready && (
        <section className="space-y-4 lg:hidden">
          {summary}
          <Card className="p-4">
            <CheckoutPanel checkout={checkout} bare />
          </Card>
        </section>
      )}
    </BookingShell>
  );
}

/** Section "Edit" link with a full 44px tap area. */
function EditLink({ href, what }: { href: string; what: string }) {
  return (
    <Link href={href} aria-label={`Edit ${what}`} transitionTypes={['nav-back']} className="tap-target -my-2 -mr-2 inline-flex min-h-11 items-center rounded-md px-2 t-body-s font-bold text-burgundy hover:bg-blush">
      Edit
    </Link>
  );
}

function Row({ icon, title, sub, value }: { icon: ReactNode; title: string; sub: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5 lg:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy [&_svg]:size-[18px]">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate t-body-s font-bold text-ink">{title}</p>
        <p className="truncate t-caption text-ink-3">{sub}</p>
      </div>
      <span className="t-num shrink-0 t-body-s font-semibold text-ink">{value}</span>
    </div>
  );
}
