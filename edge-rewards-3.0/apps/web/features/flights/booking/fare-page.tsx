'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Armchair, BadgeCheck, Briefcase, CalendarSync, Check, Minus, Plane, Utensils } from 'lucide-react';
import { use, useEffect, useState } from 'react';
import { flights, isApiError } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Card, Coin, EmptyState, ErrorState, toast } from '@/components/ui';
import { SELECTED, apiPax, dayLabel, paxLabel, stepHref, type Pax } from '../lib';
import { FareRules, FareTable } from './fare-table';
import { BookingShell, BookingSkeleton, BookingSummary, Flights, PhoneBar, SectionTitle, fareStepLines, searchHrefFor } from './shell';

const ICON = { baggage: Briefcase, change: CalendarSync, cancel: Minus, seat: Armchair, meal: Utensils, priority: BadgeCheck } as const;

export function FarePage({ params }: { params: Promise<{ offer: string }> }) {
  const { offer: offerId } = use(params);
  const sp = useSearchParams();
  const router = useRouter();
  const draftId = sp.get('d');
  const draft = useApi(flights.getDraft, { params: { id: draftId ?? 'none' } }, { enabled: !!draftId, staleTime: 0 });
  const urlPax: Pax = { adults: Math.max(1, Number(sp.get('pax') ?? 1) || 1), children: Number(sp.get('chd') ?? 0) || 0, infants: Number(sp.get('inf') ?? 0) || 0 };
  const pax = draft.data?.pax ?? urlPax;
  const ret = draft.data ? (draft.data.returnOffer?.id ?? undefined) : (sp.get('ret') ?? undefined);
  const res = useApi(flights.offer, { params: { id: offerId }, query: { ...apiPax(pax), ret } }, { enabled: !draftId || !!draft.data });
  const [fare, setFare] = useState<flights.FareId | null>(null);
  useEffect(() => {
    if (fare || !res.data) return;
    const pre = draft.data?.fare.id ?? null;
    setFare(pre ?? res.data.fares.find((f) => !f.soldOut)?.id ?? 'flexi');
  }, [res.data, draft.data, fare]);

  const create = useApiMutation(flights.createDraft);
  const update = useApiMutation(flights.updateDraft, { invalidates: [flights.getDraft] });
  const busy = create.isPending || update.isPending;

  if (res.error || draft.error) {
    const e = res.error ?? draft.error;
    const gone = isApiError(e) && (e.status === 404 || e.status === 409 || e.status === 410);
    return (
      <div className="container-edge py-12">
        {gone ? <EmptyState icon={<Plane />} title={isApiError(e) && e.status === 409 ? 'This flight just sold out' : 'This flight is no longer available'} body={isApiError(e) ? e.message : undefined} action={<Button href="/travel">Search again</Button>} /> : <ErrorState error={e} onRetry={() => res.refetch()} />}
      </div>
    );
  }
  if (!res.data || !fare) return <BookingSkeleton step={0} />;

  const { offer, returnOffer, fares, rules } = res.data;
  const chosen = fares.find((f) => f.id === fare) ?? fares[0]!;
  const saver = fares.find((f) => f.id === 'saver')!;
  const from = offer.legs[0]!.from.city;
  const to = offer.legs[offer.legs.length - 1]!.to.city;

  const next = async () => {
    try {
      if (draftId && draft.data) {
        if (draft.data.fare.id !== fare) await update.mutateAsync({ params: { id: draftId }, body: { fareId: fare } });
        router.push(stepHref(offer.id, 'travellers', draftId), { transitionTypes: ['nav-forward'] } as never);
      } else {
        const d = await create.mutateAsync({ body: { offerId: offer.id, returnOfferId: returnOffer?.id, fareId: fare, pax } });
        router.push(stepHref(offer.id, 'travellers', d.id), { transitionTypes: ['nav-forward'] } as never);
      }
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not hold this fare. Try again.');
    }
  };

  const cta = (
    <Button full size="lg" loading={busy} disabled={chosen.soldOut} onClick={next} trailing={<ArrowRight className="size-5" />}>
      Continue with {chosen.name}
    </Button>
  );
  const summary = (
    <BookingSummary offer={offer} ret={returnOffer} fareName={chosen.name} lines={fareStepLines(chosen.total.points, chosen.name, pax, !!returnOffer)} note="Seats, meals and bags come next. Pay with points, card or both at the end." />
  );

  return (
    <BookingShell
      step={0}
      back={{ href: searchHrefFor(offer, returnOffer, pax), label: 'Flights' }}
      lead="Choose your "
      accent="fare"
      phoneTitle={`${offer.legs[0]!.from.code} → ${offer.legs[offer.legs.length - 1]!.to.code} · Fare`}
      sub={`${from} to ${to} · ${dayLabel(offer.departAt)}${returnOffer ? ` – ${dayLabel(returnOffer.departAt)}` : ''} · ${paxLabel(pax)}`}
      rail={
        <div className="space-y-4">
          {summary}
          {cta}
        </div>
      }
      bar={<PhoneBar total={chosen.total.points} note={`${chosen.name} · ${paxLabel(pax)}`} summary={summary} action={<Button size="lg" loading={busy} disabled={chosen.soldOut} onClick={next}>Continue</Button>} />}
    >
      <Flights offer={offer} ret={returnOffer} rules={rules} />

      <section>
        <SectionTitle title="Pick a fare" sub="Prices are per adult and include taxes. Children pay less." />
        <div className="md:hidden">
          <FareTable fares={fares} value={fare} onChange={setFare} />
        </div>
        <div role="radiogroup" aria-label="Fare" className="hidden gap-3 md:grid md:grid-cols-3 lg:gap-4">
          {fares.map((f) => (
            <FareCard key={f.id} fare={f} saver={saver} selected={f.id === fare} onSelect={() => setFare(f.id)} />
          ))}
        </div>
      </section>

      {saver.soldOut ? (
        <AhaTip>Saver just sold out on this flight. Flexi costs a little more and lets you change dates for free.</AhaTip>
      ) : (
        <AhaTip>Plans might move? Flexi lets you change the date for free — you only pay any fare difference.</AhaTip>
      )}

      <FareRules rules={rules} />
    </BookingShell>
  );
}

function FareCard({ fare, saver, selected, onSelect }: { fare: flights.FareOption; saver: flights.FareOption; selected: boolean; onSelect: () => void }) {
  const extra = fare.perAdult.points - saver.perAdult.points;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={fare.soldOut}
      onClick={onSelect}
      className={cn(
        'relative flex flex-col rounded-lg bg-surface p-4 text-left shadow-card ring-inset transition lg:p-5',
        selected ? SELECTED : 'ring-1 ring-line hover:ring-line-strong',
        fare.soldOut && 'cursor-not-allowed opacity-60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 t-h4 text-ink">
            {fare.name}
            {fare.popular && !fare.soldOut && <Badge tone="solid">Most popular</Badge>}
            {fare.soldOut && <Badge tone="neutral">Sold out</Badge>}
          </p>
          <p className="t-caption text-ink-3">{fare.tagline}</p>
        </div>
        <span className={cn('mt-1 grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-inset', selected ? 'ring-burgundy' : 'ring-line-strong')}>{selected && <span className="size-2.5 rounded-full bg-burgundy" />}</span>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[22px] font-bold text-ink">
        <Coin size={20} />
        <span className="t-num">{fmtNum(fare.perAdult.points)}</span>
        <span className="text-[13px] font-semibold text-ink-3">pts</span>
      </p>
      <p className="t-micro text-ink-3">{extra > 0 ? `+${fmtNum(extra)} pts per adult vs Saver` : 'Per adult · lowest fare'}</p>
      <ul className="mt-4 space-y-2 border-t border-line pt-4">
        {fare.benefits.map((b) => {
          const I = ICON[b.kind];
          return (
            <li key={b.kind} className={cn('flex items-start gap-2.5 t-body-s', b.included ? 'text-ink' : 'text-ink-3')}>
              {b.included ? <Check className="mt-0.5 size-4 shrink-0 text-burgundy" strokeWidth={3} /> : <I className="mt-0.5 size-4 shrink-0 text-ink-3" />}
              <span>{b.label}</span>
            </li>
          );
        })}
      </ul>
    </button>
  );
}
