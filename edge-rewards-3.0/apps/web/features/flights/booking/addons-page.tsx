'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Luggage, ShieldCheck } from 'lucide-react';
import { use, useEffect, useMemo, useState } from 'react';
import { flights, isApiError } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Coin, QtyStepper, Switch, Tabs, toast } from '@/components/ui';
import { EDGE_FADE, SELECTED, stepHref } from '../lib';
import { BookingShell, BookingSkeleton, DraftProblem, PhoneBar, BookingSummary, SectionTitle, draftLines, linesTotal, paxNote, useDraft, type Line } from './shell';

type Meals = Record<string, Record<string, number>>;

export function AddonsPage({ params }: { params: Promise<{ offer: string }> }) {
  const { offer: offerId } = use(params);
  const router = useRouter();
  const draft = useDraft();
  const ad = useApi(flights.addons, { params: { id: draft.id ?? 'none' } }, { enabled: !!draft.id });
  const update = useApiMutation(flights.updateDraft, { invalidates: [flights.getDraft] });

  const [meals, setMeals] = useState<Meals | null>(null);
  const [bags, setBags] = useState<Record<'out' | 'ret', string | null>>({ out: null, ret: null });
  const [insurance, setInsurance] = useState(false);
  const [leg, setLeg] = useState<string | null>(null);

  useEffect(() => {
    if (!draft.data || !ad.data || meals) return;
    const m: Meals = {};
    for (const l of ad.data.meals) m[l.leg] = {};
    for (const x of draft.data.meals) if (m[x.leg]) m[x.leg]![x.mealId] = x.qty;
    setMeals(m);
    setBags({ out: draft.data.baggage.find((b) => b.dir === 'out')?.optionId ?? null, ret: draft.data.baggage.find((b) => b.dir === 'ret')?.optionId ?? null });
    setInsurance(draft.data.insurance);
    setLeg(ad.data.meals[0]?.leg ?? null);
  }, [draft.data, ad.data, meals]);

  const priceOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of ad.data?.meals ?? []) for (const o of l.options) m.set(`${l.leg}:${o.id}`, o.price.points);
    return m;
  }, [ad.data]);

  const problem = DraftProblem({ id: draft.id, error: draft.error ?? ad.error, draft: draft.data });
  if (problem) return problem;
  if (!draft.data || !ad.data || !meals || !leg) return <BookingSkeleton step={3} />;
  const d = draft.data;
  const a = ad.data;
  const paying = d.pax.adults + d.pax.children;

  const mealCount = Object.values(meals).reduce((n, m) => n + Object.values(m).reduce((x, y) => x + y, 0), 0);
  const mealPts = Object.entries(meals).reduce((s, [l, m]) => s + Object.entries(m).reduce((x, [id, q]) => x + (priceOf.get(`${l}:${id}`) ?? 0) * q, 0), 0);
  const bagSel = (['out', 'ret'] as const).flatMap((dir) => {
    const id = bags[dir];
    const o = id ? a.baggage.find((b) => b.dir === dir)?.options.find((x) => x.id === id) : null;
    return o ? [{ dir, id: o.id, label: o.label, points: o.price.points }] : [];
  });
  const lines = draftLines(d, {
    meals: mealCount ? ({ key: 'meals', label: 'Meals', sub: `${mealCount} ${mealCount === 1 ? 'meal' : 'meals'}`, points: mealPts } satisfies Line) : null,
    baggage: bagSel.length ? { key: 'baggage', label: 'Extra baggage', sub: bagSel.map((b) => b.label).join(', '), points: bagSel.reduce((s, b) => s + b.points, 0) } : null,
    insurance: insurance ? { key: 'insurance', label: a.insurance.title, sub: `${paying} ${paying === 1 ? 'traveller' : 'travellers'}`, points: a.insurance.total.points } : null,
  });
  const total = linesTotal(lines);

  const setQty = (l: string, id: string, q: number) => setMeals({ ...meals, [l]: { ...meals[l], [id]: q } });
  const legMeals = a.meals.find((m) => m.leg === leg)!;
  const used = Object.values(meals[leg] ?? {}).reduce((x, y) => x + y, 0);

  const next = async () => {
    try {
      await update.mutateAsync({
        params: { id: d.id },
        body: {
          meals: Object.entries(meals).flatMap(([l, m]) => Object.entries(m).filter(([, q]) => q > 0).map(([mealId, qty]) => ({ leg: l, mealId, qty }))),
          baggage: bagSel.map((b) => ({ dir: b.dir, optionId: b.id })),
          insurance,
        },
      });
      router.push(stepHref(offerId, 'pay', d.id), { transitionTypes: ['nav-forward'] } as never);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not save add-ons');
    }
  };

  const summary = <BookingSummary offer={d.offer} ret={d.returnOffer} fareName={d.fare.name} lines={lines} />;
  const cta = (
    <Button full size="lg" loading={update.isPending} onClick={next} trailing={<ArrowRight className="size-5" />}>
      Review and pay
    </Button>
  );

  return (
    <BookingShell
      step={3}
      back={{ href: stepHref(offerId, 'seats', d.id), label: 'Seats' }}
      lead="Meals, bags and "
      accent="cover"
      phoneTitle="Add-ons"
      sub="All optional. Adding them now costs less than at the airport."
      rail={
        <div className="space-y-4">
          {summary}
          {cta}
        </div>
      }
      bar={<PhoneBar total={total} note={paxNote(d.pax)} summary={summary} action={<Button size="lg" loading={update.isPending} onClick={next}>Continue</Button>} />}
    >
      <section>
        <SectionTitle title="Meals" sub={legMeals.included ? 'Included on this flight. Pick one each.' : 'Freshly made, served at your seat.'} aside={<span className="shrink-0 whitespace-nowrap t-caption font-semibold text-ink-3">{used}/{paying} picked</span>} />
        {a.meals.length > 1 && <Tabs className="mb-4" value={leg} onChange={setLeg} tabs={a.meals.map((m) => ({ value: m.leg, label: `${m.from} → ${m.to}`, count: Object.values(meals[m.leg] ?? {}).reduce((x, y) => x + y, 0) || undefined }))} />}
        <div className={cn('no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0', EDGE_FADE)}>
          {legMeals.options.map((m) => {
            const q = meals[leg]?.[m.id] ?? 0;
            return (
              <div key={m.id} className={cn('flex w-[64%] max-xs:w-[76%] shrink-0 snap-start flex-col overflow-hidden rounded-lg border bg-surface shadow-card transition sm:w-[44%] lg:w-auto', q ? `border-transparent ${SELECTED}` : 'border-line')}>
                <div className="relative aspect-[16/10] bg-[#E9E4EA]">
                  <Image src={m.image} alt={m.name} fill sizes="(min-width:1024px) 280px, 70vw" className="object-cover" />
                  <Badge tone="neutral" className="absolute left-2.5 top-2.5 bg-white/92 backdrop-blur">
                    {m.veg ? 'Veg' : 'Non-veg'}
                  </Badge>
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="t-body-s font-bold text-ink">{m.name}</p>
                  <p className="mt-0.5 line-clamp-2 t-caption text-ink-3">{m.desc}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    {m.price.points ? (
                      <span className="flex items-center gap-1 t-body-s font-bold text-ink">
                        <Coin size={15} /> <span className="t-num">{fmtNum(m.price.points)}</span>
                      </span>
                    ) : (
                      <span className="t-body-s font-bold text-burgundy">Included</span>
                    )}
                    <QtyStepper size="sm" value={q} min={0} max={q + Math.max(0, paying - used)} onChange={(v) => setQty(leg, m.id, v)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle title="Extra check-in baggage" sub={`Your ${d.fare.name} fare has ${d.fare.baggage.checkin} per traveller. Add more for the whole booking.`} />
        <Card className="divide-y divide-line">
          {a.baggage.map((b) => (
            <div key={b.dir} className="px-4 py-4 lg:px-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 t-body-s font-bold text-ink">
                  <Luggage className="size-4 text-burgundy" /> {b.label}
                </p>
                <p className="t-micro font-semibold text-ink-3">Price, pts</p>
              </div>
              <div role="radiogroup" aria-label={`Extra baggage, ${b.label}`} className="grid grid-cols-5 gap-2">
                <BagTile on={!bags[b.dir]} onClick={() => setBags({ ...bags, [b.dir]: null })} label="None" price={0} />
                {b.options.map((o) => (
                  <BagTile key={o.id} on={bags[b.dir] === o.id} onClick={() => setBags({ ...bags, [b.dir]: o.id })} label={o.label} price={o.price.points} />
                ))}
              </div>
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionTitle title="Travel insurance" />
        <Card className={cn('p-4 transition lg:p-5', insurance && `border-transparent ${SELECTED}`)}>
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
              <ShieldCheck className="size-[22px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-body font-bold text-ink">{a.insurance.title}</p>
              <p className="t-body-s text-ink-2">
                {fmtNum(a.insurance.perTraveller.points)} pts per traveller · {fmtNum(a.insurance.total.points)} pts for {paying}
              </p>
            </div>
            <Switch checked={insurance} onChange={setInsurance} label="Add Trip Secure" />
          </div>
          <ul className="mt-4 grid gap-2 border-t border-line pt-4 md:grid-cols-2">
            {a.insurance.covers.map((c) => (
              <li key={c} className="flex items-start gap-2 t-body-s text-ink-2">
                <Check className="mt-0.5 size-4 shrink-0 text-burgundy" strokeWidth={3} /> {c}
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </BookingShell>
  );
}

/** One extra-baggage option: equal tiles in one row, weight over price so the prices line up. */
function BagTile({ on, onClick, label, price }: { on: boolean; onClick: () => void; label: string; price: number }) {
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={`${label}${price ? `, ${fmtNum(price)} points` : ', no extra baggage'}`} onClick={onClick} className={cn('flex min-h-16 min-w-0 flex-col items-center justify-center rounded-md px-1 py-2 text-center ring-inset transition', on ? SELECTED : 'bg-white ring-1 ring-line hover:ring-line-strong')}>
      <span className="whitespace-nowrap t-body-s font-bold text-ink">{label}</span>
      <span className="t-num mt-0.5 t-micro text-ink-3">{price ? fmtNum(price) : '0'}</span>
    </button>
  );
}
