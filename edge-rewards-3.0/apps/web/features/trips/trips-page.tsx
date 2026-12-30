'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BedDouble, ChevronRight, Headset, Plane, Plus, Ticket } from 'lucide-react';
import { ViewTransition, useState, type ReactNode } from 'react';
import { trips, type Trip } from '@edge/api';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, BrandLogo, Button, Card, EmptyState, ErrorState, ListRow, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { airlineOf } from '../flights/lib';
import { PageMotion } from '../flights/page-motion';
import { tabOf, tripMeta, tripTone, tripWhen, type TripTab } from './lib';

const TYPE = { flight: { icon: Plane, label: 'Flight' }, hotel: { icon: BedDouble, label: 'Stay' }, experience: { icon: Ticket, label: 'Experience' } } as const;

export function TripsPage() {
  const q = useApi(trips.listTrips, undefined, { refetchOnMount: 'always' });
  const now = useClientValue(() => Date.now());
  const [tab, setTab] = useState<TripTab>('upcoming');
  const all = q.data ?? [];
  const by = (k: TripTab) => (now ? all.filter((t) => tabOf(t, now) === k) : []);
  const upcoming = by('upcoming').sort((a, b) => a.startAt.localeCompare(b.startAt));
  const lists: Record<TripTab, Trip[]> = {
    upcoming,
    past: by('past').sort((a, b) => b.startAt.localeCompare(a.startAt)),
    cancelled: by('cancelled').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
  const alert = upcoming.flatMap((t) => t.alerts.map((a) => ({ ...a, trip: t }))).sort((a, b) => b.at.localeCompare(a.at))[0];
  const list = lists[tab];

  return (
    <PageMotion>
      <PageHeader
        back={{ href: '/travel', label: 'Travel EDGE' }}
        eyebrow="Travel EDGE"
        lead="My "
        accent="trips"
        sub="Flights, stays and experiences you’ve booked with EDGE REWARDS."
        actions={
          <Button href="/travel" variant="secondary" transitionTypes={['nav-back']} leading={<Plus className="size-4" />}>
            Plan a trip
          </Button>
        }
        phoneActions={[{ icon: <Plus />, label: 'Plan a trip', href: '/travel' }]}
      />
      <div className="container-edge lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <div className="min-w-0">
            <Tabs
              className="mb-5"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'upcoming', label: 'Upcoming', count: q.data && now ? lists.upcoming.length : undefined },
                { value: 'past', label: 'Past', count: q.data && now ? lists.past.length : undefined },
                { value: 'cancelled', label: 'Cancelled', count: q.data && now ? lists.cancelled.length : undefined },
              ]}
            />
            {tab === 'upcoming' && alert && (
              <AhaTip className="mb-4" action={{ label: 'View', href: `/trips/${alert.trip.ref}` }}>
                {alert.text}
              </AhaTip>
            )}
            {q.error ? (
              <ErrorState error={q.error} onRetry={() => q.refetch()} />
            ) : !q.data || !now ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <TripCardSkeleton key={i} />
                ))}
              </div>
            ) : !list.length ? (
              <Card>
                <EmptyState
                  icon={tab === 'cancelled' ? <Ticket /> : <Plane />}
                  title={tab === 'upcoming' ? 'No trips coming up' : tab === 'past' ? 'No past trips yet' : 'Nothing cancelled'}
                  body={tab === 'upcoming' ? 'Your next getaway is a search away. Fly, stay and explore with your EDGE REWARD Points.' : tab === 'past' ? 'Trips you’ve taken will show here.' : 'Cancelled bookings and their refunds show here.'}
                  action={tab !== 'cancelled' ? <Button href="/travel">Plan a trip</Button> : undefined}
                />
              </Card>
            ) : (
              <div className="space-y-3">
                {list.map((t, i) => (
                  <motion.div key={t.ref} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
                    <TripCard t={t} now={now} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <aside className="mt-8 space-y-4 lg:sticky lg:top-[136px] lg:mt-0 lg:self-start">
            <Card className="divide-y divide-line overflow-hidden">
              <p className="px-4 pb-2 pt-4 t-h4 text-ink lg:px-5">Plan your next trip</p>
              <ListRow href="/travel" leading={<Tile icon={<Plane />} />} title="Flights" sub="Pay with points, card or both" chevron />
              <ListRow href="/travel/hotels" leading={<Tile icon={<BedDouble />} />} title="Hotels" sub="Zero convenience fee" chevron />
              <ListRow href="/travel/experiences" leading={<Tile icon={<Ticket />} />} title="Experiences" sub="Tours, tickets and dining" chevron />
            </Card>
            <Card className="overflow-hidden">
              <ListRow href="/help" leading={<Tile icon={<Headset />} />} title="Help with a booking" sub="Changes, refunds, special requests" chevron />
            </Card>
          </aside>
        </div>
      </div>
    </PageMotion>
  );
}

function Tile({ icon }: { icon: ReactNode }) {
  return <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy [&_svg]:size-5">{icon}</span>;
}

function TripCard({ t, now }: { t: Trip; now: number }) {
  const T = TYPE[t.type];
  const days = Math.ceil((Date.parse(t.startAt) - now) / 86400000);
  const upcoming = tabOf(t, now) === 'upcoming';
  const logo = t.details.type === 'flight' ? airlineOf(t.details.legs[0]!.flightNo) : null;
  return (
    <Link href={`/trips/${t.ref}`} transitionTypes={['nav-forward']} className="group flex overflow-hidden rounded-lg border border-line bg-surface shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised">
      <ViewTransition name={`trip-${t.ref}`} share="morph" default="none">
        <div className="relative w-[104px] max-xs:w-[84px] shrink-0 bg-[#E9E4EA] sm:w-[160px] lg:w-[200px]">
          <Image src={t.image} alt="" fill sizes="(min-width:1024px) 300px, 280px" className={cn('object-cover transition duration-500 group-hover:scale-[1.03]', t.status.code === 'cancelled' && 'grayscale')} />
        </div>
      </ViewTransition>
      <div className="flex min-w-0 flex-1 flex-col p-4 lg:p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex items-center gap-1.5 t-micro font-semibold uppercase tracking-[0.1em] text-ink-3">
            <T.icon className="size-3.5" /> {T.label}
          </span>
          <Badge tone={tripTone(t.status.code)} className="ml-auto">
            {t.status.label}
          </Badge>
        </div>
        <p className="mt-1.5 line-clamp-2 t-h4 text-ink">{t.title}</p>
        <p className="line-clamp-2 t-body-s text-ink-2 sm:line-clamp-1">{tripWhen(t)}</p>
        <div className="mt-auto flex items-center gap-2 pt-3">
          {logo && <BrandLogo src={logo.logo} name={logo.name} size={22} className={cn('!rounded-[6px]', t.status.code === 'cancelled' && 'opacity-70 grayscale')} />}
          <span className="min-w-0 flex-1 truncate t-caption text-ink-3">
            <span className="sm:hidden">{tripMeta(t).short}</span>
            <span className="max-sm:hidden">{tripMeta(t).long}</span>
          </span>
          {upcoming && days >= 0 && <span className="shrink-0 t-caption font-bold text-burgundy">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span>}
          <ChevronRight className="size-4 shrink-0 text-ink-3 max-sm:hidden" />
        </div>
      </div>
    </Link>
  );
}

function TripCardSkeleton() {
  return (
    <div className="flex overflow-hidden rounded-lg border border-line bg-white">
      <Skeleton className="h-[128px] w-[104px] shrink-0 rounded-none sm:w-[160px] lg:w-[200px]" />
      <div className="flex-1 space-y-2.5 p-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-3.5 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}
