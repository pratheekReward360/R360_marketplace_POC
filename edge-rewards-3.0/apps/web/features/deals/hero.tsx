'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { deals } from '@edge/api';
import { useIsDesktop } from '@/lib/media';
import { Rail, Skeleton } from '@/components/ui';
import { DealLogo, fmtLeft, nb, useNow } from './kit';

/**
 * "Dil Se Deals" hero carousel. A deep wine card with the photo bleeding in from the right,
 * the split headline (Black Italic + Light), a real button and a live countdown.
 */
export function DealHero({ promos }: { promos?: deals.DealPromo[] }) {
  // Looping on phone shows a sliver of the last slide in the left gutter; start flush instead.
  const desktop = useIsDesktop();
  if (!promos) return <Skeleton className="h-[424px] w-full rounded-xl lg:h-[360px]" />;
  return (
    <Rail loop={desktop} autoplayMs={6500} dots itemClassName="basis-[92%] pr-1 sm:basis-[80%] lg:basis-full lg:pr-0">
      {promos.map((p, i) => (
        <HeroSlide key={p.id} p={p} priority={i === 0} />
      ))}
    </Rail>
  );
}

function HeroSlide({ p, priority }: { p: deals.DealPromo; priority?: boolean }) {
  return (
    <Link
      href={p.href}
      transitionTypes={['nav-forward']}
      className="group relative flex h-[424px] flex-col justify-end overflow-hidden rounded-xl bg-[linear-gradient(125deg,#4A0A26_0%,#6E0F38_45%,#97144D_100%)] shadow-raised lg:h-[360px] lg:justify-center"
    >
      {/* photo: top on phone, right 58% on web */}
      <div className="absolute inset-x-0 top-0 h-[48%] [mask-image:linear-gradient(180deg,#000_55%,transparent)] lg:inset-y-0 lg:left-auto lg:right-0 lg:h-full lg:w-[60%] lg:[mask-image:linear-gradient(90deg,transparent,#000_38%)]">
        <Image src={p.image} alt="" fill loading={priority ? 'eager' : undefined} sizes="(min-width:1024px) 760px, 92vw" className="object-cover transition duration-[1.2s] group-hover:scale-[1.03]" />
      </div>

      <div className="relative z-10 p-5 pb-5 lg:w-[52%] lg:p-12">
        <div className="flex items-center gap-3">
          <DealLogo src={p.logo} name={p.brand} size="xs" framed />
          <p className="t-eyebrow text-white/85">{p.eyebrow}</p>
        </div>
        <h2 className="mt-3 t-h2 max-xs:text-[18px] max-xs:leading-6 text-balance text-white lg:mt-4">
          <span className="font-black italic">{nb(p.headline.accent)}</span>
          <span className="font-light">{nb(p.headline.rest)}</span>
        </h2>
        <p className="mt-2 line-clamp-2 max-w-[460px] text-balance t-body-s text-white/80 lg:t-body">{p.body}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-5 text-[15px] font-bold text-burgundy shadow-[0_8px_20px_-8px_rgb(0_0_0/.45)] transition group-hover:bg-blush">
            {p.cta}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
          {p.endsAt && <HeroCountdown endsAt={p.endsAt} />}
        </div>
      </div>
      <span className="absolute bottom-3 right-4 z-10 t-micro text-white/55">*T&amp;C apply</span>
    </Link>
  );
}

function HeroCountdown({ endsAt }: { endsAt: string }) {
  const now = useNow(1000);
  if (now === null) return <span className="h-8 w-36" aria-hidden />;
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/12 px-3 text-[13px] font-bold text-white ring-1 ring-inset ring-white/25 backdrop-blur-sm">
      <Clock className="size-3.5" aria-hidden />
      <span className="t-num">Ends in {fmtLeft(new Date(endsAt).getTime() - now, true)}</span>
    </span>
  );
}
