'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Clock, Ticket, X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { ViewTransition } from 'react';
import { experiences, type EndpointOutput } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Chip, ChipRow, EmptyState, ErrorState, PageHeader, Rating, Skeleton, Tabs } from '@/components/ui';
import { Amount, Included, PageTransition } from '@/features/hotels/bits';
import { cityName } from '@/features/hotels/lib';
import { CAT_ICON, listParsers, type Cat } from './lib';

type Card = experiences.ExperienceCard;
type ListOut = EndpointOutput<typeof experiences.list>;

export function ExperiencesList() {
  const [p, setP] = useQueryStates(listParsers, { history: 'replace', scroll: false });
  const city = p.city?.toUpperCase() ?? null;
  const { data, error, refetch, isFetching } = useApi(experiences.list, { query: { city: city ?? undefined, category: p.cat ?? undefined, maxPoints: p.max ?? undefined } }, { placeholderData: (prev) => prev });
  const name = city ? (data?.cities.find((c) => c.code === city)?.name ?? cityName(city)) : null;

  return (
    <PageTransition>
      <PageHeader
        back={{ href: '/travel', label: 'Travel' }}
        eyebrow="Travel EDGE"
        lead={name ? 'Things to do in ' : 'Experiences '}
        accent={name ?? 'worth the trip'}
        phoneTitle={name ? `Things to do in ${name}` : 'Experiences'}
        sub="Tours, food trails, adventures and shows. Pay with points, card or both."
        band
      >
        <ChipRow className="mt-5">
          <Chip selected={!city} onClick={() => setP({ city: null })}>
            All cities
          </Chip>
          {(data?.cities ?? []).map((c) => (
            <Chip key={c.code} selected={city === c.code} count={c.count} onClick={() => setP({ city: c.code })}>
              {c.name}
            </Chip>
          ))}
          {!data && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />)}
        </ChipRow>
      </PageHeader>

      <div className="container-edge pb-tabbar lg:pb-16 lg:pt-6">
        <Tabs
          className="-mx-4 mb-5 px-4 lg:mx-0 lg:px-0"
          value={p.cat ?? 'all'}
          onChange={(v) => setP({ cat: v === 'all' ? null : (v as Cat) })}
          tabs={[
            { value: 'all', label: 'All', icon: <CAT_ICON.all className="size-4" />, count: data ? data.categories.reduce((s, c) => s + c.count, 0) : undefined },
            ...(data?.categories ?? []).filter((c) => c.count > 0 || c.value === p.cat).map((c) => {
              const I = CAT_ICON[c.value];
              return { value: c.value, label: c.label, icon: <I className="size-4" />, count: c.count };
            }),
          ]}
        />
        {p.max && (
          <div className="mb-4 flex items-center gap-2">
            <Chip selected onClick={() => setP({ max: null })} icon={<X className="size-4" />}>
              Up to {fmtNum(p.max)} pts per person
            </Chip>
          </div>
        )}
        <Body data={data} error={error} refetch={refetch} fetching={isFetching} onAll={() => setP({ cat: null, max: null })} onAllCities={() => setP({ city: null })} name={name} cat={p.cat} />
      </div>
    </PageTransition>
  );
}

function Body({ data, error, refetch, fetching, onAll, onAllCities, name, cat }: { data: ListOut | undefined; error: unknown; refetch: () => void; fetching: boolean; onAll: () => void; onAllCities: () => void; name: string | null; cat: Cat | null }) {
  if (error && !data) return <ErrorState error={error} onRetry={refetch} />;
  if (!data) return <GridSkeleton />;
  if (!data.items.length) {
    const label = data.categories.find((c) => c.value === cat)?.label.toLowerCase();
    return (
      <EmptyState
        icon={<Ticket />}
        title={`No ${label ?? 'experiences'} ${name ? `in ${name} ` : ''}yet`}
        body="We add new experiences every month. Try another category or city."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {cat && <Button onClick={onAll}>Show all categories</Button>}
            {name && (
              <Button variant="secondary" onClick={onAllCities}>
                All cities
              </Button>
            )}
          </div>
        }
      />
    );
  }
  return (
    <div className={cn('transition-opacity', fetching && 'opacity-60')}>
      {data.tip && (
        <AhaTip className="mb-5" action={data.tip.href && data.tip.label ? { label: data.tip.label, href: data.tip.href } : undefined}>
          {data.tip.text}
        </AhaTip>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {data.items.map((e, i) => (
          <ExperienceCard key={e.id} e={e} priority={i < 3} />
        ))}
      </div>
    </div>
  );
}

export function ExperienceCard({ e, priority }: { e: Card; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised">
      <ViewTransition name={`experience-${e.id}`} share="morph" default="none">
        <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#E9E4EA]">
          <Image src={e.image.src} alt={e.title} fill sizes="(min-width:1024px) 400px, (min-width:640px) 50vw, 100vw" loading={priority ? 'eager' : undefined} className="object-cover transition duration-700 ease-[var(--ease-edge)] group-hover:scale-[1.04]" />
        </div>
      </ViewTransition>
      {e.badge && <Badge className="absolute left-3 top-3 shadow-card">{e.badge.label}</Badge>}
      <div className="flex flex-1 flex-col p-4 lg:p-5">
        <p className="t-eyebrow text-ink-3">
          {e.categoryLabel} · {e.city.name}
        </p>
        <h3 className="mt-1.5 t-h4 text-ink">
          <Link href={e.href} transitionTypes={['nav-forward']} className="line-clamp-2 after:absolute after:inset-0 after:content-['']">
            {e.title}
          </Link>
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 t-body-s text-ink-2">
          <span className="flex items-center gap-1.5">
            <Rating value={e.rating.score} />
            <span className="text-ink-3">{e.rating.count.toLocaleString('en-IN')} reviews</span>
          </span>
          <span className="flex items-center gap-1">
            <Clock className="size-4 text-ink-3" aria-hidden /> {e.duration}
          </span>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="flex flex-col gap-0.5">
            {e.freeCancellation ? <Included>Free cancellation</Included> : <span className="t-caption text-ink-3">Non-refundable</span>}
            {e.instant && <Included>Instant confirmation</Included>}
          </div>
          <div className="text-right">
            <p className="t-micro text-ink-3">from</p>
            <Amount points={e.from.points} size="stat-s" />
            <p className="t-micro text-ink-3">per person</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-line bg-white">
          <Skeleton className="aspect-[16/11] w-full rounded-none" />
          <div className="space-y-2.5 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <div className="flex justify-between pt-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-10 w-80" />
        <Skeleton className="mt-3 h-5 w-96 max-w-full" />
      </div>
      <div className="container-edge">
        <GridSkeleton />
      </div>
    </div>
  );
}
