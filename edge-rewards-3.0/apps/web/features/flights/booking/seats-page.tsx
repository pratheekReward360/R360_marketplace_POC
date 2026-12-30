'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { use, useEffect, useMemo, useState } from 'react';
import { flights, isApiError } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Button, Card, Skeleton, Tabs, toast } from '@/components/ui';
import { EDGE_FADE, SELECTED, stepHref } from '../lib';
import { BookingShell, BookingSkeleton, DraftProblem, PhoneBar, BookingSummary, SectionTitle, draftLines, linesTotal, paxNote, useDraft, type Line } from './shell';
import { SeatLegend, SeatMap } from './seat-map';

type Picks = Record<string, Record<string, string>>; // leg → traveller key → seat

export function SeatsPage({ params }: { params: Promise<{ offer: string }> }) {
  const { offer: offerId } = use(params);
  const router = useRouter();
  const draft = useDraft();
  const map = useApi(flights.seatMap, { params: { id: draft.id ?? 'none' } }, { enabled: !!draft.id });
  const update = useApiMutation(flights.updateDraft, { invalidates: [flights.getDraft] });

  const [picks, setPicks] = useState<Picks | null>(null);
  const [leg, setLeg] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  const people = useMemo(() => (draft.data?.travellers ?? []).filter((t) => t.type !== 'infant'), [draft.data]);
  useEffect(() => {
    if (!draft.data || !map.data || picks) return;
    const p: Picks = {};
    for (const l of map.data.legs) p[l.key] = {};
    for (const s of draft.data.seats) if (p[s.leg]) p[s.leg]![s.travellerKey] = s.seat;
    setPicks(p);
    setLeg(map.data.legs[0]!.key);
    setActive(people[0]?.key ?? null);
  }, [draft.data, map.data, picks, people]);

  const seatIndex = useMemo(() => {
    const m = new Map<string, flights.Seat>();
    for (const l of map.data?.legs ?? []) for (const r of l.rows) for (const s of r.seats) if (s) m.set(`${l.key}:${s.id}`, s);
    return m;
  }, [map.data]);

  const incomplete = !!draft.data && draft.data.status === 'open' && draft.data.travellers.length < draft.data.pax.adults + draft.data.pax.children + draft.data.pax.infants;
  useEffect(() => {
    if (incomplete && draft.data) router.replace(stepHref(offerId, 'travellers', draft.data.id));
  }, [incomplete, draft.data, offerId, router]);

  const problem = DraftProblem({ id: draft.id, error: draft.error ?? map.error, draft: draft.data });
  if (problem) return problem;
  if (!draft.data || !map.data || !picks || !leg || incomplete) return <BookingSkeleton step={2} />;
  const d = draft.data;

  const legData = map.data.legs.find((l) => l.key === leg)!;
  const legPicks = picks[leg] ?? {};
  const nameOf = (k: string) => d.travellers.find((t) => t.key === k)!;
  const initialsOf = (k: string) => {
    const t = nameOf(k);
    return `${t.firstName[0] ?? ''}${t.lastName[0] ?? ''}`.toUpperCase();
  };

  const onPick = (seat: flights.Seat, row: flights.SeatMap['legs'][number]['rows'][number]) => {
    if (!active) return;
    const who = nameOf(active);
    if (row.exit && who.type === 'child') return toast('Exit-row seats are for adults only. Pick another seat for ' + who.firstName + '.');
    const holder = Object.entries(legPicks).find(([, v]) => v === seat.id)?.[0];
    const nextLeg = { ...legPicks };
    if (holder === active) {
      delete nextLeg[active];
    } else {
      if (holder) delete nextLeg[holder];
      nextLeg[active] = seat.id;
    }
    setPicks({ ...picks, [leg]: nextLeg });
    if (holder !== active) {
      const nextPerson = people.find((p) => p.key !== active && !nextLeg[p.key]);
      if (nextPerson) setActive(nextPerson.key);
    }
  };

  const seatPoints = Object.entries(picks).reduce((sum, [l, m]) => sum + Object.values(m).reduce((s, id) => s + (seatIndex.get(`${l}:${id}`)?.price?.points ?? 0), 0), 0);
  const seatCount = Object.values(picks).reduce((n, m) => n + Object.keys(m).length, 0);
  const lines = draftLines(d, { seats: seatCount ? ({ key: 'seats', label: 'Seats', sub: `${seatCount} ${seatCount === 1 ? 'seat' : 'seats'}`, points: seatPoints } satisfies Line) : null });
  const total = linesTotal(lines);
  const flat = Object.entries(picks).flatMap(([l, m]) => Object.entries(m).map(([travellerKey, seat]) => ({ leg: l, travellerKey, seat })));

  const next = async (skip = false) => {
    try {
      await update.mutateAsync({ params: { id: d.id }, body: { seats: skip ? [] : flat } });
      router.push(stepHref(offerId, 'addons', d.id), { transitionTypes: ['nav-forward'] } as never);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not save seats');
      if (isApiError(e) && e.code === 'seat_taken') map.refetch();
    }
  };

  const activeSeat = active ? legPicks[active] : undefined;
  const activeInfo = activeSeat ? seatIndex.get(`${leg}:${activeSeat}`) : undefined;
  const legIdx = map.data.legs.findIndex((l) => l.key === leg);
  const nextLegData = map.data.legs[legIdx + 1];
  const legDone = people.every((p) => legPicks[p.key]);

  const xl = legData.rows.flatMap((r) => r.seats.filter((x) => x && x.xl && x.status !== 'taken').map((x) => ({ row: r.number, exit: r.exit, pts: x!.price?.points ?? 0 }))).sort((a, b) => a.pts - b.pts)[0];
  const tip = xl
    ? `Row ${xl.row}${xl.exit ? ' is an exit row with' : ' has'} extra legroom${xl.pts ? ` — ${fmtNum(xl.pts)} pts a seat` : ', free on your fare'}.${xl.exit ? ' Exit rows are for adults only.' : ''}`
    : 'Middle seats towards the back are free. Or skip, and get a free seat at check-in.';
  const summary = <BookingSummary offer={d.offer} ret={d.returnOffer} fareName={d.fare.name} lines={lines} />;
  const cta = (
    <div className="space-y-2">
      <Button full size="lg" loading={update.isPending} onClick={() => next()} trailing={<ArrowRight className="size-5" />}>
        {seatCount ? 'Continue to add-ons' : 'Continue without seats'}
      </Button>
      {seatCount > 0 && (
        <Button full variant="ghost" size="md" onClick={() => next(true)}>
          Skip — seats at check-in
        </Button>
      )}
    </div>
  );

  return (
    <BookingShell
      step={2}
      back={{ href: stepHref(offerId, 'travellers', d.id), label: 'Travellers' }}
      lead="Pick your "
      accent="seats"
      sub={map.data.legs[0]!.note ?? 'Pick seats now, or get a free seat at check-in.'}
      rail={
        <div className="space-y-4">
          {summary}
          {cta}
        </div>
      }
      bar={<PhoneBar total={total} note={paxNote(d.pax)} summary={summary} action={seatCount ? <Button size="lg" loading={update.isPending} onClick={() => next()}>Continue</Button> : <Button size="lg" variant="secondary" loading={update.isPending} onClick={() => next()}>Skip seats</Button>} />}
    >
      {map.data.legs.length > 1 && (
        <Tabs
          value={leg}
          onChange={(v) => (setLeg(v), setActive(people.find((p) => !picks[v]?.[p.key])?.key ?? people[0]?.key ?? null))}
          tabs={map.data.legs.map((l) => ({ value: l.key, label: `${l.from} → ${l.to}`, count: Object.keys(picks[l.key] ?? {}).length || undefined }))}
        />
      )}

      <section>
        <SectionTitle title={`${legData.from} → ${legData.to}`} sub={`${legData.airline.name} ${legData.flightNo} · ${legData.aircraft}`} />
        <AhaTip className="mb-4">{tip}</AhaTip>
        <Card className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
          <div className="border-line p-4 lg:border-r lg:p-5">
            <div className="lg:sticky lg:top-[152px]">
            <p className="mb-3 t-eyebrow text-ink-3 max-lg:hidden">Who sits where</p>
            <div className={cn('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0', EDGE_FADE)}>
              {people.map((p) => {
                const on = p.key === active;
                const seat = legPicks[p.key];
                const pts = seat ? seatIndex.get(`${leg}:${seat}`)?.price?.points : undefined;
                return (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setActive(p.key)}
                    className={cn('flex shrink-0 items-center gap-2.5 rounded-lg py-2 pl-2 pr-3.5 text-left ring-inset transition lg:w-full', on ? SELECTED : 'bg-white ring-1 ring-line hover:ring-line-strong')}
                  >
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-bold', seat ? 'bg-burgundy text-white' : 'bg-lavender text-burgundy')}>{seat ?? initialsOf(p.key)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate t-body-s font-bold text-ink">{p.firstName}</span>
                      <span className="block t-micro text-ink-3">{seat ? (pts ? `${fmtNum(pts)} pts` : 'Free seat') : on ? 'Tap a seat' : 'No seat yet'}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 t-caption text-ink-3" aria-live="polite">
              {activeInfo && active
                ? `${nameOf(active).firstName} is in ${activeSeat} · ${activeInfo.kind}${activeInfo.xl ? ', extra legroom' : ''} · ${activeInfo.price ? `${fmtNum(activeInfo.price.points)} pts` : 'free'}. Tap it again to remove.`
                : legDone && nextLegData
                  ? `All set on this flight. ${nextLegData.from} → ${nextLegData.to} is next.`
                  : active
                    ? `Tap a seat for ${nameOf(active).firstName}.`
                    : ''}
            </p>
            <div className="mt-5 border-t border-line pt-5 max-lg:hidden">
              <SeatLegend leg={legData} vertical />
            </div>
            </div>
          </div>
          <div className="border-t border-line p-4 lg:border-t-0 lg:p-6">
            <div className="lg:hidden">
              <SeatLegend leg={legData} />
            </div>
            <div className="no-scrollbar -mx-4 mt-5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:mt-0 lg:px-0">
              <SeatMap leg={legData} picks={legPicks} activeKey={active} initialsOf={initialsOf} onPick={onPick} />
            </div>
            {legDone && nextLegData && (
              <div className="mt-5 flex justify-center">
                <Button variant="secondary" onClick={() => (setLeg(nextLegData.key), setActive(people.find((p) => !picks[nextLegData.key]?.[p.key])?.key ?? people[0]?.key ?? null), window.scrollTo({ top: 0, behavior: 'smooth' }))} trailing={<Check className="size-4" />}>
                  Next flight: {nextLegData.from} → {nextLegData.to}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </section>
      {map.isFetching && <Skeleton className="h-1 w-full" />}
    </BookingShell>
  );
}
