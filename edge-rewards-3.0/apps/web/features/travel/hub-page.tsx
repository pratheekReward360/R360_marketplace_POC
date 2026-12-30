'use client';

/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeftRight, ArrowRight, BadgePercent, CalendarSync, Coins, Headset, History } from 'lucide-react';
import { flights, trips } from '@edge/api';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { BrandLogo, Rail, Section, SectionHeader, SkeletonCard, Title } from '@/components/ui';
import { DestinationCard, PromoCard } from '@/components/commerce/cards';
import { TravelSearchPanel } from '../flights/search/search-panel';
import { EDGE_FADE, airlineOf, paxQuery, shortDay } from '../flights/lib';
import { spanLabel, tripHeadsUp, tripMeta, tripWhen } from '../trips/lib';
import { cn } from '@/lib/cn';
import { PageMotion } from '../flights/page-motion';

export function TravelHubPage() {
  const hub = useApi(flights.hub, undefined, { staleTime: 5 * 60_000 });
  const city = hub.data?.origin.city ?? 'Mumbai';
  return (
    <PageMotion>
      <Hero />
      <div className="container-edge relative z-10 lg:-mt-[128px]">
        <TravelSearchPanel />
        <RecentSearches />
      </div>

      <div className="container-edge mt-6 lg:mt-10">
        <NextTrip />
        <Perks />
      </div>

      <Section>
        <SectionHeader eyebrow={`Trending from ${city}`} lead="Where EDGE members are " accent="flying" sub="Lowest one-way fares per adult in the next two months." />
        <div className="lg:hidden">
          <Rail itemClassName="basis-[72%] sm:basis-[44%]">{(hub.data?.trending ?? []).map((d) => <DestinationCard key={d.id} city={d.city} sub={d.sub} tag={d.tag} image={d.image} fromPoints={d.from.points} href={d.href} />)}</Rail>
          {!hub.data && (
            <div className="flex gap-3 overflow-hidden">
              {[0, 1].map((i) => (
                <SkeletonCard key={i} className="aspect-[4/5] w-[72%] shrink-0" lines={0} media={false} />
              ))}
            </div>
          )}
        </div>
        <div className="hidden grid-cols-4 gap-5 lg:grid">
          {hub.data ? hub.data.trending.map((d) => <DestinationCard key={d.id} city={d.city} sub={d.sub} tag={d.tag} image={d.image} fromPoints={d.from.points} href={d.href} />) : Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} className="aspect-[3/3.4]" lines={0} media={false} />)}
        </div>
      </Section>

      <Section tone="white">
        <SectionHeader eyebrow="Offers on Travel EDGE" lead="More trip for your " accent="points" />
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">{hub.data ? hub.data.promos.map((p) => <PromoCard key={p.id} {...p} />) : [0, 1].map((i) => <SkeletonCard key={i} media={false} lines={4} className="h-[232px]" />)}</div>
      </Section>
    </PageMotion>
  );
}

/* ---------------- Hero ---------------- */

const HERO_PHOTO = '/EdgeRewards3.0/assets/photos/1436491865332-7a61a109cc05.jpg';
const HERO_PHOTO_SM = '/EdgeRewards3.0/assets/photos/1436491865332-7a61a109cc05.jpg';

/** Hero: a high-res photo (sharp at 2x on every size) under a burgundy wash, wordmark and title on the left. */
function Hero() {
  return (
    <>
      {/* Web */}
      <section className="relative hidden h-[520px] overflow-hidden bg-burgundy-deep lg:block">
        <Image src={HERO_PHOTO} alt="Aircraft wing above the clouds at sunrise" fill fetchPriority="high" sizes="100vw" className="object-cover object-[50%_64%]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(58_8_32/.95)_0%,rgb(74_10_38/.86)_34%,rgb(110_15_56/.45)_62%,rgb(110_15_56/.08)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-burgundy-deep/40 to-transparent" />
        <div className="container-edge relative pt-14">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }} className="max-w-[640px]">
            <img src="/EdgeRewards3.0/assets/brand/open_travel_edge.svg" alt="open Travel EDGE" className="h-[24px] brightness-0 invert" />
            <Title as="h1" size="hero" onDark lead={<>Your next trip,<br /></>} accent="sorted." className="mt-6" />
            <p className="mt-5 max-w-[560px] t-body-l text-white/85">Flights, stays and experiences with zero convenience fee. Pay with EDGE REWARD Points, your Axis card, or both.</p>
          </motion.div>
        </div>
      </section>

      {/* Phone and tablet */}
      <section className="px-4 pt-4 lg:hidden">
        <div className="relative overflow-hidden rounded-[24px] bg-burgundy-deep shadow-raised">
          <Image src={HERO_PHOTO_SM} alt="" fill fetchPriority="high" sizes="(min-width:768px) 760px, 140vw" className="object-cover object-[62%_60%]" />
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgb(58_8_32/.92)_0%,rgb(74_10_38/.72)_45%,rgb(110_15_56/.15)_100%)]" />
          <div className="relative px-5 pb-6 pt-4 md:px-8 md:pb-20 md:pt-8">
            <img src="/EdgeRewards3.0/assets/brand/open_travel_edge.svg" alt="open Travel EDGE" className="h-[17px] brightness-0 invert md:h-[20px]" />
            <Title as="h1" size="h1" onDark lead={<>Your next trip,<br /></>} accent="sorted." className="mt-4" />
            <p className="mt-2 max-w-[300px] t-body-s text-white/85 md:max-w-[420px] md:t-body">Zero convenience fee. Pay with points, card or both.</p>
          </div>
        </div>
      </section>
      <div className="h-2 lg:hidden" />
    </>
  );
}

/* ---------------- Recent searches ---------------- */

function RecentSearches() {
  const { data } = useApi(flights.recentSearches);
  const list = (data ?? []).slice(0, 4);
  if (!list.length) return null;
  return (
    <div className={cn('no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:mt-4 lg:px-0', EDGE_FADE)}>
      <span className="flex shrink-0 items-center gap-1.5 t-caption font-semibold text-ink-3">
        <History className="size-4" /> Recent
      </span>
      {list.map((r) => (
        <Link
          key={`${r.from.code}-${r.to.code}`}
          href={`/travel/flights?from=${r.from.code}&to=${r.to.code}&date=${r.date}${r.ret ? `&ret=${r.ret}` : ''}&${paxQuery(r.pax)}${r.cabin !== 'economy' ? `&cabin=${r.cabin}` : ''}`}
          transitionTypes={['nav-forward']}
          className="tap-target inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[14px] font-semibold text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong"
        >
          {r.from.city} {r.ret ? <ArrowLeftRight className="size-3.5 text-ink-3" aria-label="and back" /> : <ArrowRight className="size-3.5 text-ink-3" />} {r.to.city}
          <span className="font-normal text-ink-3">· {r.ret ? spanLabel(r.date, r.ret) : shortDay(r.date)}</span>
        </Link>
      ))}
    </div>
  );
}

/* ---------------- Your next trip ---------------- */

function NextTrip() {
  const { data } = useApi(trips.listTrips, { query: { status: 'upcoming' } });
  const now = useClientValue(() => Date.now());
  const t = data?.[0];
  if (!t || !now) return null;
  const days = Math.max(0, Math.ceil((Date.parse(t.startAt) - now) / 86400000));
  const inDays = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  const al = t.details.type === 'flight' ? airlineOf(t.details.legs[0]!.flightNo) : null;
  return (
    <Link href={`/trips/${t.ref}`} transitionTypes={['nav-forward']} className="group mb-4 flex items-center gap-4 rounded-lg border border-line bg-white p-3 pr-4 shadow-card transition hover:border-line-strong hover:shadow-raised lg:mb-6 lg:gap-5 lg:p-4 lg:pr-6">
      <span className="relative size-16 shrink-0 overflow-hidden rounded-md lg:size-[72px]">
        <Image src={t.image} alt="" fill sizes="136px" className="object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block t-eyebrow text-burgundy">
          Your next trip<span className="lg:hidden"> · {inDays.toLowerCase()}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          {al && <BrandLogo src={al.logo} name={al.name} size={22} className="!rounded-[6px]" />}
          <span className="line-clamp-2 t-h4 text-ink">{t.title}</span>
        </span>
        <span className="mt-0.5 block truncate t-body-s text-ink-2">
          {tripWhen(t)}
          <span className="max-sm:hidden"> · {tripMeta(t).short}</span>
        </span>
      </span>
      <span className="hidden max-w-[280px] shrink-0 border-l border-line pl-6 text-right lg:block">
        <span className="block t-h4 text-burgundy">{inDays}</span>
        <span className="block truncate t-caption text-ink-3">{tripHeadsUp(t)}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-burgundy transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ---------------- Perks ---------------- */

const PERKS = [
  { icon: BadgePercent, title: 'No convenience fee', body: 'On every flight and hotel' },
  { icon: Coins, title: 'Points + card', body: 'Pay your way, any split' },
  { icon: CalendarSync, title: 'Free date change', body: 'On Flexi and Flexi Plus' },
  { icon: Headset, title: '24×7 help', body: 'Real people, any time' },
];

function Perks() {
  // Separate tiles (2 × 2 on phone, a row of 4 on web) — not a divided table.
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
      {PERKS.map((p) => (
        <div key={p.title} className="flex flex-col gap-3 rounded-lg bg-white/70 p-4 lg:flex-row lg:items-center lg:gap-4 lg:p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy lg:size-11 lg:rounded-[14px]">
            <p.icon className="size-5 lg:size-[22px]" strokeWidth={2} />
          </span>
          <span className="min-w-0">
            <span className="block t-body-s font-bold leading-5 text-ink lg:t-body lg:font-bold">{p.title}</span>
            <span className="mt-0.5 block t-caption text-ink-3">{p.body}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
