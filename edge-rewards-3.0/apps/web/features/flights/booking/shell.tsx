'use client';

import { useSearchParams } from 'next/navigation';
import { ChevronUp, Plane, SearchX } from 'lucide-react';
import { ViewTransition, createContext, useContext, useState, type ReactNode } from 'react';
import { flights, isApiError } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { BrandLogo, Button, Card, Coin, EmptyState, ErrorState, PageHeader, Sheet, Skeleton, Stepper } from '@/components/ui';
import { Times } from '../results/flight-card';
import { FlightDetailsSheet } from '../results/details-sheet';
import { STEP_LABELS, dayLabel, localDay, paxLabel, resultsHref, type Pax } from '../lib';
import { spanLabel } from '../../trips/lib';
import { PageMotion } from '../page-motion';

/* ---------------- Draft from the URL ---------------- */

export function useDraft() {
  const d = useSearchParams().get('d');
  const q = useApi(flights.getDraft, { params: { id: d ?? 'none' } }, { enabled: !!d, staleTime: 0 });
  return { id: d, ...q };
}

/** Back to the results for this booking's search. */
export function searchHrefFor(o: flights.FlightOffer, ret: flights.FlightOffer | null, pax: Pax) {
  const s = { from: o.legs[0]!.from.code, to: o.legs[o.legs.length - 1]!.to.code, date: localDay(o.departAt), ret: ret ? localDay(ret.departAt) : null, pax, cabin: o.cabin };
  return resultsHref(s, ret ? `&out=${o.id}` : '');
}

/* ---------------- Layout ---------------- */

export function BookingShell({
  step,
  back,
  lead,
  accent,
  sub,
  phoneTitle,
  children,
  rail,
  bar,
}: {
  step: number;
  back: { href: string; label: string };
  lead: string;
  accent: string;
  sub?: ReactNode;
  phoneTitle?: string;
  children: ReactNode;
  rail?: ReactNode;
  bar?: ReactNode;
}) {
  return (
    <PageMotion>
      <PageHeader back={back} eyebrow="Travel EDGE · Flights" lead={lead} accent={accent} sub={sub} phoneTitle={phoneTitle ?? `${lead}${accent}`}>
        <Stepper steps={STEP_LABELS} current={step} className="mt-5 max-w-[720px] lg:mt-7" />
      </PageHeader>
      <div className={cn('container-edge lg:pb-16', bar ? 'pb-[132px]' : 'pb-12')}>
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-5 lg:space-y-6">{children}</div>
          {rail && <aside className="hidden lg:sticky lg:top-[136px] lg:block">{rail}</aside>}
        </div>
      </div>
      {bar}
    </PageMotion>
  );
}

/** Phone: total + one action pinned to the bottom. "Details" opens the price breakdown. */
export function PhoneBar({ total, note, action, summary }: { total: number; note: string; action: ReactNode; summary?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => summary && setOpen(true)} className="min-w-0 flex-1 text-left" aria-label="See price breakdown">
            <span className="flex items-center gap-1.5 text-[20px] font-bold text-ink">
              <Coin size={18} />
              <span className="t-num">{fmtNum(total)}</span>
              <span className="text-[13px] font-semibold text-ink-3">pts</span>
            </span>
            <span className="flex items-center gap-1 truncate t-caption text-ink-3">
              {note}
              {summary && (
                <span className="inline-flex items-center font-bold text-burgundy">
                  · Details <ChevronUp className="size-3.5" />
                </span>
              )}
            </span>
          </button>
          {action}
        </div>
      </div>
      {summary && (
        <Sheet open={open} onOpenChange={setOpen} title="Price breakdown" size="sm">
          <InSheet.Provider value={true}>{summary}</InSheet.Provider>
        </Sheet>
      )}
    </>
  );
}

/* ---------------- Price summary ---------------- */

export interface Line {
  key: string;
  label: string;
  sub?: string | null;
  points: number;
}

/** True inside the phone price-breakdown sheet: the summary drops its card frame (no card in a sheet). */
const InSheet = createContext(false);

export function PriceSummary({ title, sub, lines, total, cta, note, bare: bareProp }: { title?: string; sub?: string; lines: Line[]; total: number; cta?: ReactNode; note?: ReactNode; bare?: boolean }) {
  const inSheet = useContext(InSheet);
  const bare = bareProp || inSheet;
  const body = (
    <>
      {title && (
        <div className="mb-3">
          <p className="t-h4 text-ink">{title}</p>
          {sub && <p className="t-caption text-ink-3">{sub}</p>}
        </div>
      )}
      <dl>
        {lines.map((l) => (
          <div key={l.key} className="flex min-h-9 items-center justify-between gap-4">
            <dt className="min-w-0 truncate t-body-s text-ink-2">
              {l.label}
              {l.sub && <span className="text-ink-3"> · {l.sub}</span>}
            </dt>
            <dd className="t-num shrink-0 t-body-s font-semibold text-ink">{l.points ? `${fmtNum(l.points)} pts` : 'Free'}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-end justify-between gap-4 border-t border-line pt-4">
        <div>
          <p className="t-body-s font-bold text-ink">Total</p>
          <p className="t-micro text-ink-3">Worth {fmtINR(Math.round(total * 0.2))}</p>
        </div>
        <p className="flex items-center gap-1.5 text-[26px] font-bold leading-none text-ink">
          <Coin size={22} />
          <span className="t-num">{fmtNum(total)}</span>
          <span className="text-[14px] font-semibold text-ink-3">pts</span>
        </p>
      </div>
      {note && <div className="mt-3 t-caption text-ink-3">{note}</div>}
      {cta && <div className="mt-5">{cta}</div>}
    </>
  );
  if (bare) return <div>{body}</div>;
  return <Card className="p-5">{body}</Card>;
}

export const fareLineSub = (pax: Pax, _ret: boolean) => paxLabel(pax);

export const draftLines = (d: flights.FlightDraft, override?: Partial<Record<string, Line | null>>): Line[] => {
  const base: Line[] = d.lines.map((l) => ({ key: l.key, label: l.label, sub: l.key === 'fare' ? fareLineSub(d.pax, !!d.returnOffer) : l.key === 'fee' ? null : l.sub, points: l.price.points }));
  if (!override) return base;
  const keys = ['fare', 'taxes', 'seats', 'meals', 'baggage', 'insurance', 'fee'];
  const map = new Map(base.map((l) => [l.key, l] as const));
  for (const [k, v] of Object.entries(override)) {
    if (v === null || v === undefined) map.delete(k);
    else map.set(k, v);
  }
  return keys.map((k) => map.get(k)).filter(Boolean) as Line[];
};
export const linesTotal = (lines: Line[]) => lines.reduce((s, l) => s + l.points, 0);

/**
 * The one price rail for every booking step: same title, same sub, same line order.
 * Title "Mumbai → Goa · return", sub "Flexi fare · 24–27 Oct".
 */
export function BookingSummary({ offer, ret, fareName, lines, note, bare }: { offer: flights.FlightOffer; ret: flights.FlightOffer | null; fareName: string; lines: Line[]; note?: ReactNode; bare?: boolean }) {
  const from = offer.legs[0]!.from.city;
  const to = offer.legs[offer.legs.length - 1]!.to.city;
  const a = localDay(offer.departAt);
  const when = ret ? spanLabel(a, localDay(ret.departAt)) : dayLabel(a);
  return <PriceSummary title={`${from} → ${to}${ret ? ' · return' : ''}`} sub={`${fareName} fare · ${when}`} lines={lines} total={linesTotal(lines)} note={note} bare={bare} />;
}

/** Same split as the back end: taxes are 16% of the fare (rounded to 10). */
export function fareStepLines(total: number, fareName: string, pax: Pax, ret: boolean): Line[] {
  const taxes = Math.round((total * 0.16) / 10) * 10;
  return [
    { key: 'fare', label: `${fareName} fare`, sub: fareLineSub(pax, ret), points: total - taxes },
    { key: 'taxes', label: 'Taxes and airport fees', sub: null, points: taxes },
    { key: 'fee', label: 'Convenience fee', sub: null, points: 0 },
  ];
}

/* ---------------- Flight summary card ---------------- */

export function FlightSummary({ offer, label, morph = true, compact, onDetails }: { offer: flights.FlightOffer; label?: string; morph?: boolean; compact?: boolean; onDetails?: () => void }) {
  const card = (
    <Card className={cn('overflow-hidden', compact ? 'p-4' : 'p-4 lg:p-5')}>
      <div className="mb-3 flex items-center gap-3">
        <BrandLogo src={offer.airline.logo} name={offer.airline.name} size={compact ? 32 : 40} />
        <div className="min-w-0 flex-1">
          <p className="truncate t-body-s font-bold text-ink">
            {label && <span className="text-burgundy">{label} · </span>}
            {dayLabel(offer.departAt)}
          </p>
          <p className="truncate t-caption text-ink-3">
            {offer.airline.name} · {offer.legs.map((l) => l.flightNo).join(' + ')}
            <span className="max-sm:hidden"> · {offer.legs[0]!.aircraft}</span>
          </p>
        </div>
        {onDetails && (
          <button type="button" onClick={onDetails} className="-mr-3 inline-flex min-h-11 shrink-0 items-center rounded-md px-3 t-caption font-bold text-burgundy hover:bg-blush">
            Details
          </button>
        )}
      </div>
      <Times offer={offer} size={compact ? 'md' : 'lg'} />
    </Card>
  );
  if (!morph) return card;
  return (
    <ViewTransition name={`flight-${offer.id}`} share="morph" default="none">
      {card}
    </ViewTransition>
  );
}

/** Both directions with a details sheet. */
export function Flights({ offer, ret, morph = true, compact, rules }: { offer: flights.FlightOffer; ret: flights.FlightOffer | null; morph?: boolean; compact?: boolean; rules?: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<flights.FlightOffer | null>(null);
  return (
    <div className={cn('grid gap-3', ret && 'xl:grid-cols-2')}>
      <FlightSummary offer={offer} label={ret ? 'Onward' : undefined} morph={morph} compact={compact} onDetails={() => setOpen(offer)} />
      {ret && <FlightSummary offer={ret} label="Return" morph={morph} compact={compact} onDetails={() => setOpen(ret)} />}
      <FlightDetailsSheet offer={open} open={!!open} onOpenChange={(v) => !v && setOpen(null)} rules={rules} />
    </div>
  );
}

/* ---------------- States ---------------- */

export function BookingSkeleton({ step = 0 }: { step?: number }) {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-8">
        <Skeleton className="mb-3 h-3 w-40" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-3 h-4 w-72" />
        <Stepper steps={STEP_LABELS} current={step} className="mt-6 max-w-[720px] opacity-50" />
      </div>
      <div className="container-edge lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-4">
          <Skeleton className="h-[148px] w-full rounded-lg" />
          <Skeleton className="h-[260px] w-full rounded-lg" />
        </div>
        <Skeleton className="hidden h-[320px] w-full rounded-lg lg:block" />
      </div>
    </div>
  );
}

/** Missing / expired / already paid drafts. Returns null when the draft is usable. */
export function DraftProblem({ id, error, draft }: { id: string | null; error: unknown; draft?: flights.FlightDraft }) {
  if (!id || (isApiError(error) && (error.status === 404 || error.status === 410)))
    return (
      <div className="container-edge py-10">
        <EmptyState icon={<SearchX />} title="This booking has expired" body={isApiError(error) && error.status === 410 ? error.message : 'Flights are held for a short time. Search again to pick your flight — it only takes a moment.'} action={<Button href="/travel">Search flights</Button>} />
      </div>
    );
  if (error)
    return (
      <div className="container-edge py-10">
        <ErrorState error={error} onRetry={() => location.reload()} />
      </div>
    );
  if (draft?.status === 'paid' && draft.tripRef)
    return (
      <div className="container-edge py-10">
        <EmptyState
          icon={<Plane />}
          title="This booking is done"
          body={`You’ve already paid for this flight. PNR ${draft.tripRef}.`}
          action={
            <Button href={`/trips/${draft.tripRef}`} transitionTypes={['nav-forward']}>
              View your trip
            </Button>
          }
        />
      </div>
    );
  return null;
}

export const paxNote = (p: Pax) => `for ${paxLabel(p)}`;

export function SectionTitle({ title, sub, aside }: { title: string; sub?: ReactNode; aside?: ReactNode }) {
  return (
    <div className={cn('mb-3 flex justify-between gap-4', sub ? 'items-end' : 'items-center')}>
      <div className="min-w-0">
        <h2 className="t-h3 text-ink">{title}</h2>
        {sub && <p className="mt-0.5 t-body-s text-ink-2">{sub}</p>}
      </div>
      {aside}
    </div>
  );
}

