'use client';

import { useRouter } from 'next/navigation';
import { CalendarSync, ChevronLeft, ChevronRight, Plane } from 'lucide-react';
import { use, useEffect, useMemo, useState } from 'react';
import { flights, isApiError, trips, type Trip } from '@edge/api';
import { fmtINR, fmtNum, inrToPoints, isoDay } from '@edge/core';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { AhaTip, BrandLogo, Button, Card, EmptyState, ErrorState, KV, PageHeader, Segmented, Skeleton, toast } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { MonthGrid, commonValue, fareInfo } from '../flights/calendar';
import { Times } from '../flights/results/flight-card';
import { SELECTED, addDays, clock, compactPts, dayLabel, dur, stopsLabel } from '../flights/lib';
import { PageMotion } from '../flights/page-motion';
import { TripSkeleton } from './trip-page';

const monthFrom = (today: string, offset: number) => {
  const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

export function ChangePage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = use(params);
  const q = useApi(trips.getTrip, { params: { ref } }, { refetchOnMount: 'always', staleTime: 0 });
  if (q.error) return <div className="container-edge py-12"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>;
  if (!q.data) return <TripSkeleton />;
  const t = q.data;
  if (t.type !== 'flight' || !t.canChange || t.status.code === 'cancelled')
    return (
      <PageMotion>
        <PageHeader back={{ href: `/trips/${ref}`, label: t.title }} eyebrow="My trips" lead="Change your " accent="date" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState icon={<CalendarSync />} title="This booking can’t be changed online" body={t.type !== 'flight' ? 'Date changes for stays and experiences go through our travel desk.' : 'It may be cancelled or too close to departure.'} action={<Button href={`/help/contact?ref=${ref}`}>Contact the travel desk</Button>} />
          </Card>
        </div>
      </PageMotion>
    );
  return <ChangeView t={t} />;
}

function ChangeView({ t }: { t: Trip }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const desktop = useIsDesktop();
  const today = useClientValue(() => isoDay(new Date()));
  const [dir, setDir] = useState<'out' | 'ret'>('out');
  const [date, setDate] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    setDate(null);
    setPick(null);
  }, [dir]);
  useEffect(() => {
    setPick(null);
  }, [date]);

  const cal = useApi(flights.changeCalendar, { params: { ref: t.ref }, query: { dir, start: today ?? '2026-01-01', days: 90 } }, { enabled: !!today });
  const opts = useApi(flights.changeOptions, { params: { ref: t.ref }, query: { dir, date: date ?? '2026-01-01' } }, { enabled: !!date });
  const info = useMemo(() => (cal.data ? fareInfo(cal.data.days.map((d) => ({ date: d.date, points: d.toPay?.points ?? null })), (n) => (n === 0 ? 'Free' : compactPts(n)), '—', true) : undefined), [cal.data]);
  const usual = useMemo(() => (cal.data ? commonValue(cal.data.days.map((d) => ({ points: d.toPay?.points ?? null }))) : null), [cal.data]);
  const option = opts.data?.options.find((o) => o.offer.id === pick) ?? null;
  const [page, setPage] = useState(0);
  const currentMonth = cal.data?.current;
  useEffect(() => {
    if (!today || !currentMonth) return;
    const diff = (Number(currentMonth.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(currentMonth.slice(5, 7)) - Number(today.slice(5, 7));
    // Show the month of the booked flight in the right-hand grid (or the left when it's this month).
    setPage(Math.max(0, Math.min(1, diff - 1)));
  }, [today, currentMonth]);
  const onPickDay = (v: string) => {
    setDate(v);
    setTimeout(() => document.getElementById('options')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const toPay = option?.toPay.points ?? 0;

  const create = useApiMutation(flights.createChange);
  const confirm = useApiMutation(flights.confirmChange);
  const checkout = useCheckout({
    kind: 'flight',
    title: `Date change · ${t.title}`,
    totalPoints: Math.max(toPay, 1),
    prepare: async () => (await create.mutateAsync({ params: { ref: t.ref }, body: { dir, offerId: option!.offer.id } })).id,
  });

  if (cal.error) return <div className="container-edge py-12"><ErrorState error={cal.error} onRetry={() => cal.refetch()} /></div>;
  const c = cal.data;
  const d = t.details.type === 'flight' ? t.details : null;
  const current = d?.legs.find((l) => l.flightNo && c && l.from.code === c.from.code) ?? d?.legs[0];

  const free = async () => {
    if (!option) return;
    try {
      const ch = await create.mutateAsync({ params: { ref: t.ref }, body: { dir, offerId: option.offer.id } });
      await confirm.mutateAsync({ params: { id: ch.id } });
      await invalidate(trips.getTrip, trips.listTrips);
      router.push(`/trips/${t.ref}?changed=1`, { transitionTypes: ['nav-up'] } as never);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not change the date. Nothing has changed.');
    }
  };

  const feePer = c ? inrToPoints(c.changeFeeInr) : 0;
  const review = option && c && current && (
    <Card className="p-5">
      <p className="mb-2 t-h4 text-ink">Your change</p>
      <dl className="divide-y divide-line">
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="t-body-s text-ink-3">Now</dt>
          <dd className="t-body-s text-right text-ink-3 line-through">
            {current.flightNo} · {dayLabel(current.departAt)}, {clock(current.departAt)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="t-body-s font-bold text-burgundy">New</dt>
          <dd className="t-body-s text-right font-bold text-ink">
            {option.offer.legs.map((l) => l.flightNo).join(' + ')} · {dayLabel(option.offer.departAt)}, {clock(option.offer.departAt)}
          </dd>
        </div>
        <KV label="Fare difference" value={`${fmtNum(option.fareDiff.points)} pts`} className="py-2.5" />
        <KV label={`Change fee · ${c.fare}`} value={option.fee.points ? `${fmtNum(option.fee.points)} pts · ${fmtINR(option.fee.inr)}` : '0 pts'} className="py-2.5" />
        <KV strong label="To pay" value={`${fmtNum(toPay)} pts`} className="py-2.5" />
      </dl>
      <p className="mt-2 t-caption text-ink-3">Seats don’t carry over — you get a free seat at check-in. A lower fare isn’t refunded.</p>
      {toPay > 0 ? (
        <div className="mt-5 border-t border-line pt-5">
          <CheckoutPanel checkout={checkout} verb="Slide to change" bare />
        </div>
      ) : (
        <Button full size="lg" className="mt-4" loading={create.isPending || confirm.isPending} onClick={free}>
          Confirm new date
        </Button>
      )}
    </Card>
  );

  return (
    <PageMotion>
      <PageHeader
        back={{ href: `/trips/${t.ref}`, label: t.title }}
        eyebrow="My trips · Change date"
        lead="Move your "
        accent="flight"
        phoneTitle="Change date"
        sub={c ? `${c.airline.name} · ${c.from.city} → ${c.to.city} · now ${dayLabel(c.current)}` : t.title}
      />
      <div className={cn('container-edge lg:pb-16', option ? 'pb-[132px]' : 'pb-16')}>
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-5">
            {c?.hasReturn && <Segmented value={dir} onChange={setDir} options={[{ value: 'out', label: 'Onward flight' }, { value: 'ret', label: 'Return flight' }]} />}
            {c && (
              <AhaTip>
                {c.changeFeeInr ? `Your ${c.fare} fare has a change fee of ${fmtNum(feePer)} pts (${fmtINR(c.changeFeeInr)}) per traveller, plus any fare difference.` : `Date changes are free on ${c.fare}. You only pay a higher fare, if there is one.`} Changes stay on {c.airline.name}.
              </AhaTip>
            )}
            <Card className="p-4 lg:p-5">
              <div className="mb-1 flex items-center justify-between gap-4">
                <h2 className="t-h3 text-ink">Pick a new date</h2>
                <div className="flex items-center gap-4">
                  {info && Object.values(info).some((x) => x.low) && (
                    <span className="flex items-center gap-1.5 t-caption text-ink-3">
                      <span className="size-1.5 rounded-full bg-burgundy" /> Lowest
                    </span>
                  )}
                  {c && today && (
                    <span className="flex gap-2 max-md:hidden">
                      <button type="button" aria-label="Previous month" disabled={page <= 0} onClick={() => setPage((x) => x - 1)} className="tap-target grid size-9 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
                        <ChevronLeft className="size-5" />
                      </button>
                      <button type="button" aria-label="Next month" disabled={page >= 2} onClick={() => setPage((x) => x + 1)} className="tap-target grid size-9 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong disabled:opacity-30">
                        <ChevronRight className="size-5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
              <p className="t-caption text-ink-3">
                To pay per day, in points{c && c.travellers > 1 ? ` for ${c.travellers} travellers` : ''}
                {usual !== null && (usual === 0 ? ' · free unless shown' : ` · ${fmtNum(usual)} unless shown`)}
              </p>
              {c && today ? (
                <>
                  <div className="mt-5 grid grid-cols-2 gap-8 max-md:hidden">
                    {[page, page + 1].map((k) => (
                      <MonthGrid key={k} titleFirst from={monthFrom(today, k)} months={1} min={today} max={addDays(today, 89)} start={date} current={c.current} info={info} onPick={onPickDay} />
                    ))}
                  </div>
                  <MonthGrid className="md:hidden" from={today} months={3} min={today} max={addDays(today, 89)} start={date} current={c.current} info={info} onPick={onPickDay} stickyTop={56} />
                </>
              ) : (
                <Skeleton className="mt-4 h-[420px] w-full" />
              )}
            </Card>

            <section id="options" className="scroll-mt-[150px]">
              {date && (
                <>
                  <h2 className="mb-3 t-h3 text-ink">{c?.airline.name} flights on {dayLabel(date)}</h2>
                  {opts.isPending ? (
                    <div className="space-y-3">
                      {[0, 1, 2].map((i) => (
                        <Skeleton key={i} className="h-[112px] w-full rounded-lg" />
                      ))}
                    </div>
                  ) : !opts.data?.options.length ? (
                    <Card>
                      <EmptyState icon={<Plane />} title="No flights to move to" body="Every flight that day is full or leaves too close to your other flight. Try another date." />
                    </Card>
                  ) : (
                    <div className="space-y-3">
                      {opts.data.options.map((o) => {
                        const on = o.offer.id === pick;
                        return (
                          <button key={o.offer.id} type="button" aria-pressed={on} onClick={() => setPick(o.offer.id)} className={cn('w-full rounded-lg bg-surface p-4 text-left shadow-card ring-inset transition lg:p-5', on ? SELECTED : 'ring-1 ring-line hover:ring-line-strong')}>
                            <div className="mb-3 flex items-center gap-3">
                              <BrandLogo src={o.offer.airline.logo} name={o.offer.airline.name} size={32} />
                              <p className="min-w-0 flex-1 truncate t-body-s font-bold text-ink">
                                {o.offer.legs[0]!.flightNo}
                                {o.offer.legs.length > 1 && <span className="font-semibold text-ink-3"> +{o.offer.legs.length - 1}</span>}
                                <span className="font-normal text-ink-3 max-sm:hidden">
                                  {' '}
                                  · {dur(o.offer.durationMin)} · {stopsLabel(o.offer.stops)}
                                </span>
                              </p>
                              <span className={cn('shrink-0 t-body-s font-bold', o.toPay.points ? 'text-ink' : 'text-burgundy')}>{o.toPay.points ? `${fmtNum(o.toPay.points)} pts` : 'Free'}</span>
                            </div>
                            <Times offer={o.offer} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
            {!desktop && review}
          </div>
          <aside className="hidden lg:sticky lg:top-[136px] lg:block">
            {desktop && (review ?? (
              <Card className="p-5">
                <p className="t-h4 text-ink">Your change</p>
                <p className="mt-1 t-body-s text-ink-2">Pick a date, then a flight. You’ll see exactly what to pay before you confirm.</p>
              </Card>
            ))}
          </aside>
        </div>
      </div>
      {!desktop && option && toPay > 0 && <CheckoutBar checkout={checkout} verb="Slide to change" />}
      {!desktop && option && toPay === 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <Button full size="lg" loading={create.isPending || confirm.isPending} onClick={free}>
            Confirm new date · nothing to pay
          </Button>
        </div>
      )}
    </PageMotion>
  );
}
