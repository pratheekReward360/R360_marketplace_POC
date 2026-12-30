'use client';

import { Baby, BedDouble, CalendarDays, ChevronDown, ChevronRight, Clock, CreditCard, Footprints, IdCard, MapPin, PawPrint, Phone, Share2 } from 'lucide-react';
import { Accordion } from 'radix-ui';
import { use, useState, type ReactNode } from 'react';
import { hotels, isApiError } from '@edge/api';
import { useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, EmptyState, ErrorState, PageHeader, Rating, Skeleton } from '@/components/ui';
import { HeartIcon, PageTransition, SaveButton, ShareButton, Stars, shareLink, useSave } from './bits';
import { CityMap } from './city-map';
import { GalleryOverlay, HeroGallery } from './gallery';
import { AmenityIcon, FeatureIcon, LandmarkIcon } from './icons';
import { fmtStayDay, guestsLabel, nightsLabel, stayHref } from './lib';
import { ModifySheet } from './modify-sheet';
import { BookingPanel, PhoneBookBar, RoomList, pickRate } from './rooms';
import { useCachedCard, useHotel } from './use-hotel';

type Hotel = hotels.Hotel;

/** "350 m" → 0.35, "3.2 km" → 3.2, "4 km by kayak" → 4 */
const parseKm = (d: string) => {
  const m = d.match(/([\d.]+)\s*(m|km)\b/);
  return m ? (m[2] === 'km' ? Number(m[1]) : Number(m[1]) / 1000) : 99;
};

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h! + 11) % 12) + 1}:${String(m ?? 0).padStart(2, '0')} ${h! >= 12 ? 'PM' : 'AM'}`;
};

export function HotelDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const h = useHotel(id);
  const cached = useCachedCard(id);
  const { data: w } = useWallet();
  const [gallery, setGallery] = useState<number | null>(null);
  const [modify, setModify] = useState(false);
  const data = h.data;
  const saved = useSave(id, (data ?? cached)?.saved ?? false);

  if (h.error && !data) {
    if (isApiError(h.error) && h.error.status === 404)
      return (
        <PageTransition>
          <PageHeader back={{ href: '/travel/hotels', label: 'Hotels' }} eyebrow="Travel EDGE" lead="Find a " accent="stay" />
          <div className="container-edge">
            <EmptyState icon={<BedDouble />} title="We couldn’t find that hotel" body="It may have been removed. Browse other stays in the same city." action={<Button href="/travel/hotels">Browse stays</Button>} />
          </div>
        </PageTransition>
      );
    return (
      <PageTransition>
        <PageHeader back={{ href: '/travel/hotels', label: 'Hotels' }} eyebrow="Travel EDGE" lead="Hotel " accent="details" />
        <div className="container-edge">
          <ErrorState error={h.error} onRetry={() => h.refetch()} />
        </div>
      </PageTransition>
    );
  }

  const head = data ?? cached;
  const pick = data ? pickRate(data, h.p.rate) : null;
  const reserveHref = pick ? h.href(`/travel/hotels/${id}/book`, { room: pick.room.id, rate: pick.rate.id }) : null;
  const scrollTo = (el: string) => document.getElementById(el)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const resultsHref = head ? stayHref('/travel/hotels', { city: head.city.code, ...h.stay }) : '/travel/hotels';

  return (
    <PageTransition>
      <PageHeader
        back={{ href: resultsHref, label: head ? `Stays in ${head.city.name}` : 'Hotels' }}
        eyebrow={head ? `Travel EDGE · ${head.city.name}` : 'Travel EDGE'}
        lead={head ? `${head.name}, ` : undefined}
        accent={head?.area}
        phoneTitle={head ? head.name : 'Hotel'}
        sub={
          head ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 t-body-s">
              <Stars n={head.stars} />
              <span className="flex items-center gap-1.5">
                <Rating value={head.rating.score} />
                <span className="font-bold text-ink">{head.rating.label}</span>
                <button type="button" onClick={() => scrollTo('reviews')} className="tap-target text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-burgundy">
                  {head.rating.count.toLocaleString('en-IN')} reviews
                </button>
              </span>
              <button type="button" onClick={() => scrollTo('location')} className="tap-target flex items-center gap-1 text-ink-2 hover:text-burgundy">
                <MapPin className="size-4 text-ink-3" /> {head.distance}
              </button>
            </div>
          ) : (
            <Skeleton className="h-5 w-72" />
          )
        }
        actions={
          head ? (
            <>
              <SaveButton id={head.id} saved={head.saved} name={head.name} variant="outline" />
              <ShareButton title={`${head.name}, ${head.area}`} />
            </>
          ) : undefined
        }
        phoneActions={
          head
            ? [
                { icon: <HeartIcon on={saved.on} />, label: saved.on ? 'Remove from saved' : 'Save', onClick: saved.toggle },
                { icon: <Share2 />, label: 'Share', onClick: () => shareLink(`${head.name}, ${head.area}`) },
              ]
            : undefined
        }
      >
        <div className="mt-5 lg:mt-7">
          {head ? (
            <HeroGallery images={data?.gallery ?? head.images} name={`${head.name}, ${head.area}`} morphName={`hotel-${id}`} onOpen={setGallery} />
          ) : (
            <Skeleton className="-mx-4 aspect-[4/3] rounded-none sm:aspect-[16/9] lg:mx-0 lg:aspect-auto lg:h-[clamp(360px,34vw,468px)] lg:rounded-xl" />
          )}
        </div>
      </PageHeader>

      <div className="container-edge pb-32 lg:pb-16">
        {!data ? (
          <DetailBodySkeleton />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
            <div className="min-w-0">
              <Overview hotel={data} />

              <Block id="rooms" title="Choose your room" aside={<StayLine hotel={data} onEdit={() => setModify(true)} />}>
                <RoomList hotel={data} selected={pick?.rate.id ?? null} onSelect={(room, rate) => h.setP({ room: room.id, rate: rate.id })} onEditStay={() => setModify(true)} />
              </Block>

              <Amenities hotel={data} />
              <Location hotel={data} />
              <Reviews hotel={data} />
              <Policies hotel={data} />
            </div>

            <aside className="max-lg:hidden">
              <div className="sticky top-[136px] pt-10">
                <BookingPanel hotel={data} pick={pick} balance={w?.points ?? null} onEditStay={() => setModify(true)} reserveHref={reserveHref} onChangeRoom={() => scrollTo('rooms')} />
              </div>
            </aside>
          </div>
        )}
      </div>

      {data && <PhoneBookBar pick={pick} nights={data.stay.nights} reserveHref={reserveHref} onChangeRoom={() => scrollTo('rooms')} onEditStay={() => setModify(true)} />}
      {head && <GalleryOverlay open={gallery !== null} onOpenChange={(v) => !v && setGallery(null)} images={data?.gallery ?? head.images} start={gallery ?? 0} title={`${head.name}, ${head.area}`} />}
      {data && (
        <ModifySheet
          open={modify}
          onOpenChange={setModify}
          showCity={false}
          title="Change dates and guests"
          submitLabel="Update prices"
          initial={{ city: data.city.code, in: data.stay.checkIn, out: data.stay.checkOut, rooms: data.stay.rooms, guests: data.stay.guests }}
          onApply={(s) => {
            setModify(false);
            h.setP({ in: s.in, out: s.out, rooms: s.rooms, guests: s.guests, room: null, rate: null });
          }}
        />
      )}
    </PageTransition>
  );
}

/* ---------------- Sections ---------------- */

function Block({ id, title, aside, children, className }: { id?: string; title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-[72px] border-t border-line py-8 lg:scroll-mt-[136px] lg:py-10', className)}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="t-h3 text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function StayLine({ hotel, onEdit }: { hotel: Hotel; onEdit: () => void }) {
  const s = hotel.stay;
  return (
    <button type="button" onClick={onEdit} className="tap-target flex items-center gap-2 t-body-s text-ink-2 hover:text-burgundy lg:hidden">
      <CalendarDays className="size-4 text-burgundy" />
      {fmtStayDay(s.checkIn)} – {fmtStayDay(s.checkOut)} · {guestsLabel(s.rooms, s.guests)}
      <span className="font-bold text-burgundy">Change</span>
    </button>
  );
}

function Overview({ hotel }: { hotel: Hotel }) {
  const [more, setMore] = useState(false);
  return (
    <section className="pb-8 pt-2 lg:pb-10 lg:pt-10">
      <ul className="grid gap-4 sm:grid-cols-3 sm:gap-5">
        {hotel.features.map((f) => (
          <li key={f.title} className="flex gap-3.5 sm:flex-col sm:gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
              <FeatureIcon name={f.icon} />
            </span>
            <span>
              <span className="block t-body font-bold text-ink">{f.title}</span>
              <span className="mt-0.5 block t-body-s text-ink-2">{f.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-8 max-w-[680px]">
        <h2 className="t-h3 text-ink">About this stay</h2>
        <div className="relative mt-3">
          <p className={cn('t-body text-ink-2', !more && 'max-lg:max-h-[96px] max-lg:overflow-hidden')}>{hotel.description}</p>
          {!more && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-canvas to-transparent lg:hidden" />}
        </div>
        {!more && (
          <button type="button" onClick={() => setMore(true)} className="tap-target mt-1 t-body-s font-bold text-burgundy lg:hidden">
            Read more
          </button>
        )}
      </div>
    </section>
  );
}

function Amenities({ hotel }: { hotel: Hotel }) {
  const [all, setAll] = useState(false);
  const list = all ? hotel.facilities : hotel.facilities.slice(0, 6);
  return (
    <Block title="What this place offers">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-3 lg:gap-x-6">
        {list.map((f) => (
          <li key={f.id} className="flex min-w-0 items-center gap-3 t-body text-ink">
            <AmenityIcon id={f.id} className="size-5 shrink-0 text-ink-2" />
            <span className="truncate">{f.label}</span>
          </li>
        ))}
      </ul>
      {hotel.facilities.length > 6 && (
        <Button variant="secondary" className="mt-6" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${hotel.facilities.length} amenities`}
        </Button>
      )}
    </Block>
  );
}

/** Places under 1 km are a walk, not a map pin: they'd crowd the hotel pin, so they get a quiet line under the map. */
const WALK_KM = 1;
const walkLabel = (km: number) => (km < 0.1 ? 'right outside' : `${Math.max(1, Math.round((km * 1000) / 80))} min walk`);

function Location({ hotel }: { hotel: Hotel }) {
  const byDistance = [...hotel.location.landmarks].sort((a, b) => parseKm(a.distance) - parseKm(b.distance));
  const walk = byDistance.filter((l) => l.kind !== 'airport' && parseKm(l.distance) < WALK_KM);
  const away = byDistance.filter((l) => !walk.includes(l));
  // On the map: places a ride away, fitted when within 5 km (and the nearest two always, for context). Airports
  // stay in the list only.
  const ride = away.filter((l) => l.kind !== 'airport');
  const fitIds = new Set(ride.filter((l, i) => parseKm(l.distance) < 5 || i < 2).map((l) => l.name));
  const pins = [
    { id: 'hotel', x: hotel.map.x, y: hotel.map.y, kind: 'place' as const, label: hotel.name, icon: <BedDouble /> },
    ...ride.map((l) => ({
      id: l.name,
      x: l.map.x,
      y: l.map.y,
      kind: 'landmark' as const,
      label: l.name,
      icon: <LandmarkIcon kind={l.kind} />,
      fit: fitIds.has(l.name),
      title: `${l.name} · ${l.distance}`,
    })),
  ];
  return (
    <Block id="location" title="Where you’ll be">
      <p className="-mt-2 mb-4 flex items-start gap-2 t-body-s text-ink-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-burgundy" />
        {hotel.address}
      </p>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-8">
        <div>
          <div className="overflow-hidden rounded-xl border border-line">
            <CityMap city={hotel.city.code} label={`Map around ${hotel.name}`} pins={pins} minSpan={8} className="h-[340px] lg:h-[380px]" />
          </div>
          {walk.length > 0 && (
            <p className="mt-3 flex items-start gap-2.5 t-body-s">
              <Footprints className="mt-0.5 size-4 shrink-0 text-burgundy" aria-hidden />
              <span className="sr-only">Within walking distance:</span>
              <span className="flex flex-wrap gap-x-5 gap-y-1">
                {walk.map((l) => (
                  <span key={l.name} className="whitespace-nowrap">
                    <span className="text-ink">{l.name}</span>
                    <span className="t-num text-ink-3"> · {walkLabel(parseKm(l.distance))}</span>
                  </span>
                ))}
              </span>
            </p>
          )}
        </div>
        {away.length > 0 && (
          // One line per place, distances right-aligned so they read as a column.
          <ul className="content-start divide-y divide-line lg:-mt-2">
            {away.map((l) => (
              <li key={l.name} className="flex min-h-12 items-center gap-3 py-1.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-4">
                  <LandmarkIcon kind={l.kind} />
                </span>
                <span className="min-w-0 flex-1 truncate t-body-s text-ink">{l.name}</span>
                <span className="t-num shrink-0 t-body-s text-ink-2">{l.distance}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Block>
  );
}

function Reviews({ hotel }: { hotel: Hotel }) {
  const r = hotel.reviews;
  const dateFmt = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' });
  return (
    <Block id="reviews" title="What guests say">
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <div className="flex items-center gap-3">
            <span className="t-num grid h-14 min-w-14 place-items-center rounded-lg bg-burgundy px-2 text-[26px] font-bold text-white">{r.rating.score.toFixed(1)}</span>
            <span>
              <span className="block t-h4 text-ink">{r.rating.label}</span>
              <span className="block t-body-s text-ink-3">{r.rating.count.toLocaleString('en-IN')} verified reviews</span>
            </span>
          </div>
          <ul className="mt-5 space-y-3">
            {r.breakdown.map((b) => (
              <li key={b.label}>
                <div className="flex justify-between t-body-s">
                  <span className="text-ink-2">{b.label}</span>
                  <span className="t-num font-bold text-ink">{b.score.toFixed(1)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blush-strong">
                  <div className="h-full rounded-full bg-burgundy" style={{ width: `${(b.score / 5) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Card className="divide-y divide-line">
          {r.items.map((x) => (
            <article key={x.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender text-[14px] font-bold text-burgundy">{x.name.slice(0, 1)}</span>
                  <span>
                    <span className="block t-body-s font-bold text-ink">{x.name}</span>
                    <span className="block t-caption text-ink-3">
                      {x.from} · {x.trip} · {dateFmt.format(new Date(`${x.date}T12:00:00`))}
                    </span>
                  </span>
                </div>
                <Rating value={x.score} />
              </div>
              <p className="mt-3 t-body font-bold text-ink">{x.title}</p>
              <p className="mt-1 t-body-s text-ink-2">{x.body}</p>
            </article>
          ))}
        </Card>
      </div>
    </Block>
  );
}

const RULE_ICON: Record<Hotel['policies']['items'][number]['id'], ReactNode> = {
  times: <Clock />,
  id: <IdCard />,
  children: <Baby />,
  pets: <PawPrint />,
  payment: <CreditCard />,
};

function Policies({ hotel }: { hotel: Hotel }) {
  const p = hotel.policies;
  return (
    <Block title="Good to know">
      <div className="grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-3 p-4">
          <Clock className="size-5 shrink-0 text-burgundy" />
          <span>
            <span className="block t-caption text-ink-3">Check-in from</span>
            <span className="block t-body font-bold text-ink">{time12(p.checkIn)}</span>
          </span>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <Clock className="size-5 shrink-0 text-burgundy" />
          <span>
            <span className="block t-caption text-ink-3">Check-out by</span>
            <span className="block t-body font-bold text-ink">{time12(p.checkOut)}</span>
          </span>
        </Card>
      </div>
      {/* House rules: one row each (icon, rule, one-line answer); tap for the full rule. Contact is a call row. */}
      <Card className="mt-5 overflow-hidden">
        <style>{'@keyframes ht-acc-down{from{height:0}to{height:var(--radix-accordion-content-height)}}@keyframes ht-acc-up{from{height:var(--radix-accordion-content-height)}to{height:0}}'}</style>
        <Accordion.Root type="single" collapsible className="divide-y divide-line">
          {p.items
            .filter((it) => it.id !== 'times')
            .map((it) => {
              const row = (
                <>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-[18px]">{RULE_ICON[it.id]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block t-body-s font-bold text-ink">{it.title}</span>
                    <span className="block truncate t-body-s text-ink-2">{it.summary}</span>
                  </span>
                </>
              );
              return it.body ? (
                <Accordion.Item key={it.id} value={it.id}>
                  <Accordion.Header>
                    <Accordion.Trigger className="group flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-canvas/60 lg:px-5">
                      {row}
                      <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </Accordion.Trigger>
                  </Accordion.Header>
                  <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[ht-acc-up_200ms_ease-out] data-[state=open]:animate-[ht-acc-down_220ms_ease-out]">
                    <p className="pb-4 pl-[64px] pr-4 t-body-s text-ink-2 lg:pl-[68px] lg:pr-5">{it.body}</p>
                  </Accordion.Content>
                </Accordion.Item>
              ) : (
                <div key={it.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5 lg:px-5">
                  {row}
                </div>
              );
            })}
          <a href={`tel:${hotel.phone.replace(/\s/g, '')}`} className="group flex min-h-16 items-center gap-3 px-4 py-2.5 transition hover:bg-canvas/60 lg:px-5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-[18px]">
              <Phone />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block t-body-s font-bold text-ink">Call the hotel</span>
              <span className="t-num block t-body-s text-ink-2">{hotel.phone}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" />
          </a>
        </Accordion.Root>
      </Card>
      <p className="mt-4 t-caption text-ink-3">Prices shown for {nightsLabel(hotel.stay.nights)} include taxes. Zero convenience fee on Travel EDGE.</p>
    </Block>
  );
}

/* ---------------- Skeletons ---------------- */

function DetailBodySkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
      <div className="space-y-8 pt-6 lg:pt-10">
        <div className="grid gap-5 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="size-11 rounded-[14px]" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-[220px] w-full rounded-lg" />
        ))}
      </div>
      <div className="max-lg:hidden">
        <Skeleton className="mt-10 h-[420px] w-full rounded-lg" />
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-3 h-10 w-[min(520px,80%)]" />
        <Skeleton className="mt-3 h-5 w-72" />
        <Skeleton className="-mx-4 mt-6 aspect-[4/3] rounded-none sm:aspect-[16/9] lg:mx-0 lg:aspect-auto lg:h-[clamp(360px,34vw,468px)] lg:rounded-xl" />
      </div>
      <div className="container-edge">
        <DetailBodySkeleton />
      </div>
    </div>
  );
}
