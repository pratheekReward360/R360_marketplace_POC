'use client';

import { Check, ChevronLeft, ChevronRight, Clock, Flag, Languages, MapPin, Share2, Ticket, Users, X, Zap } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { use, useEffect, useRef, useState, type ReactNode } from 'react';
import { experiences, isApiError } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { Button, Card, EmptyState, ErrorState, PageHeader, QtyStepper, Rating, Skeleton } from '@/components/ui';
import { Amount, PageTransition, ShareButton, shareLink } from '@/features/hotels/bits';
import { CityMap } from '@/features/hotels/city-map';
import { GalleryOverlay, HeroGallery } from '@/features/hotels/gallery';
import { bookHref, fmtLongDay, formatTickets, parseTickets, pickParsers } from './lib';

type Exp = experiences.Experience;

const dow = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
const mon = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const monthLong = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const monthOf = (date?: string) => (date ? monthLong.format(dayOf(date)) : '');
const dayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};

/** Selection lives in the URL so back/forward and refresh keep it. Defaults: first open date, 2 adults. */
export function useSelection(e: Exp | undefined) {
  const [p, setP] = useQueryStates(pickParsers, { history: 'replace', scroll: false });
  const open = e?.availability.filter((d) => !d.closed && d.slots.some((s) => !s.soldOut)) ?? [];
  const day = e?.availability.find((d) => d.date === p.date) ?? open[0] ?? null;
  // No time picked yet → the first one with places left on that day.
  const slot = (p.slot ? day?.slots.find((s) => s.id === p.slot && !s.soldOut) : day?.slots.find((s) => !s.soldOut)) ?? null;
  const fromUrl = parseTickets(p.t);
  const qty: Record<string, number> = {};
  for (const t of e?.ticketTypes ?? []) qty[t.id] = p.t !== null ? (fromUrl[t.id] ?? 0) : t === e!.ticketTypes[0] ? Math.min(2, t.max) : 0;
  const count = Object.values(qty).reduce((s, n) => s + n, 0);
  const totalPoints = (e?.ticketTypes ?? []).reduce((s, t) => s + t.price.points * (qty[t.id] ?? 0), 0);
  const tooMany = slot?.left != null && count > slot.left;
  return {
    day,
    slot,
    qty,
    count,
    totalPoints,
    tooMany,
    ready: !!day && !!slot && count > 0 && !tooMany,
    setDay: (date: string) => setP({ date, slot: null }),
    setSlot: (id: string) => setP({ date: day?.date ?? null, slot: id }),
    setQty: (id: string, n: number) => setP({ t: formatTickets({ ...qty, [id]: n }) ?? '' }),
    href: e ? bookHref(`/travel/experiences/${e.id}/book`, { date: day?.date ?? null, slot: slot?.id ?? null, t: formatTickets(qty) }) : '#',
  };
}
export type Selection = ReturnType<typeof useSelection>;

export function ExperienceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: e, error, refetch } = useApi(experiences.getExperience, { params: { id } });
  const sel = useSelection(e);
  const desktop = useIsDesktop();
  const [gallery, setGallery] = useState<number | null>(null);

  if (error && !e)
    return (
      <PageTransition>
        <PageHeader back={{ href: '/travel/experiences', label: 'Experiences' }} eyebrow="Travel EDGE" lead="Experience " accent="not found" />
        <div className="container-edge">
          {isApiError(error) && error.status === 404 ? (
            <EmptyState icon={<Ticket />} title="We couldn’t find that experience" body="It may have ended. Browse what’s on now." action={<Button href="/travel/experiences">See experiences</Button>} />
          ) : (
            <ErrorState error={error} onRetry={() => refetch()} />
          )}
        </div>
      </PageTransition>
    );
  if (!e) return <ExperienceSkeleton />;

  const widget = <BookingWidget e={e} sel={sel} />;
  return (
    <PageTransition>
      <PageHeader
        back={{ href: `/travel/experiences?city=${e.city.code}`, label: `Things to do in ${e.city.name}` }}
        eyebrow={`${e.categoryLabel} · ${e.city.name}`}
        lead={e.headline.lead}
        accent={e.headline.accent}
        phoneTitle={e.shortTitle}
        sub={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 t-body-s">
            <span className="flex items-center gap-1.5">
              <Rating value={e.rating.score} />
              <span className="font-bold text-ink">{e.rating.label}</span>
              <span className="text-ink-3">{e.rating.count.toLocaleString('en-IN')} reviews</span>
            </span>
            <span className="flex items-center gap-1 text-ink-2">
              <Clock className="size-4 text-ink-3" /> {e.duration}
            </span>
            <span className="flex items-center gap-1 text-ink-2">
              <MapPin className="size-4 text-ink-3" /> {e.area}
            </span>
          </div>
        }
        actions={<ShareButton title={e.title} />}
        phoneActions={[{ icon: <Share2 />, label: 'Share', onClick: () => shareLink(e.title) }]}
      >
        <div className="mt-5 lg:mt-7">
          <HeroGallery images={e.gallery} name={e.title} morphName={`experience-${e.id}`} onOpen={setGallery} />
        </div>
      </PageHeader>

      <div className="container-edge pb-32 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
          <div className="min-w-0">
            <section className="pb-8 pt-2 lg:pb-10 lg:pt-10">
              {/* Phone: a divided list, label left and value right, so long values never make the rows drift. */}
              <ul className="divide-y divide-line sm:grid sm:grid-cols-3 sm:gap-x-4 sm:gap-y-4 sm:divide-y-0">
                <Fact icon={<Clock />} label="Duration" value={e.duration} />
                <Fact icon={<Users />} label="Group" value={e.facts.groupSize} />
                <Fact icon={<Languages />} label="Languages" value={e.facts.languages.join(', ')} />
                <Fact icon={<Ticket />} label="Who can go" value={e.facts.age} />
                <Fact icon={<Zap />} label="Confirmation" value={e.instant ? 'Instant' : 'Within 2 hours'} />
                <Fact icon={<Check />} label="Cancellation" value={e.freeCancellation ? 'Free up to 24 h before' : 'Non-refundable'} />
              </ul>
              <p className="mt-8 max-w-[680px] t-body-l text-ink">{e.summary}</p>
              <p className="mt-3 max-w-[680px] t-body text-ink-2">{e.about}</p>
            </section>

            {!desktop && (
              <section id="book" className="scroll-mt-[72px] border-t border-line py-8">
                <h2 className="mb-5 t-h3 text-ink">Pick a date and tickets</h2>
                {widget}
              </section>
            )}

            <Block title="What’s included">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="mb-2.5 t-eyebrow text-ink-3">Included</p>
                  <ul className="space-y-2.5">
                    {e.included.map((x) => (
                      <li key={x} className="flex items-start gap-2.5 t-body text-ink">
                        <Check className="mt-1 size-4 shrink-0 text-burgundy" strokeWidth={2.6} /> {x}
                      </li>
                    ))}
                  </ul>
                </div>
                {e.excluded.length > 0 && (
                  <div>
                    <p className="mb-2.5 t-eyebrow text-ink-3">Not included</p>
                    <ul className="space-y-2.5">
                      {e.excluded.map((x) => (
                        <li key={x} className="flex items-start gap-2.5 t-body text-ink-2">
                          <X className="mt-1 size-4 shrink-0 text-ink-3" /> {x}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Block>

            <Block title="Where you’ll meet">
              <p className="t-body font-bold text-ink">{e.meetingPoint.name}</p>
              <p className="t-body-s text-ink-2">{e.meetingPoint.address}</p>
              <div className="mt-4 overflow-hidden rounded-xl border border-line">
                <CityMap
                  city={e.city.code}
                  label={`Map showing ${e.meetingPoint.name}`}
                  pins={[{ id: 'meet', x: e.meetingPoint.map.x, y: e.meetingPoint.map.y, kind: 'place', label: 'Meet here', icon: <Flag /> }]}
                  minSpan={22}
                  className="h-[260px] lg:h-[320px]"
                />
              </div>
              <p className="mt-3 flex items-start gap-2 t-body-s text-ink-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-burgundy" /> {e.meetingPoint.note}
              </p>
            </Block>

            <Block title="Good to know">
              <ul className="space-y-2.5">
                {[...new Set([...e.important, e.cancellation])].map((x) => (
                  <li key={x} className="flex items-start gap-2.5 t-body text-ink-2">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-burgundy" /> {x}
                  </li>
                ))}
              </ul>
              <p className="mt-4 t-caption text-ink-3">Run by {e.provider}. Booked and paid on Travel EDGE.</p>
            </Block>

            <Block title="What guests say">
              <div className="mb-4 flex items-center gap-3">
                <span className="t-num grid h-12 min-w-12 place-items-center rounded-lg bg-burgundy px-2 text-[22px] font-bold text-white">{e.reviews.rating.score.toFixed(1)}</span>
                <span>
                  <span className="block t-h4 text-ink">{e.reviews.rating.label}</span>
                  <span className="block t-body-s text-ink-3">{e.reviews.rating.count.toLocaleString('en-IN')} reviews</span>
                </span>
              </div>
              <Card className="divide-y divide-line">
                {e.reviews.items.map((r) => (
                  <article key={r.id} className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <span>
                        <span className="block t-body-s font-bold text-ink">{r.name}</span>
                        <span className="block t-caption text-ink-3">
                          {r.from} · {r.trip}
                        </span>
                      </span>
                      <Rating value={r.score} />
                    </div>
                    <p className="mt-2.5 t-body font-bold text-ink">{r.title}</p>
                    <p className="mt-1 t-body-s text-ink-2">{r.body}</p>
                  </article>
                ))}
              </Card>
            </Block>
          </div>

          {desktop && (
            <aside>
              <div className="sticky top-[136px] pt-10">
                <Card className="p-5">
                  <p className="t-h4 text-ink">Pick a date and tickets</p>
                  <p className="mb-4 t-body-s text-ink-3">Prices per person, taxes included</p>
                  {widget}
                </Card>
              </div>
            </aside>
          )}
        </div>
      </div>

      {!desktop && <PhoneBar e={e} sel={sel} />}
      <GalleryOverlay open={gallery !== null} onOpenChange={(v) => !v && setGallery(null)} images={e.gallery} start={gallery ?? 0} title={e.title} />
    </PageTransition>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5 sm:min-h-0 sm:items-start sm:py-0">
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-blush text-burgundy [&_svg]:size-4 sm:size-10 sm:rounded-[12px] sm:[&_svg]:size-[18px]">{icon}</span>
      <span className="min-w-0 flex-1 sm:flex-initial">
        <span className="block t-body-s text-ink-2 sm:hidden">{label}</span>
        <span className="hidden t-caption text-ink-3 sm:block">{label}</span>
        <span className="hidden t-body-s font-bold text-ink sm:block">{value}</span>
      </span>
      <span className="max-w-[58%] text-right t-body-s font-bold text-ink sm:hidden">{value}</span>
    </li>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-8 lg:py-10">
      <h2 className="mb-5 t-h3 text-ink">{title}</h2>
      {children}
    </section>
  );
}

/* ---------------- Booking widget ---------------- */

/** 21 days, swipeable. Web: fades + arrows that page by 4 days. The picked day is scrolled into the middle. */
function DateStrip({ e, sel }: { e: Exp; sel: Selection }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: true });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    const el = ref.current;
    const btn = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && btn) el.scrollTo({ left: btn.offsetLeft - el.clientWidth / 2 + btn.offsetWidth / 2, behavior: 'smooth' });
    update();
  }, [sel.day?.date]);
  const page = (d: number) => ref.current?.scrollBy({ left: d * 68 * 4, behavior: 'smooth' });
  const mask = edge.l && edge.r ? 'lg:[mask-image:linear-gradient(to_right,transparent,#000_40px,#000_calc(100%-40px),transparent)]' : edge.r ? 'lg:[mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)]' : edge.l ? 'lg:[mask-image:linear-gradient(to_right,transparent,#000_40px)]' : '';
  return (
    <div>
      {/* Web: ‹ › live in the label row, clear of the date cards. */}
      <div className="flex h-8 items-center justify-between">
        {/* The month lives here, so every chip below reads the same way: weekday, date. */}
        <p className="t-eyebrow text-ink-3">
          Date <span className="text-ink-2">· {monthOf(sel.day?.date ?? e.availability[0]?.date)}</span>
        </p>
        <div className="hidden items-center gap-1.5 lg:flex">
          <button type="button" aria-label="Earlier dates" disabled={!edge.l} onClick={() => page(-1)} className="tap-target grid size-8 place-items-center rounded-full bg-white text-ink ring-1 ring-inset ring-line transition hover:text-burgundy hover:ring-line-strong disabled:text-ink-3/40 disabled:hover:ring-line">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Later dates" disabled={!edge.r} onClick={() => page(1)} className="tap-target grid size-8 place-items-center rounded-full bg-white text-ink ring-1 ring-inset ring-line transition hover:text-burgundy hover:ring-line-strong disabled:text-ink-3/40 disabled:hover:ring-line">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="relative mt-2">
      <div ref={ref} onScroll={update} className={cn('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]', mask)}>
        {e.availability.map((d, i) => {
          const dt = dayOf(d.date);
          const full = !d.closed && d.slots.every((s) => s.soldOut);
          const off = d.closed || full;
          const on = sel.day?.date === d.date;
          const firstOfMonth = i > 0 && dt.getDate() === 1;
          return (
            <button
              key={d.date}
              type="button"
              disabled={off}
              aria-pressed={on}
              aria-label={`${fmtLongDay(d.date)}${d.closed ? ', closed' : full ? ', fully booked' : ''}`}
              onClick={() => sel.setDay(d.date)}
              className={cn(
                'flex h-[76px] w-[60px] shrink-0 flex-col items-center justify-center rounded-lg ring-1 ring-inset transition',
                on ? 'bg-burgundy text-white ring-burgundy shadow-cta' : off ? 'bg-canvas text-ink-3 ring-line' : 'bg-white text-ink ring-line hover:ring-burgundy',
              )}
            >
              <span className={cn('t-micro font-semibold', on ? 'text-white/80' : 'text-ink-3')}>{dow.format(dt)}</span>
              <span className={cn('t-num text-[20px] font-bold leading-6', off && 'line-through decoration-1')}>{dt.getDate()}</span>
              <span className={cn('t-micro', on ? 'text-white/80' : 'text-ink-3')}>{d.closed ? 'Closed' : full ? 'Full' : firstOfMonth ? mon.format(dt) : '\u00a0'}</span>
            </button>
          );
        })}
      </div>
      </div>
    </div>
  );
}

export function BookingWidget({ e, sel }: { e: Exp; sel: Selection }) {
  return (
    <div>
      <DateStrip e={e} sel={sel} />

      {sel.day && (
        <>
          <p className="mt-5 t-eyebrow text-ink-3">Time on {fmtLongDay(sel.day.date)}</p>
          {/* Two slots fill the row; three or more go three across. */}
          <div className={cn('mt-2.5 grid gap-2', sel.day.slots.length <= 2 ? 'grid-cols-2' : 'grid-cols-3')}>
            {sel.day.slots.map((s) => {
              const on = sel.slot?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.soldOut}
                  aria-pressed={on}
                  onClick={() => sel.setSlot(s.id)}
                  className={cn('flex h-14 flex-col items-center justify-center rounded-md ring-1 ring-inset transition', on ? 'bg-blush/50 ring-2 ring-inset ring-burgundy' : s.soldOut ? 'bg-canvas ring-line' : 'bg-white ring-line hover:ring-burgundy')}
                >
                  <span className={cn('t-num t-body-s font-bold', s.soldOut ? 'text-ink-3 line-through' : 'text-ink')}>{s.label}</span>
                  <span className={cn('t-micro', s.soldOut ? 'text-ink-3' : s.left !== null ? 'font-semibold text-warning' : 'text-ink-3')}>{s.soldOut ? 'Sold out' : s.left !== null ? `${s.left} left` : 'Available'}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-5 t-eyebrow text-ink-3">Tickets</p>
      <ul className="mt-1 divide-y divide-line">
        {e.ticketTypes.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block t-body font-bold text-ink">{t.label}</span>
              {/* The price leads; who it's for follows. */}
              <span className="block t-body-s">
                <span className="t-num font-semibold text-ink">{fmtNum(t.price.points)} pts</span>
                <span className="text-ink-3"> · {t.sub}</span>
              </span>
            </span>
            <QtyStepper value={sel.qty[t.id] ?? 0} min={0} max={Math.min(t.max, sel.slot?.left ?? t.max)} onChange={(n) => sel.setQty(t.id, n)} size="md" />
          </li>
        ))}
      </ul>
      {sel.tooMany && <p className="t-caption font-semibold text-warning">Only {sel.slot!.left} places left at {sel.slot!.label}.</p>}

      <div className="mt-3 flex items-end justify-between gap-4 border-t border-line pt-4">
        <span>
          <span className="block t-caption text-ink-3">{sel.count ? `${sel.count} ${sel.count === 1 ? 'ticket' : 'tickets'}` : 'Add tickets'}</span>
          <Amount points={sel.totalPoints} />
        </span>
        <span className="t-caption text-ink-3">Worth {fmtINR(Math.round(sel.totalPoints * 0.2))}</span>
      </div>
      <div className="mt-4 max-lg:hidden">
        {sel.ready ? (
          <Button href={sel.href} transitionTypes={['nav-forward']} size="lg" full>
            Continue
          </Button>
        ) : (
          <Button size="lg" full disabled>
            {!sel.slot ? 'Pick a time' : sel.tooMany ? 'Too many tickets' : 'Add a ticket'}
          </Button>
        )}
      </div>
    </div>
  );
}

function PhoneBar({ e, sel }: { e: Exp; sel: Selection }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {sel.ready ? (
            <>
              <Amount points={sel.totalPoints} size="stat-s" />
              <p className="truncate t-caption text-ink-2">
                {fmtLongDay(sel.day!.date)} · {sel.slot!.label}
              </p>
            </>
          ) : (
            <>
              <p className="t-caption text-ink-3">from</p>
              <Amount points={e.from.points} size="stat-s" unit="pts / person" />
            </>
          )}
        </div>
        {sel.ready ? (
          <Button size="lg" href={sel.href} transitionTypes={['nav-forward']}>
            Continue
          </Button>
        ) : (
          <Button size="lg" onClick={() => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' })}>
            {sel.slot ? 'Add tickets' : 'Pick a time'}
          </Button>
        )}
      </div>
    </div>
  );
}

export function ExperienceSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-10 w-[min(560px,85%)]" />
        <Skeleton className="mt-3 h-5 w-72" />
        <Skeleton className="-mx-4 mt-6 aspect-[4/3] rounded-none sm:aspect-[16/9] lg:mx-0 lg:aspect-auto lg:h-[clamp(360px,34vw,468px)] lg:rounded-xl" />
      </div>
      <div className="container-edge lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
        <div className="space-y-4 pt-6">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
        </div>
        <Skeleton className="mt-10 h-[520px] w-full rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
